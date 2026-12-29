package com.cadence.analytics;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.io.Serializable;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

@Embeddable
public class DailyUserStatsId implements Serializable {
    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "stat_date", nullable = false)
    private LocalDate statDate;

    public DailyUserStatsId() {}

    public DailyUserStatsId(UUID userId, LocalDate statDate) {
        this.userId = userId;
        this.statDate = statDate;
    }

    public UUID getUserId() { return userId; }
    public LocalDate getStatDate() { return statDate; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof DailyUserStatsId that)) return false;
        return Objects.equals(userId, that.userId) && Objects.equals(statDate, that.statDate);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, statDate);
    }
}
