package com.cadence.workspace;

import com.cadence.common.SecurityUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/workspaces")
@Tag(name = "Workspaces")
public class WorkspaceController {
    private final WorkspaceService workspaceService;

    public WorkspaceController(WorkspaceService workspaceService) {
        this.workspaceService = workspaceService;
    }

    @GetMapping
    @Operation(summary = "List user's workspaces (personal + team)")
    public List<WorkspaceDtos.WorkspaceSummaryResponse> listWorkspaces() {
        return workspaceService.listMyWorkspaces(SecurityUtils.currentUserId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a new team workspace")
    public WorkspaceDtos.WorkspaceSummaryResponse createWorkspace(@Valid @RequestBody WorkspaceDtos.CreateWorkspaceRequest req) {
        return workspaceService.createTeamWorkspace(SecurityUtils.currentUserId(), req);
    }

    @DeleteMapping("/{wsId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a team workspace (Owner only; personal workspace protected)")
    public void deleteWorkspace(@PathVariable UUID wsId) {
        workspaceService.deleteWorkspace(wsId, SecurityUtils.currentUserId());
    }

    @GetMapping("/{wsId}/members")
    @Operation(summary = "List workspace members with live passive focus presence")
    public List<WorkspaceDtos.WorkspaceMemberResponse> listMembers(@PathVariable UUID wsId) {
        return workspaceService.listMembers(wsId, SecurityUtils.currentUserId());
    }

    @PostMapping("/{wsId}/invites")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Generate invite link (Owner/Admin only; personal workspace blocked)")
    public WorkspaceDtos.InviteResponse createInvite(
            @PathVariable UUID wsId,
            @Valid @RequestBody WorkspaceDtos.CreateInviteRequest req
    ) {
        return workspaceService.createInvite(wsId, SecurityUtils.currentUserId(), req);
    }

    @PostMapping("/invites/{token}/accept")
    @Operation(summary = "Atomically redeem an invite token and join the workspace")
    public WorkspaceDtos.AcceptInviteResponse acceptInvite(@PathVariable String token) {
        return workspaceService.acceptInvite(token, SecurityUtils.currentUserId());
    }

    @DeleteMapping("/{wsId}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Leave or remove a member from a team workspace")
    public void removeMember(@PathVariable UUID wsId, @PathVariable UUID userId) {
        workspaceService.removeMember(wsId, userId, SecurityUtils.currentUserId());
    }

    @PostMapping("/{wsId}/transfer-ownership")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Transfer workspace OWNER role to another member")
    public void transferOwnership(
            @PathVariable UUID wsId,
            @Valid @RequestBody WorkspaceDtos.TransferOwnershipRequest req
    ) {
        workspaceService.transferOwnership(wsId, req.newOwnerId(), SecurityUtils.currentUserId());
    }
}
