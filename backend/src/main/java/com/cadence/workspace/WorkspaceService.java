package com.cadence.workspace;

import com.cadence.common.ApiException;
import com.cadence.common.HashUtils;
import com.cadence.config.AppProperties;
import com.cadence.user.UserEntity;
import com.cadence.user.UserRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.util.*;

@Service
public class WorkspaceService {
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository memberRepository;
    private final WorkspaceInviteRepository inviteRepository;
    private final UserRepository userRepository;
    private final JdbcTemplate jdbcTemplate;
    private final AppProperties props;
    private final Clock clock;

    public WorkspaceService(
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository memberRepository,
            WorkspaceInviteRepository inviteRepository,
            UserRepository userRepository,
            JdbcTemplate jdbcTemplate,
            AppProperties props,
            Clock clock
    ) {
        this.workspaceRepository = workspaceRepository;
        this.memberRepository = memberRepository;
        this.inviteRepository = inviteRepository;
        this.userRepository = userRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.props = props;
        this.clock = clock;
    }

    public WorkspaceMemberEntity requireMembership(UUID workspaceId, UUID userId) {
        return memberRepository.findById(new WorkspaceMemberId(workspaceId, userId))
                .orElseThrow(() -> ApiException.forbidden("NOT_WORKSPACE_MEMBER", "You are not a member of this workspace"));
    }

    public WorkspaceMemberEntity requireAdminOrOwner(UUID workspaceId, UUID userId) {
        WorkspaceMemberEntity m = requireMembership(workspaceId, userId);
        if (m.getRole() != WorkspaceRole.OWNER && m.getRole() != WorkspaceRole.ADMIN) {
            throw ApiException.forbidden("INSUFFICIENT_ROLE", "Owner or Admin role is required for this action");
        }
        return m;
    }

    public List<UUID> listWorkspaceIdsForUser(UUID userId) {
        return memberRepository.findByUserId(userId).stream()
                .map(m -> m.getId().getWorkspaceId())
                .toList();
    }

    @Transactional
    public WorkspaceEntity createPersonalWorkspace(UserEntity user) {
        Instant now = Instant.now(clock);
        WorkspaceEntity ws = new WorkspaceEntity();
        ws.setName(user.getDisplayName() + "'s Workspace");
        ws.setSlug(generateUniqueSlug("personal-" + user.getDisplayName()));
        ws.setPersonal(true);
        ws.setStandupCutoffTime(LocalTime.of(11, 0));
        ws.setCreatedBy(user.getId());
        ws.setCreatedAt(now);
        ws.setUpdatedAt(now);
        ws = workspaceRepository.save(ws);

        WorkspaceMemberEntity member = new WorkspaceMemberEntity();
        member.setId(new WorkspaceMemberId(ws.getId(), user.getId()));
        member.setRole(WorkspaceRole.OWNER);
        member.setJoinedAt(now);
        memberRepository.save(member);
        return ws;
    }

    @Transactional(readOnly = true)
    public List<WorkspaceDtos.WorkspaceSummaryResponse> listMyWorkspaces(UUID userId) {
        List<WorkspaceMemberEntity> memberships = memberRepository.findByUserId(userId);
        List<WorkspaceDtos.WorkspaceSummaryResponse> result = new ArrayList<>();
        for (WorkspaceMemberEntity m : memberships) {
            WorkspaceEntity ws = workspaceRepository.findById(m.getId().getWorkspaceId()).orElse(null);
            if (ws == null) continue;
            long count = memberRepository.countByWorkspaceId(ws.getId());
            result.add(new WorkspaceDtos.WorkspaceSummaryResponse(
                    ws.getId(), ws.getName(), ws.getSlug(), ws.isPersonal(),
                    ws.getStandupCutoffTime(), m.getRole(), count, ws.getCreatedAt()
            ));
        }
        return result;
    }

    @Transactional
    public WorkspaceDtos.WorkspaceSummaryResponse createTeamWorkspace(UUID userId, WorkspaceDtos.CreateWorkspaceRequest req) {
        Instant now = Instant.now(clock);
        WorkspaceEntity ws = new WorkspaceEntity();
        ws.setName(req.name().trim());
        ws.setSlug(generateUniqueSlug(req.name()));
        ws.setPersonal(false);
        ws.setStandupCutoffTime(req.standupCutoffTime() != null ? req.standupCutoffTime() : LocalTime.of(11, 0));
        ws.setCreatedBy(userId);
        ws.setCreatedAt(now);
        ws.setUpdatedAt(now);
        ws = workspaceRepository.save(ws);

        WorkspaceMemberEntity owner = new WorkspaceMemberEntity();
        owner.setId(new WorkspaceMemberId(ws.getId(), userId));
        owner.setRole(WorkspaceRole.OWNER);
        owner.setJoinedAt(now);
        memberRepository.save(owner);

        return new WorkspaceDtos.WorkspaceSummaryResponse(
                ws.getId(), ws.getName(), ws.getSlug(), ws.isPersonal(),
                ws.getStandupCutoffTime(), WorkspaceRole.OWNER, 1, ws.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<WorkspaceDtos.WorkspaceMemberResponse> listMembers(UUID workspaceId, UUID userId) {
        requireMembership(workspaceId, userId);
        Instant now = Instant.now(clock);
        List<WorkspaceMemberEntity> members = memberRepository.findByWorkspaceId(workspaceId);
        List<UUID> memberIds = members.stream().map(m -> m.getId().getUserId()).toList();
        Map<UUID, UserEntity> usersById = new HashMap<>();
        userRepository.findAllById(memberIds).forEach(u -> usersById.put(u.getId(), u));

        Map<UUID, WorkspaceDtos.ActiveFocusPresence> presenceMap = loadActiveFocusPresence(memberIds, now);
        List<WorkspaceDtos.WorkspaceMemberResponse> result = new ArrayList<>();
        for (WorkspaceMemberEntity m : members) {
            UserEntity u = usersById.get(m.getId().getUserId());
            if (u == null) continue;
            result.add(new WorkspaceDtos.WorkspaceMemberResponse(
                    u.getId(), u.getDisplayName(), u.getEmail(), u.getTimezone(),
                    m.getRole(), m.getJoinedAt(), presenceMap.get(u.getId()), now
            ));
        }
        return result;
    }

    @Transactional
    public WorkspaceDtos.InviteResponse createInvite(UUID workspaceId, UUID userId, WorkspaceDtos.CreateInviteRequest req) {
        requireAdminOrOwner(workspaceId, userId);
        WorkspaceEntity ws = workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> ApiException.notFound("WORKSPACE_NOT_FOUND", "Workspace not found"));
        if (ws.isPersonal()) {
            throw ApiException.unprocessable("PERSONAL_WORKSPACE_NO_INVITE", "Personal workspaces cannot generate invite links");
        }
        WorkspaceRole role = req.role() != null ? req.role() : WorkspaceRole.MEMBER;
        if (role == WorkspaceRole.OWNER) {
            throw ApiException.badRequest("INVALID_INVITE_ROLE", "Invites cannot grant OWNER role");
        }
        int expiresInHours = req.expiresInHours() != null ? req.expiresInHours() : 72;
        int maxUses = req.maxUses() != null ? req.maxUses() : 10;

        String rawToken = HashUtils.randomOpaqueToken();
        Instant now = Instant.now(clock);
        WorkspaceInviteEntity invite = new WorkspaceInviteEntity();
        invite.setWorkspaceId(workspaceId);
        invite.setTokenHash(HashUtils.sha256Hex(rawToken));
        invite.setCreatedBy(userId);
        invite.setRole(role);
        invite.setMaxUses(maxUses);
        invite.setUseCount(0);
        invite.setExpiresAt(now.plus(Duration.ofHours(expiresInHours)));
        invite.setCreatedAt(now);
        invite = inviteRepository.save(invite);

        String url = props.frontendUrl() + "/invite/" + rawToken;
        return new WorkspaceDtos.InviteResponse(
                invite.getId(), invite.getWorkspaceId(), rawToken, url,
                invite.getRole(), invite.getMaxUses(), invite.getUseCount(), invite.getExpiresAt()
        );
    }

    @Transactional
    public WorkspaceDtos.AcceptInviteResponse acceptInvite(String rawToken, UUID userId) {
        String tokenHash = HashUtils.sha256Hex(rawToken);
        WorkspaceInviteEntity invite = inviteRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> ApiException.gone("INVITE_INVALID", "Invite link is invalid or expired"));
        WorkspaceEntity ws = workspaceRepository.findById(invite.getWorkspaceId())
                .orElseThrow(() -> ApiException.gone("INVITE_INVALID", "Workspace no longer exists"));
        if (ws.isPersonal()) {
            throw ApiException.gone("INVITE_INVALID", "Personal workspace invites are not allowed");
        }

        WorkspaceMemberId memberId = new WorkspaceMemberId(ws.getId(), userId);
        Optional<WorkspaceMemberEntity> existing = memberRepository.findById(memberId);
        if (existing.isPresent()) {
            return new WorkspaceDtos.AcceptInviteResponse(ws.getId(), ws.getName(), existing.get().getRole(), true);
        }

        Instant now = Instant.now(clock);
        int updated = inviteRepository.tryRedeemAtomically(invite.getId(), now);
        if (updated == 0) {
            throw ApiException.gone("INVITE_EXHAUSTED", "Invite link has expired, been revoked, or reached max uses");
        }

        WorkspaceMemberEntity member = new WorkspaceMemberEntity();
        member.setId(memberId);
        member.setRole(invite.getRole());
        member.setJoinedAt(now);
        memberRepository.save(member);
        return new WorkspaceDtos.AcceptInviteResponse(ws.getId(), ws.getName(), member.getRole(), false);
    }

    @Transactional
    public void removeMember(UUID workspaceId, UUID targetUserId, UUID actorUserId) {
        WorkspaceEntity ws = workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> ApiException.notFound("WORKSPACE_NOT_FOUND", "Workspace not found"));
        if (ws.isPersonal()) {
            throw ApiException.unprocessable("PERSONAL_WORKSPACE_PROTECTED", "Cannot leave or remove members from a personal workspace");
        }

        WorkspaceMemberEntity actor = requireMembership(workspaceId, actorUserId);
        WorkspaceMemberEntity target = memberRepository.findById(new WorkspaceMemberId(workspaceId, targetUserId))
                .orElseThrow(() -> ApiException.notFound("MEMBER_NOT_FOUND", "Member not found in workspace"));

        boolean isSelf = actorUserId.equals(targetUserId);
        if (!isSelf && actor.getRole() != WorkspaceRole.OWNER && actor.getRole() != WorkspaceRole.ADMIN) {
            throw ApiException.forbidden("INSUFFICIENT_ROLE", "Only Owner or Admin can remove other members");
        }
        if (!isSelf && target.getRole() == WorkspaceRole.OWNER) {
            throw ApiException.forbidden("CANNOT_REMOVE_OWNER", "Cannot remove the workspace owner");
        }
        if (target.getRole() == WorkspaceRole.OWNER) {
            long count = memberRepository.countByWorkspaceId(workspaceId);
            if (count > 1) {
                throw ApiException.conflict("TRANSFER_OWNERSHIP_REQUIRED", "Transfer ownership before leaving a workspace with other members");
            }
            workspaceRepository.delete(ws);
            return;
        }
        memberRepository.delete(target);
    }

    @Transactional
    public void deleteWorkspace(UUID workspaceId, UUID actorUserId) {
        WorkspaceEntity ws = workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> ApiException.notFound("WORKSPACE_NOT_FOUND", "Workspace not found"));
        if (ws.isPersonal()) {
            throw ApiException.unprocessable("PERSONAL_WORKSPACE_PROTECTED", "Personal workspace cannot be deleted");
        }
        WorkspaceMemberEntity actor = requireMembership(workspaceId, actorUserId);
        if (actor.getRole() != WorkspaceRole.OWNER) {
            throw ApiException.forbidden("OWNER_REQUIRED", "Only the workspace owner can delete the workspace");
        }
        workspaceRepository.delete(ws);
    }

    @Transactional
    public void transferOwnership(UUID workspaceId, UUID newOwnerId, UUID actorUserId) {
        WorkspaceEntity ws = workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> ApiException.notFound("WORKSPACE_NOT_FOUND", "Workspace not found"));
        if (ws.isPersonal()) {
            throw ApiException.unprocessable("PERSONAL_WORKSPACE_PROTECTED", "Cannot transfer ownership of a personal workspace");
        }
        WorkspaceMemberEntity actor = requireMembership(workspaceId, actorUserId);
        if (actor.getRole() != WorkspaceRole.OWNER) {
            throw ApiException.forbidden("OWNER_REQUIRED", "Only the current owner can transfer ownership");
        }
        if (actorUserId.equals(newOwnerId)) {
            throw ApiException.badRequest("SAME_OWNER", "New owner must be a different member");
        }
        WorkspaceMemberEntity target = memberRepository.findById(new WorkspaceMemberId(workspaceId, newOwnerId))
                .orElseThrow(() -> ApiException.notFound("MEMBER_NOT_FOUND", "Target user is not a member of this workspace"));
        actor.setRole(WorkspaceRole.ADMIN);
        target.setRole(WorkspaceRole.OWNER);
        memberRepository.save(actor);
        memberRepository.save(target);
        ws.setUpdatedAt(Instant.now(clock));
        workspaceRepository.save(ws);
    }

    private Map<UUID, WorkspaceDtos.ActiveFocusPresence> loadActiveFocusPresence(List<UUID> userIds, Instant now) {
        if (userIds.isEmpty()) return Map.of();
        String placeholders = String.join(",", Collections.nCopies(userIds.size(), "?"));
        String sql = """
                SELECT user_id, status, mode, label, expected_end_at, planned_duration_sec, accumulated_active_sec
                FROM focus_sessions
                WHERE status IN ('RUNNING', 'PAUSED') AND user_id IN (%s)
                """.formatted(placeholders);
        Map<UUID, WorkspaceDtos.ActiveFocusPresence> map = new HashMap<>();
        jdbcTemplate.query(sql, rs -> {
            UUID uid = rs.getObject("user_id", UUID.class);
            String status = rs.getString("status");
            String mode = rs.getString("mode");
            String label = rs.getString("label");
            var ts = rs.getTimestamp("expected_end_at");
            Instant expectedEnd = ts != null ? ts.toInstant() : null;
            int planned = rs.getInt("planned_duration_sec");
            int acc = rs.getInt("accumulated_active_sec");
            long remaining = expectedEnd != null
                    ? Math.max(0, Duration.between(now, expectedEnd).getSeconds())
                    : Math.max(0, planned - acc);
            map.put(uid, new WorkspaceDtos.ActiveFocusPresence(status, mode, label, expectedEnd, remaining));
        }, userIds.toArray());
        return map;
    }

    private String generateUniqueSlug(String name) {
        String normalized = Normalizer.normalize(name, Normalizer.Form.NFD)
                .replaceAll("[^\\p{ASCII}]", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        if (normalized.isBlank()) normalized = "workspace";
        if (normalized.length() > 60) normalized = normalized.substring(0, 60);
        String candidate = normalized + "-" + UUID.randomUUID().toString().substring(0, 8);
        while (workspaceRepository.existsBySlug(candidate)) {
            candidate = normalized + "-" + UUID.randomUUID().toString().substring(0, 8);
        }
        return candidate;
    }
}
