package com.cadence.timer;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class TimerDtos {
    private TimerDtos() {}

    public record StartTimerRequest(
            @NotNull UUID workspaceId,
            UUID standupId,
            @Size(max = 64) String planItemId,
            @Size(max = 160) String label,
            FocusSessionEntity.Mode mode,
            @NotNull @Min(60) @Max(7200) Integer plannedDurationSec
    ) {}

    public record SessionResponse(
            UUID id,
            UUID userId,
            UUID workspaceId,
            UUID standupId,
            String planItemId,
            String label,
            FocusSessionEntity.Mode mode,
            FocusSessionEntity.Status status,
            int plannedDurationSec,
            int accumulatedActiveSec,
            long remainingSeconds,
            Instant startedAt,
            Instant lastResumedAt,
            Instant expectedEndAt,
            Instant completedAt,
            LocalDate localDate,
            Instant serverNow
    ) {
        public static SessionResponse from(FocusSessionEntity s, Instant serverNow) {
            long remaining;
            if (s.getStatus() == FocusSessionEntity.Status.RUNNING && s.getExpectedEndAt() != null) {
                remaining = Math.max(0, Duration.between(serverNow, s.getExpectedEndAt()).getSeconds());
            } else if (s.getStatus() == FocusSessionEntity.Status.PAUSED) {
                remaining = Math.max(0, s.getPlannedDurationSec() - s.getAccumulatedActiveSec());
            } else {
                remaining = 0;
            }
            return new SessionResponse(
                    s.getId(), s.getUserId(), s.getWorkspaceId(), s.getStandupId(),
                    s.getPlanItemId(), s.getLabel(), s.getMode(), s.getStatus(),
                    s.getPlannedDurationSec(), s.getAccumulatedActiveSec(), remaining,
                    s.getStartedAt(), s.getLastResumedAt(), s.getExpectedEndAt(),
                    s.getCompletedAt(), s.getLocalDate(), serverNow
            );
        }
    }

    public record ActiveTimerEnvelope(
            SessionResponse session,
            Instant serverNow
    ) {}
}
