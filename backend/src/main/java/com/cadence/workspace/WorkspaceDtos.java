package com.cadence.workspace;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

public final class WorkspaceDtos {
    private WorkspaceDtos() {}

    public record WorkspaceSummaryResponse(
            UUID id,
            String name,
            String slug,
            boolean isPersonal,
            LocalTime standupCutoffTime,
            WorkspaceRole myRole,
            long memberCount,
            Instant createdAt
    ) {}

    public record CreateWorkspaceRequest(
            @NotBlank @Size(min = 2, max = 100) String name,
            LocalTime standupCutoffTime
    ) {}

    public record ActiveFocusPresence(
            String status,
            String mode,
            String label,
            Instant expectedEndAt,
            long remainingSeconds
    ) {}

    public record WorkspaceMemberResponse(
            UUID userId,
            String displayName,
            String email,
            String timezone,
            WorkspaceRole role,
            Instant joinedAt,
            ActiveFocusPresence focusPresence,
            Instant serverNow
    ) {}

    public record CreateInviteRequest(
            WorkspaceRole role,
            @Min(1) @Max(720) Integer expiresInHours,
            @Min(1) @Max(1000) Integer maxUses
    ) {}

    public record InviteResponse(
            UUID id,
            UUID workspaceId,
            String token,
            String inviteUrl,
            WorkspaceRole role,
            int maxUses,
            int useCount,
            Instant expiresAt
    ) {}

    public record AcceptInviteResponse(
            UUID workspaceId,
            String workspaceName,
            WorkspaceRole role,
            boolean alreadyMember
    ) {}

    public record TransferOwnershipRequest(
            @NotNull UUID newOwnerId
    ) {}
}
