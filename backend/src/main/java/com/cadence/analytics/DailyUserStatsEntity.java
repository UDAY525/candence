package com.cadence.analytics;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "daily_user_stats")
public class DailyUserStatsEntity {
    @EmbeddedId
    private DailyUserStatsId id;

    @Column(name = "focus_seconds", nullable = false)
    private int focusSeconds = 0;

    @Column(name = "completed_sessions", nullable = false)
    private int completedSessions = 0;

    @Column(name = "standup_submitted", nullable = false)
    private boolean standupSubmitted = false;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public DailyUserStatsId getId() { return id; }
    public void setId(DailyUserStatsId id) { this.id = id; }
    public int getFocusSeconds() { return focusSeconds; }
    public void setFocusSeconds(int focusSeconds) { this.focusSeconds = focusSeconds; }
    public int getCompletedSessions() { return completedSessions; }
    public void setCompletedSessions(int completedSessions) { this.completedSessions = completedSessions; }
    public boolean isStandupSubmitted() { return standupSubmitted; }
    public void setStandupSubmitted(boolean standupSubmitted) { this.standupSubmitted = standupSubmitted; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
