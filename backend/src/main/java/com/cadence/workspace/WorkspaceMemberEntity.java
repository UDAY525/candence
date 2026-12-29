package com.cadence.workspace;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "workspace_members")
public class WorkspaceMemberEntity {
    @EmbeddedId
    private WorkspaceMemberId id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private WorkspaceRole role;

    @Column(name = "joined_at", nullable = false, updatable = false)
    private Instant joinedAt;

    public WorkspaceMemberId getId() { return id; }
    public void setId(WorkspaceMemberId id) { this.id = id; }
    public WorkspaceRole getRole() { return role; }
    public void setRole(WorkspaceRole role) { this.role = role; }
    public Instant getJoinedAt() { return joinedAt; }
    public void setJoinedAt(Instant joinedAt) { this.joinedAt = joinedAt; }
}
