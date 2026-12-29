package com.cadence.analytics;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface DailyUserStatsRepository extends JpaRepository<DailyUserStatsEntity, DailyUserStatsId> {
    @Query("SELECT s FROM DailyUserStatsEntity s WHERE s.id.userId = :userId AND s.id.statDate BETWEEN :from AND :to ORDER BY s.id.statDate ASC")
    List<DailyUserStatsEntity> findRange(UUID userId, LocalDate from, LocalDate to);
}
