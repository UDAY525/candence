package com.cadence.workspace;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface WorkspaceInviteRepository extends JpaRepository<WorkspaceInviteEntity, UUID> {
    Optional<WorkspaceInviteEntity> findByTokenHash(String tokenHash);

    @Modifying
    @Query(value = """
            UPDATE workspace_invites
            SET use_count = use_count + 1
            WHERE id = :id
              AND use_count < max_uses
              AND revoked_at IS NULL
              AND expires_at > :now
            """, nativeQuery = true)
    int tryRedeemAtomically(UUID id, Instant now);
}
