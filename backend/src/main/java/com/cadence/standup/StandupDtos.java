package com.cadence.standup;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class StandupDtos {
    private StandupDtos() {}

    public record BlockerResponse(
            UUID id,
            UUID standupId,
            UUID workspaceId,
            UUID authorId,
            String title,
            String description,
            StandupBlockerEntity.Severity severity,
            StandupBlockerEntity.Status status,
            UUID assignedTo,
            UUID resolvedBy,
            String resolutionNote,
            Instant resolvedAt,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static BlockerResponse from(StandupBlockerEntity b) {
            return new BlockerResponse(
                    b.getId(), b.getStandupId(), b.getWorkspaceId(), b.getAuthorId(),
                    b.getTitle(), b.getDescription(), b.getSeverity(), b.getStatus(),
                    b.getAssignedTo(), b.getResolvedBy(), b.getResolutionNote(),
                    b.getResolvedAt(), b.getCreatedAt(), b.getUpdatedAt()
            );
        }
    }

    public record StandupResponse(
            UUID id,
            UUID workspaceId,
            UUID userId,
            LocalDate standupDate,
            StandupEntity.Status status,
            String yesterdaySummary,
            List<PlanItem> todayPlan,
            Short moodScore,
            List<BlockerResponse> blockers,
            Instant submittedAt,
            Instant editedAt,
            Instant updatedAt
    ) {}

    public record TodayStandupResponse(
            LocalDate localDate,
            boolean graceWindowActive,
            StandupResponse standup,
            List<PlanItem> carryoverTasks,
            List<BlockerResponse> unresolvedBlockers
    ) {}

    public record BlockerInput(
            UUID id,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 2000) String description,
            StandupBlockerEntity.Severity severity,
            UUID assignedTo
    ) {}

    public record UpsertStandupRequest(
            @NotNull StandupEntity.Status status,
            @Size(max = 10000) String yesterdaySummary,
            @Valid List<@NotNull PlanItem> todayPlan,
            @Min(1) @Max(5) Short moodScore,
            @Valid List<@NotNull BlockerInput> blockers
    ) {}

    public record AutoFillResponse(
            LocalDate standupDate,
            String suggestedYesterdaySummary,
            int completedFocusSessionsCount,
            int totalFocusMinutes,
            List<String> sessionHighlights,
            List<PlanItem> completedPlanItems
    ) {}

    public record UpdateBlockerRequest(
            StandupBlockerEntity.Status status,
            UUID assignedTo,
            @Size(max = 2000) String resolutionNote
    ) {}

    public record FeedEntry(
            StandupResponse standup,
            String authorDisplayName,
            String authorEmail,
            boolean hasOpenBlockers
    ) {}

    public record PendingMember(
            UUID userId,
            String displayName,
            String email
    ) {}

    public record StandupFeedResponse(
            LocalDate date,
            List<FeedEntry> entries,
            List<PendingMember> pendingMembers
    ) {}
}
