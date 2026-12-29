package com.cadence.timer;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FocusSessionRepository extends JpaRepository<FocusSessionEntity, UUID> {
    @Query("SELECT s FROM FocusSessionEntity s WHERE s.userId = :userId AND s.status IN (com.cadence.timer.FocusSessionEntity.Status.RUNNING, com.cadence.timer.FocusSessionEntity.Status.PAUSED)")
    Optional<FocusSessionEntity> findActiveByUserId(UUID userId);

    @Query("SELECT s FROM FocusSessionEntity s WHERE s.status = com.cadence.timer.FocusSessionEntity.Status.RUNNING AND s.expectedEndAt <= :now")
    List<FocusSessionEntity> findDueForAutoComplete(Instant now);

    @Query("SELECT s FROM FocusSessionEntity s WHERE s.status = com.cadence.timer.FocusSessionEntity.Status.PAUSED AND s.updatedAt <= :cutoff")
    List<FocusSessionEntity> findStalePaused(Instant cutoff);

    @Query("""
            SELECT s FROM FocusSessionEntity s
            WHERE s.userId = :userId
              AND s.localDate BETWEEN :from AND :to
              AND (:workspaceId IS NULL OR s.workspaceId = :workspaceId)
            ORDER BY s.startedAt DESC
            """)
    Page<FocusSessionEntity> findHistory(UUID userId, LocalDate from, LocalDate to, UUID workspaceId, Pageable pageable);

    @Query("""
            SELECT s FROM FocusSessionEntity s
            WHERE s.userId = :userId
              AND s.workspaceId = :workspaceId
              AND s.localDate = :localDate
              AND s.mode = com.cadence.timer.FocusSessionEntity.Mode.FOCUS
              AND s.status IN (com.cadence.timer.FocusSessionEntity.Status.COMPLETED, com.cadence.timer.FocusSessionEntity.Status.AUTO_COMPLETED)
              AND s.accumulatedActiveSec >= 60
            ORDER BY s.startedAt ASC
            """)
    List<FocusSessionEntity> findCompletedFocusForDay(UUID userId, UUID workspaceId, LocalDate localDate);
}
