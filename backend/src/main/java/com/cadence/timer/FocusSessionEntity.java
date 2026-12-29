package com.cadence.timer;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "focus_sessions")
public class FocusSessionEntity {
    public enum Mode { FOCUS, SHORT_BREAK, LONG_BREAK }
    public enum Status { RUNNING, PAUSED, COMPLETED, AUTO_COMPLETED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(name = "standup_id")
    private UUID standupId;

    @Column(name = "plan_item_id", length = 64)
    private String planItemId;

    @Column(nullable = false, length = 160)
    private String label = "Focus Session";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Mode mode = Mode.FOCUS;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.RUNNING;

    @Column(name = "planned_duration_sec", nullable = false)
    private int plannedDurationSec;

    @Column(name = "accumulated_active_sec", nullable = false)
    private int accumulatedActiveSec = 0;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "last_resumed_at")
    private Instant lastResumedAt;

    @Column(name = "expected_end_at")
    private Instant expectedEndAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "local_date", nullable = false)
    private LocalDate localDate;

    @Version
    @Column(nullable = false)
    private long version = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public UUID getStandupId() { return standupId; }
    public void setStandupId(UUID standupId) { this.standupId = standupId; }
    public String getPlanItemId() { return planItemId; }
    public void setPlanItemId(String planItemId) { this.planItemId = planItemId; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public Mode getMode() { return mode; }
    public void setMode(Mode mode) { this.mode = mode; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public int getPlannedDurationSec() { return plannedDurationSec; }
    public void setPlannedDurationSec(int plannedDurationSec) { this.plannedDurationSec = plannedDurationSec; }
    public int getAccumulatedActiveSec() { return accumulatedActiveSec; }
    public void setAccumulatedActiveSec(int accumulatedActiveSec) { this.accumulatedActiveSec = accumulatedActiveSec; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getLastResumedAt() { return lastResumedAt; }
    public void setLastResumedAt(Instant lastResumedAt) { this.lastResumedAt = lastResumedAt; }
    public Instant getExpectedEndAt() { return expectedEndAt; }
    public void setExpectedEndAt(Instant expectedEndAt) { this.expectedEndAt = expectedEndAt; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
    public LocalDate getLocalDate() { return localDate; }
    public void setLocalDate(LocalDate localDate) { this.localDate = localDate; }
    public long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
