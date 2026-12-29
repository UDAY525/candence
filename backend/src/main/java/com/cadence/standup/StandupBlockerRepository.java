package com.cadence.standup;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StandupBlockerRepository extends JpaRepository<StandupBlockerEntity, UUID> {
    List<StandupBlockerEntity> findByStandupIdOrderByCreatedAtAsc(UUID standupId);

    Optional<StandupBlockerEntity> findByIdAndWorkspaceId(UUID id, UUID workspaceId);

    @Query("""
            SELECT b FROM StandupBlockerEntity b
            WHERE b.workspaceId = :workspaceId
              AND b.authorId = :authorId
              AND b.status <> com.cadence.standup.StandupBlockerEntity.Status.RESOLVED
            ORDER BY b.createdAt ASC
            """)
    List<StandupBlockerEntity> findUnresolvedByAuthor(UUID workspaceId, UUID authorId);

    @Query("""
            SELECT b FROM StandupBlockerEntity b
            WHERE b.standupId IN :standupIds
            ORDER BY b.createdAt ASC
            """)
    List<StandupBlockerEntity> findByStandupIdIn(List<UUID> standupIds);
}
