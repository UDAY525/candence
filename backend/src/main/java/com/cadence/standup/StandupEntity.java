package com.cadence.standup;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "standups")
public class StandupEntity {
    public enum Status { DRAFT, SUBMITTED }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "standup_date", nullable = false)
    private LocalDate standupDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.DRAFT;

    @Column(name = "yesterday_summary", nullable = false, columnDefinition = "text")
    private String yesterdaySummary = "";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "today_plan", nullable = false, columnDefinition = "jsonb")
    private List<PlanItem> todayPlan = new ArrayList<>();

    @Column(name = "mood_score")
    private Short moodScore;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "edited_at")
    private Instant editedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UUID getId() { return id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public LocalDate getStandupDate() { return standupDate; }
    public void setStandupDate(LocalDate standupDate) { this.standupDate = standupDate; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public String getYesterdaySummary() { return yesterdaySummary; }
    public void setYesterdaySummary(String yesterdaySummary) { this.yesterdaySummary = yesterdaySummary; }
    public List<PlanItem> getTodayPlan() { return todayPlan; }
    public void setTodayPlan(List<PlanItem> todayPlan) { this.todayPlan = todayPlan; }
    public Short getMoodScore() { return moodScore; }
    public void setMoodScore(Short moodScore) { this.moodScore = moodScore; }
    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant submittedAt) { this.submittedAt = submittedAt; }
    public Instant getEditedAt() { return editedAt; }
    public void setEditedAt(Instant editedAt) { this.editedAt = editedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
