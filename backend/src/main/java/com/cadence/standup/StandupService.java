package com.cadence.standup;

import com.cadence.analytics.StreakService;
import com.cadence.common.ApiException;
import com.cadence.events.DomainEvent;
import com.cadence.events.SseBroker;
import com.cadence.timer.FocusSessionEntity;
import com.cadence.timer.FocusSessionRepository;
import com.cadence.user.UserEntity;
import com.cadence.user.UserRepository;
import com.cadence.workspace.WorkspaceMemberEntity;
import com.cadence.workspace.WorkspaceMemberRepository;
import com.cadence.workspace.WorkspaceService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.*;

@Service
public class StandupService {
    private static final int GRACE_WINDOW_END_HOUR = 3; // 00:00 - 02:59 local time

    private final StandupRepository standupRepository;
    private final StandupBlockerRepository blockerRepository;
    private final FocusSessionRepository sessionRepository;
    private final UserRepository userRepository;
    private final WorkspaceService workspaceService;
    private final WorkspaceMemberRepository memberRepository;
    private final StreakService streakService;
    private final SseBroker sseBroker;
    private final Clock clock;

    public StandupService(
            StandupRepository standupRepository,
            StandupBlockerRepository blockerRepository,
            FocusSessionRepository sessionRepository,
            UserRepository userRepository,
            WorkspaceService workspaceService,
            WorkspaceMemberRepository memberRepository,
            StreakService streakService,
            SseBroker sseBroker,
            Clock clock
    ) {
        this.standupRepository = standupRepository;
        this.blockerRepository = blockerRepository;
        this.sessionRepository = sessionRepository;
        this.userRepository = userRepository;
        this.workspaceService = workspaceService;
        this.memberRepository = memberRepository;
        this.streakService = streakService;
        this.sseBroker = sseBroker;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public StandupDtos.TodayStandupResponse getToday(UUID workspaceId, UUID userId) {
        workspaceService.requireMembership(workspaceId, userId);
        UserEntity user = requireUser(userId);
        ZonedDateTime localNow = ZonedDateTime.now(clock.withZone(ZoneId.of(user.getTimezone())));
        LocalDate today = localNow.toLocalDate();
        boolean graceActive = localNow.getHour() < GRACE_WINDOW_END_HOUR;

        StandupDtos.StandupResponse standupResp = standupRepository
                .findByWorkspaceIdAndUserIdAndStandupDate(workspaceId, userId, today)
                .map(this::toResponse)
                .orElse(null);

        List<PlanItem> carryover = standupRepository.findPreviousStandup(workspaceId, userId, today)
                .map(prev -> prev.getTodayPlan().stream()
                        .filter(item -> !item.completed())
                        .toList())
                .orElse(List.of());

        List<StandupDtos.BlockerResponse> unresolved = blockerRepository
                .findUnresolvedByAuthor(workspaceId, userId).stream()
                .map(StandupDtos.BlockerResponse::from)
                .toList();

        return new StandupDtos.TodayStandupResponse(today, graceActive, standupResp, carryover, unresolved);
    }

    @Transactional
    public StandupDtos.StandupResponse upsert(UUID workspaceId, UUID userId, LocalDate targetDate, StandupDtos.UpsertStandupRequest req) {
        workspaceService.requireMembership(workspaceId, userId);
        UserEntity user = requireUser(userId);
        ZonedDateTime localNow = ZonedDateTime.now(clock.withZone(ZoneId.of(user.getTimezone())));
        LocalDate today = localNow.toLocalDate();
        LocalDate yesterday = today.minusDays(1);
        boolean inGraceWindow = localNow.getHour() < GRACE_WINDOW_END_HOUR;

        // Edge case #8: allow today, or yesterday only during 00:00-02:59 local time
        if (targetDate.isAfter(today)) {
            throw ApiException.unprocessable("FUTURE_STANDUP_DATE", "Cannot create or submit a standup for a future date");
        }
        if (targetDate.isBefore(yesterday)) {
            throw ApiException.unprocessable("STANDUP_DATE_TOO_OLD", "Cannot backdate standups older than yesterday");
        }
        if (targetDate.equals(yesterday) && !inGraceWindow) {
            throw ApiException.unprocessable("GRACE_WINDOW_CLOSED", "Yesterday's standup can only be submitted before 03:00 AM local time");
        }

        Instant now = Instant.now(clock);
        StandupEntity standup = standupRepository
                .findByWorkspaceIdAndUserIdAndStandupDate(workspaceId, userId, targetDate)
                .orElseGet(() -> {
                    StandupEntity s = new StandupEntity();
                    s.setWorkspaceId(workspaceId);
                    s.setUserId(userId);
                    s.setStandupDate(targetDate);
                    s.setCreatedAt(now);
                    return s;
                });

        if (targetDate.equals(yesterday) && standup.getId() != null && standup.getStatus() == StandupEntity.Status.SUBMITTED) {
            standup.setEditedAt(now);
        }

        boolean wasSubmitted = standup.getStatus() == StandupEntity.Status.SUBMITTED;
        standup.setYesterdaySummary(req.yesterdaySummary() != null ? req.yesterdaySummary() : "");
        List<PlanItem> normalizedPlan = req.todayPlan() == null
                ? new ArrayList<>()
                : req.todayPlan().stream().map(PlanItem::withIdIfMissing).toList();
        standup.setTodayPlan(new ArrayList<>(normalizedPlan));
        standup.setMoodScore(req.moodScore());

        if (req.status() == StandupEntity.Status.SUBMITTED) {
            standup.setStatus(StandupEntity.Status.SUBMITTED);
            if (!wasSubmitted) {
                standup.setSubmittedAt(now);
            } else {
                standup.setEditedAt(now);
            }
        } else if (!wasSubmitted) {
            standup.setStatus(StandupEntity.Status.DRAFT);
        }
        standup.setUpdatedAt(now);
        standup = standupRepository.saveAndFlush(standup);

        if (req.blockers() != null) {
            syncBlockersForStandup(standup, req.blockers(), now);
        }

        StandupDtos.StandupResponse resp = toResponse(standup);
        if (req.status() == StandupEntity.Status.SUBMITTED) {
            streakService.recordStandupSubmitted(userId, targetDate);
            sseBroker.publishToWorkspace(workspaceId, DomainEvent.of("STANDUP_SUBMITTED", resp, now));
        }
        return resp;
    }

    @Transactional(readOnly = true)
    public StandupDtos.AutoFillResponse autoFill(UUID workspaceId, UUID userId, LocalDate targetDate) {
        workspaceService.requireMembership(workspaceId, userId);

        List<FocusSessionEntity> todaySessions = sessionRepository.findCompletedFocusForDay(userId, workspaceId, targetDate);
        List<FocusSessionEntity> prevSessions = sessionRepository.findCompletedFocusForDay(userId, workspaceId, targetDate.minusDays(1));
        List<FocusSessionEntity> sessions = !todaySessions.isEmpty() ? todaySessions : prevSessions;

        int totalSec = 0;
        List<String> highlights = new ArrayList<>();
        for (FocusSessionEntity s : sessions) {
            int mins = Math.max(1, s.getAccumulatedActiveSec() / 60);
            totalSec += s.getAccumulatedActiveSec();
            highlights.add(String.format("- %s (%dm)", s.getLabel(), mins));
        }

        List<PlanItem> completedItems = new ArrayList<>();
        standupRepository.findByWorkspaceIdAndUserIdAndStandupDate(workspaceId, userId, targetDate)
                .ifPresent(s -> s.getTodayPlan().stream().filter(PlanItem::completed).forEach(completedItems::add));
        standupRepository.findPreviousStandup(workspaceId, userId, targetDate)
                .ifPresent(s -> s.getTodayPlan().stream().filter(PlanItem::completed).forEach(completedItems::add));

        StringBuilder sb = new StringBuilder();
        if (!completedItems.isEmpty()) {
            sb.append("Completed tasks:\n");
            for (PlanItem item : completedItems) {
                sb.append("- ").append(item.title()).append("\n");
            }
        }
        if (!highlights.isEmpty()) {
            if (!sb.isEmpty()) sb.append("\n");
            sb.append(String.format("Focus sessions (%d, %dm total):\n", sessions.size(), totalSec / 60));
            for (String h : highlights) {
                sb.append(h).append("\n");
            }
        }
        if (sb.isEmpty()) {
            sb.append("No completed focus sessions or checked tasks found yet for this day.");
        }

        return new StandupDtos.AutoFillResponse(
                targetDate,
                sb.toString().trim(),
                sessions.size(),
                totalSec / 60,
                highlights,
                completedItems
        );
    }

    @Transactional(readOnly = true)
    public StandupDtos.StandupFeedResponse getFeed(UUID workspaceId, UUID userId, LocalDate date, boolean onlyBlocked) {
        workspaceService.requireMembership(workspaceId, userId);
        UserEntity user = requireUser(userId);
        LocalDate effectiveDate = date != null
                ? date
                : LocalDate.now(clock.withZone(ZoneId.of(user.getTimezone())));

        List<WorkspaceMemberEntity> members = memberRepository.findByWorkspaceId(workspaceId);
        List<UUID> memberIds = members.stream().map(m -> m.getId().getUserId()).toList();
        Map<UUID, UserEntity> usersById = new HashMap<>();
        userRepository.findAllById(memberIds).forEach(u -> usersById.put(u.getId(), u));

        List<StandupEntity> standups = standupRepository
                .findByWorkspaceIdAndStandupDateOrderBySubmittedAtDesc(workspaceId, effectiveDate).stream()
                .filter(s -> s.getStatus() == StandupEntity.Status.SUBMITTED)
                .toList();

        List<UUID> standupIds = standups.stream().map(StandupEntity::getId).toList();
        Map<UUID, List<StandupDtos.BlockerResponse>> blockersByStandup = new HashMap<>();
        if (!standupIds.isEmpty()) {
            blockerRepository.findByStandupIdIn(standupIds).forEach(b ->
                    blockersByStandup.computeIfAbsent(b.getStandupId(), k -> new ArrayList<>())
                            .add(StandupDtos.BlockerResponse.from(b))
            );
        }

        Set<UUID> submittedUserIds = new HashSet<>();
        List<StandupDtos.FeedEntry> entries = new ArrayList<>();
        for (StandupEntity s : standups) {
            submittedUserIds.add(s.getUserId());
            List<StandupDtos.BlockerResponse> blockers = blockersByStandup.getOrDefault(s.getId(), List.of());
            boolean hasOpen = blockers.stream().anyMatch(b -> b.status() != StandupBlockerEntity.Status.RESOLVED);
            if (onlyBlocked && !hasOpen) continue;
            UserEntity author = usersById.get(s.getUserId());
            entries.add(new StandupDtos.FeedEntry(
                    new StandupDtos.StandupResponse(
                            s.getId(), s.getWorkspaceId(), s.getUserId(), s.getStandupDate(),
                            s.getStatus(), s.getYesterdaySummary(), s.getTodayPlan(),
                            s.getMoodScore(), blockers, s.getSubmittedAt(), s.getEditedAt(), s.getUpdatedAt()
                    ),
                    author != null ? author.getDisplayName() : "Unknown",
                    author != null ? author.getEmail() : "",
                    hasOpen
            ));
        }

        List<StandupDtos.PendingMember> pending = members.stream()
                .map(m -> usersById.get(m.getId().getUserId()))
                .filter(u -> u != null && !submittedUserIds.contains(u.getId()))
                .map(u -> new StandupDtos.PendingMember(u.getId(), u.getDisplayName(), u.getEmail()))
                .toList();

        return new StandupDtos.StandupFeedResponse(effectiveDate, entries, pending);
    }

    @Transactional
    public StandupDtos.BlockerResponse updateBlocker(UUID workspaceId, UUID userId, UUID blockerId, StandupDtos.UpdateBlockerRequest req) {
        workspaceService.requireMembership(workspaceId, userId);
        StandupBlockerEntity blocker = blockerRepository.findByIdAndWorkspaceId(blockerId, workspaceId)
                .orElseThrow(() -> ApiException.notFound("BLOCKER_NOT_FOUND", "Blocker not found in this workspace"));

        Instant now = Instant.now(clock);
        if (req.assignedTo() != null) {
            workspaceService.requireMembership(workspaceId, req.assignedTo());
            blocker.setAssignedTo(req.assignedTo());
        }
        if (req.resolutionNote() != null) {
            blocker.setResolutionNote(req.resolutionNote());
        }
        if (req.status() != null) {
            blocker.setStatus(req.status());
            if (req.status() == StandupBlockerEntity.Status.RESOLVED) {
                blocker.setResolvedBy(userId);
                blocker.setResolvedAt(now);
            } else {
                blocker.setResolvedBy(null);
                blocker.setResolvedAt(null);
            }
        }
        blocker.setUpdatedAt(now);
        blocker = blockerRepository.saveAndFlush(blocker);

        var resp = StandupDtos.BlockerResponse.from(blocker);
        sseBroker.publishToWorkspace(workspaceId, DomainEvent.of("BLOCKER_UPDATED", resp, now));
        return resp;
    }

    private void syncBlockersForStandup(StandupEntity standup, List<StandupDtos.BlockerInput> inputs, Instant now) {
        Map<UUID, StandupBlockerEntity> existingMap = new HashMap<>();
        blockerRepository.findByStandupIdOrderByCreatedAtAsc(standup.getId())
                .forEach(b -> existingMap.put(b.getId(), b));

        for (StandupDtos.BlockerInput input : inputs) {
            StandupBlockerEntity b = input.id() != null ? existingMap.get(input.id()) : null;
            if (b == null) {
                b = new StandupBlockerEntity();
                b.setStandupId(standup.getId());
                b.setWorkspaceId(standup.getWorkspaceId());
                b.setAuthorId(standup.getUserId());
                b.setStatus(StandupBlockerEntity.Status.OPEN);
                b.setCreatedAt(now);
            }
            b.setTitle(input.title().trim());
            b.setDescription(input.description() != null ? input.description() : "");
            b.setSeverity(input.severity() != null ? input.severity() : StandupBlockerEntity.Severity.MEDIUM);
            if (input.assignedTo() != null) {
                workspaceService.requireMembership(standup.getWorkspaceId(), input.assignedTo());
                b.setAssignedTo(input.assignedTo());
            }
            b.setUpdatedAt(now);
            blockerRepository.save(b);
        }
    }

    private StandupDtos.StandupResponse toResponse(StandupEntity s) {
        List<StandupDtos.BlockerResponse> blockers = blockerRepository
                .findByStandupIdOrderByCreatedAtAsc(s.getId()).stream()
                .map(StandupDtos.BlockerResponse::from)
                .toList();
        return new StandupDtos.StandupResponse(
                s.getId(), s.getWorkspaceId(), s.getUserId(), s.getStandupDate(),
                s.getStatus(), s.getYesterdaySummary(), s.getTodayPlan(),
                s.getMoodScore(), blockers, s.getSubmittedAt(), s.getEditedAt(), s.getUpdatedAt()
        );
    }

    private UserEntity requireUser(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "User not found"));
    }
}
