package com.cadence.timer;

import com.cadence.analytics.StreakService;
import com.cadence.common.ApiException;
import com.cadence.common.IdempotencyService;
import com.cadence.events.DomainEvent;
import com.cadence.events.SseBroker;
import com.cadence.standup.StandupEntity;
import com.cadence.standup.StandupRepository;
import com.cadence.user.UserEntity;
import com.cadence.user.UserRepository;
import com.cadence.workspace.WorkspaceService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.*;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class TimerService {
    private static final String START_ENDPOINT = "POST:/api/v1/timers/start";
    private static final Duration STALE_PAUSED_THRESHOLD = Duration.ofHours(12);
    private static final int STALE_PAUSED_COMPLETE_MIN_SEC = 300;

    private final FocusSessionRepository sessionRepository;
    private final StandupRepository standupRepository;
    private final UserRepository userRepository;
    private final WorkspaceService workspaceService;
    private final StreakService streakService;
    private final IdempotencyService idempotencyService;
    private final SseBroker sseBroker;
    private final TransactionTemplate txTemplate;
    private final Clock clock;

    public TimerService(
            FocusSessionRepository sessionRepository,
            StandupRepository standupRepository,
            UserRepository userRepository,
            WorkspaceService workspaceService,
            StreakService streakService,
            IdempotencyService idempotencyService,
            SseBroker sseBroker,
            TransactionTemplate txTemplate,
            Clock clock
    ) {
        this.sessionRepository = sessionRepository;
        this.standupRepository = standupRepository;
        this.userRepository = userRepository;
        this.workspaceService = workspaceService;
        this.streakService = streakService;
        this.idempotencyService = idempotencyService;
        this.sseBroker = sseBroker;
        this.txTemplate = txTemplate;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public TimerDtos.ActiveTimerEnvelope getActive(UUID userId) {
        Instant now = Instant.now(clock);
        var session = sessionRepository.findActiveByUserId(userId)
                .map(s -> TimerDtos.SessionResponse.from(s, now))
                .orElse(null);
        return new TimerDtos.ActiveTimerEnvelope(session, now);
    }

    public TimerDtos.SessionResponse startWithConflictFallback(UUID userId, TimerDtos.StartTimerRequest req, String idempotencyKey) {
        try {
            return txTemplate.execute(status -> startTransactional(userId, req, idempotencyKey));
        } catch (DataIntegrityViolationException ex) {
            Optional<IdempotencyService.StoredResponse> cached = idempotencyService.findValid(idempotencyKey, userId, START_ENDPOINT);
            if (cached.isPresent()) {
                return idempotencyService.deserialize(cached.get().bodyJson(), TimerDtos.SessionResponse.class);
            }
            Instant now = Instant.now(clock);
            Optional<FocusSessionEntity> active = sessionRepository.findActiveByUserId(userId);
            if (active.isPresent()) {
                var resp = TimerDtos.SessionResponse.from(active.get(), now);
                throw ApiException.conflict(
                        "ACTIVE_TIMER_EXISTS",
                        "An active focus session already exists",
                        Map.of("activeSession", resp, "serverNow", now)
                );
            }
            throw ex;
        }
    }

    private TimerDtos.SessionResponse startTransactional(UUID userId, TimerDtos.StartTimerRequest req, String idempotencyKey) {
        Optional<IdempotencyService.StoredResponse> cached = idempotencyService.findValid(idempotencyKey, userId, START_ENDPOINT);
        if (cached.isPresent()) {
            return idempotencyService.deserialize(cached.get().bodyJson(), TimerDtos.SessionResponse.class);
        }

        workspaceService.requireMembership(req.workspaceId(), userId);
        if (req.standupId() != null) {
            StandupEntity standup = standupRepository.findById(req.standupId())
                    .orElseThrow(() -> ApiException.notFound("STANDUP_NOT_FOUND", "Referenced standup not found"));
            if (!standup.getUserId().equals(userId) || !standup.getWorkspaceId().equals(req.workspaceId())) {
                throw ApiException.forbidden("FORBIDDEN_STANDUP", "Referenced standup does not belong to you in this workspace");
            }
        }
        Instant now = Instant.now(clock);

        Optional<FocusSessionEntity> existing = sessionRepository.findActiveByUserId(userId);
        if (existing.isPresent()) {
            var activeResp = TimerDtos.SessionResponse.from(existing.get(), now);
            throw ApiException.conflict(
                    "ACTIVE_TIMER_EXISTS",
                    "An active focus session already exists",
                    Map.of("activeSession", activeResp, "serverNow", now)
            );
        }

        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "User not found"));
        LocalDate localDate = LocalDate.now(clock.withZone(ZoneId.of(user.getTimezone())));

        FocusSessionEntity session = new FocusSessionEntity();
        session.setUserId(userId);
        session.setWorkspaceId(req.workspaceId());
        session.setStandupId(req.standupId());
        session.setPlanItemId(req.planItemId());
        session.setLabel(req.label() != null && !req.label().isBlank() ? req.label().trim() : "Focus Session");
        session.setMode(req.mode() != null ? req.mode() : FocusSessionEntity.Mode.FOCUS);
        session.setStatus(FocusSessionEntity.Status.RUNNING);
        session.setPlannedDurationSec(req.plannedDurationSec());
        session.setAccumulatedActiveSec(0);
        session.setStartedAt(now);
        session.setLastResumedAt(now);
        session.setExpectedEndAt(now.plusSeconds(req.plannedDurationSec()));
        session.setLocalDate(localDate);
        session.setCreatedAt(now);
        session.setUpdatedAt(now);

        session = sessionRepository.saveAndFlush(session);
        TimerDtos.SessionResponse resp = TimerDtos.SessionResponse.from(session, now);
        idempotencyService.store(idempotencyKey, userId, START_ENDPOINT, 201, resp);

        publishTimerEvent(session, "TIMER_STARTED", resp, now);
        return resp;
    }

    @Transactional
    public TimerDtos.SessionResponse pause(UUID userId, UUID sessionId) {
        FocusSessionEntity session = requireOwnedSession(userId, sessionId);
        if (session.getStatus() != FocusSessionEntity.Status.RUNNING) {
            throw ApiException.conflict("INVALID_TIMER_TRANSITION", "Only a RUNNING timer can be paused");
        }
        Instant now = Instant.now(clock);
        int elapsed = session.getLastResumedAt() != null
                ? (int) Math.max(0, Duration.between(session.getLastResumedAt(), now).getSeconds())
                : 0;
        int totalAcc = Math.min(session.getPlannedDurationSec(), session.getAccumulatedActiveSec() + elapsed);
        session.setAccumulatedActiveSec(totalAcc);
        session.setLastResumedAt(null);
        session.setExpectedEndAt(null);
        session.setStatus(FocusSessionEntity.Status.PAUSED);
        session.setUpdatedAt(now);
        session = sessionRepository.saveAndFlush(session);

        var resp = TimerDtos.SessionResponse.from(session, now);
        publishTimerEvent(session, "TIMER_PAUSED", resp, now);
        return resp;
    }

    @Transactional
    public TimerDtos.SessionResponse resume(UUID userId, UUID sessionId) {
        FocusSessionEntity session = requireOwnedSession(userId, sessionId);
        if (session.getStatus() != FocusSessionEntity.Status.PAUSED) {
            throw ApiException.conflict("INVALID_TIMER_TRANSITION", "Only a PAUSED timer can be resumed");
        }
        Instant now = Instant.now(clock);
        int remaining = session.getPlannedDurationSec() - session.getAccumulatedActiveSec();

        // Edge case #5: rapid pause/resume with 0s remaining transitions directly to COMPLETED
        if (remaining <= 0) {
            session.setStatus(FocusSessionEntity.Status.COMPLETED);
            session.setAccumulatedActiveSec(session.getPlannedDurationSec());
            session.setLastResumedAt(null);
            session.setExpectedEndAt(null);
            session.setCompletedAt(now);
            session.setUpdatedAt(now);
            session = sessionRepository.saveAndFlush(session);
            recordStatsIfFocus(session);
            var resp = TimerDtos.SessionResponse.from(session, now);
            publishTimerEvent(session, "TIMER_COMPLETED", resp, now);
            return resp;
        }

        session.setStatus(FocusSessionEntity.Status.RUNNING);
        session.setLastResumedAt(now);
        session.setExpectedEndAt(now.plusSeconds(remaining));
        session.setUpdatedAt(now);
        session = sessionRepository.saveAndFlush(session);

        var resp = TimerDtos.SessionResponse.from(session, now);
        publishTimerEvent(session, "TIMER_RESUMED", resp, now);
        return resp;
    }

    @Transactional
    public TimerDtos.SessionResponse complete(UUID userId, UUID sessionId) {
        FocusSessionEntity session = requireOwnedSession(userId, sessionId);
        if (session.getStatus() != FocusSessionEntity.Status.RUNNING
                && session.getStatus() != FocusSessionEntity.Status.PAUSED) {
            throw ApiException.conflict("INVALID_TIMER_TRANSITION", "Only a RUNNING or PAUSED timer can be completed");
        }
        Instant now = Instant.now(clock);
        int actual = session.getAccumulatedActiveSec();
        if (session.getStatus() == FocusSessionEntity.Status.RUNNING && session.getLastResumedAt() != null) {
            int elapsed = (int) Math.max(0, Duration.between(session.getLastResumedAt(), now).getSeconds());
            actual += elapsed;
        }
        actual = Math.min(session.getPlannedDurationSec(), actual);

        session.setAccumulatedActiveSec(actual);
        session.setStatus(FocusSessionEntity.Status.COMPLETED);
        session.setLastResumedAt(null);
        session.setExpectedEndAt(null);
        session.setCompletedAt(now);
        session.setUpdatedAt(now);
        session = sessionRepository.saveAndFlush(session);

        recordStatsIfFocus(session);
        var resp = TimerDtos.SessionResponse.from(session, now);
        publishTimerEvent(session, "TIMER_COMPLETED", resp, now);
        return resp;
    }

    @Transactional
    public TimerDtos.SessionResponse cancel(UUID userId, UUID sessionId) {
        FocusSessionEntity session = requireOwnedSession(userId, sessionId);
        if (session.getStatus() != FocusSessionEntity.Status.RUNNING
                && session.getStatus() != FocusSessionEntity.Status.PAUSED) {
            throw ApiException.conflict("INVALID_TIMER_TRANSITION", "Only a RUNNING or PAUSED timer can be cancelled");
        }
        Instant now = Instant.now(clock);
        session.setStatus(FocusSessionEntity.Status.CANCELLED);
        session.setLastResumedAt(null);
        session.setExpectedEndAt(null);
        session.setCompletedAt(now);
        session.setUpdatedAt(now);
        session = sessionRepository.saveAndFlush(session);

        var resp = TimerDtos.SessionResponse.from(session, now);
        publishTimerEvent(session, "TIMER_CANCELLED", resp, now);
        return resp;
    }

    @Transactional(readOnly = true)
    public Page<TimerDtos.SessionResponse> history(UUID userId, LocalDate from, LocalDate to, UUID workspaceId, Pageable pageable) {
        Instant now = Instant.now(clock);
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "User not found"));
        ZoneId zone = ZoneId.of(user.getTimezone());
        LocalDate effectiveTo = to != null ? to : LocalDate.now(clock.withZone(zone));
        LocalDate effectiveFrom = from != null ? from : effectiveTo.minusDays(30);
        if (workspaceId != null) {
            workspaceService.requireMembership(workspaceId, userId);
        }
        return sessionRepository.findHistory(userId, effectiveFrom, effectiveTo, workspaceId, pageable)
                .map(s -> TimerDtos.SessionResponse.from(s, now));
    }

    @Transactional
    public int sweepAutoComplete() {
        Instant now = Instant.now(clock);
        List<FocusSessionEntity> due = sessionRepository.findDueForAutoComplete(now);
        int count = 0;
        for (FocusSessionEntity session : due) {
            session.setStatus(FocusSessionEntity.Status.AUTO_COMPLETED);
            session.setAccumulatedActiveSec(session.getPlannedDurationSec());
            session.setCompletedAt(session.getExpectedEndAt() != null ? session.getExpectedEndAt() : now);
            session.setLastResumedAt(null);
            session.setExpectedEndAt(null);
            session.setUpdatedAt(now);
            session = sessionRepository.saveAndFlush(session);
            recordStatsIfFocus(session);
            publishTimerEvent(session, "TIMER_AUTO_COMPLETED", TimerDtos.SessionResponse.from(session, now), now);
            count++;
        }
        return count;
    }

    @Transactional
    public int cleanupStalePaused() {
        Instant now = Instant.now(clock);
        Instant cutoff = now.minus(STALE_PAUSED_THRESHOLD);
        List<FocusSessionEntity> stale = sessionRepository.findStalePaused(cutoff);
        int count = 0;
        for (FocusSessionEntity session : stale) {
            if (session.getMode() == FocusSessionEntity.Mode.FOCUS
                    && session.getAccumulatedActiveSec() >= STALE_PAUSED_COMPLETE_MIN_SEC) {
                session.setStatus(FocusSessionEntity.Status.COMPLETED);
                session.setCompletedAt(now);
                session.setUpdatedAt(now);
                session = sessionRepository.saveAndFlush(session);
                recordStatsIfFocus(session);
                publishTimerEvent(session, "TIMER_COMPLETED", TimerDtos.SessionResponse.from(session, now), now);
            } else {
                session.setStatus(FocusSessionEntity.Status.CANCELLED);
                session.setCompletedAt(now);
                session.setUpdatedAt(now);
                session = sessionRepository.saveAndFlush(session);
                publishTimerEvent(session, "TIMER_CANCELLED", TimerDtos.SessionResponse.from(session, now), now);
            }
            count++;
        }
        return count;
    }

    private void recordStatsIfFocus(FocusSessionEntity session) {
        if (session.getMode() == FocusSessionEntity.Mode.FOCUS) {
            streakService.recordFocusSession(session.getUserId(), session.getLocalDate(), session.getAccumulatedActiveSec());
        }
    }

    private FocusSessionEntity requireOwnedSession(UUID userId, UUID sessionId) {
        FocusSessionEntity session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> ApiException.notFound("TIMER_NOT_FOUND", "Focus session not found"));
        if (!session.getUserId().equals(userId)) {
            throw ApiException.forbidden("FORBIDDEN", "You do not own this focus session");
        }
        return session;
    }

    private void publishTimerEvent(FocusSessionEntity session, String eventType, TimerDtos.SessionResponse resp, Instant now) {
        sseBroker.publishToUser(session.getUserId(), DomainEvent.of(eventType, resp, now));
        String presenceStatus = (session.getStatus() == FocusSessionEntity.Status.RUNNING
                || session.getStatus() == FocusSessionEntity.Status.PAUSED)
                ? session.getStatus().name()
                : "AVAILABLE";
        for (UUID wsId : workspaceService.listWorkspaceIdsForUser(session.getUserId())) {
            sseBroker.publishToWorkspace(wsId, DomainEvent.presenceUpdated(
                    session.getUserId(), wsId, presenceStatus,
                    session.getMode().name(), session.getLabel(), session.getExpectedEndAt(), now
            ));
        }
    }
}
