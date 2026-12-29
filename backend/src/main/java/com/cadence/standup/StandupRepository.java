package com.cadence.standup;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StandupRepository extends JpaRepository<StandupEntity, UUID> {
    Optional<StandupEntity> findByWorkspaceIdAndUserIdAndStandupDate(UUID workspaceId, UUID userId, LocalDate standupDate);

    List<StandupEntity> findByWorkspaceIdAndStandupDateOrderBySubmittedAtDesc(UUID workspaceId, LocalDate standupDate);

    @Query("""
            SELECT s FROM StandupEntity s
            WHERE s.workspaceId = :workspaceId AND s.userId = :userId AND s.standupDate < :beforeDate
            ORDER BY s.standupDate DESC
            LIMIT 1
            """)
    Optional<StandupEntity> findPreviousStandup(UUID workspaceId, UUID userId, LocalDate beforeDate);
}
