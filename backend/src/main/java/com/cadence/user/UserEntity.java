package com.cadence.user;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "users")
public class UserEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 255)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(name = "display_name", nullable = false, length = 100)
    private String displayName;

    @Column(nullable = false, length = 64)
    private String timezone = "UTC";

    @Column(name = "work_days", nullable = false)
    private short workDays = 31;

    @Column(name = "default_focus_sec", nullable = false)
    private int defaultFocusSec = 1500;

    @Column(name = "default_break_sec", nullable = false)
    private int defaultBreakSec = 300;

    @Column(name = "current_streak", nullable = false)
    private int currentStreak = 0;

    @Column(name = "longest_streak", nullable = false)
    private int longestStreak = 0;

    @Column(name = "streak_freezes", nullable = false)
    private short streakFreezes = 0;

    @Column(name = "last_active_date")
    private LocalDate lastActiveDate;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }
    public short getWorkDays() { return workDays; }
    public void setWorkDays(short workDays) { this.workDays = workDays; }
    public int getDefaultFocusSec() { return defaultFocusSec; }
    public void setDefaultFocusSec(int defaultFocusSec) { this.defaultFocusSec = defaultFocusSec; }
    public int getDefaultBreakSec() { return defaultBreakSec; }
    public void setDefaultBreakSec(int defaultBreakSec) { this.defaultBreakSec = defaultBreakSec; }
    public int getCurrentStreak() { return currentStreak; }
    public void setCurrentStreak(int currentStreak) { this.currentStreak = currentStreak; }
    public int getLongestStreak() { return longestStreak; }
    public void setLongestStreak(int longestStreak) { this.longestStreak = longestStreak; }
    public short getStreakFreezes() { return streakFreezes; }
    public void setStreakFreezes(short streakFreezes) { this.streakFreezes = streakFreezes; }
    public LocalDate getLastActiveDate() { return lastActiveDate; }
    public void setLastActiveDate(LocalDate lastActiveDate) { this.lastActiveDate = lastActiveDate; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
