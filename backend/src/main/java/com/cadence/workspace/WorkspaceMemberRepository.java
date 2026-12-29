package com.cadence.workspace;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.UUID;

public interface WorkspaceMemberRepository extends JpaRepository<WorkspaceMemberEntity, WorkspaceMemberId> {
    @Query("SELECT m FROM WorkspaceMemberEntity m WHERE m.id.userId = :userId ORDER BY m.joinedAt ASC")
    List<WorkspaceMemberEntity> findByUserId(UUID userId);

    @Query("SELECT m FROM WorkspaceMemberEntity m WHERE m.id.workspaceId = :workspaceId ORDER BY m.joinedAt ASC")
    List<WorkspaceMemberEntity> findByWorkspaceId(UUID workspaceId);

    @Query("SELECT COUNT(m) FROM WorkspaceMemberEntity m WHERE m.id.workspaceId = :workspaceId")
    long countByWorkspaceId(UUID workspaceId);
}
