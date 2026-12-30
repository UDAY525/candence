import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Check, Link2, LogOut, Sparkles, Trash2, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '../../components/Modal';
import { apiRequest } from '../../api/client';
import {
  InviteResponseSchema,
  WorkspaceSummarySchema,
  type InviteResponse,
  type WorkspaceMember,
  type WorkspaceSummary,
} from '../../schemas/api';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';

interface CreateWorkspaceModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateWorkspaceModal({ open, onClose }: CreateWorkspaceModalProps) {
  const [name, setName] = useState('');
  const [cutoff, setCutoff] = useState('11:00');
  const queryClient = useQueryClient();
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest('/api/v1/workspaces', {
        method: 'POST',
        body: { name: name.trim(), standupCutoffTime: `${cutoff}:00` },
        schema: WorkspaceSummarySchema,
      }),
    onSuccess: (ws) => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setActiveWorkspaceId(ws.id);
      setName('');
      toast.success(`Created "${ws.name}"`);
      onClose();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Could not create workspace'),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error('Workspace name must be at least 2 characters');
      return;
    }
    createMutation.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create team workspace"
      subtitle="Share async standups, passive focus status, and blockers with your team."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="ws-name" className="block text-xs font-medium text-[var(--c-ink-muted)] mb-1.5">
            Workspace name
          </label>
          <input
            id="ws-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Core Engineering"
            className="w-full rounded-xl cadence-input px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label htmlFor="ws-cutoff" className="block text-xs font-medium text-[var(--c-ink-muted)] mb-1.5">
            Soft standup reminder time
          </label>
          <input
            id="ws-cutoff"
            type="time"
            value={cutoff}
            onChange={(e) => setCutoff(e.target.value)}
            className="rounded-xl cadence-input px-3.5 py-2 text-sm"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--c-border)] px-4 py-2 text-sm font-medium text-[var(--c-ink-muted)] hover:bg-[var(--c-surface-soft)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] px-5 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-60"
          >
            {createMutation.isPending ? 'Creating…' : 'Create workspace'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface ManageWorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  workspace: WorkspaceSummary;
  members: WorkspaceMember[];
  existingTeamWorkspaces?: WorkspaceSummary[];
}

export function ManageWorkspaceModal({
  open,
  onClose,
  workspace,
  members,
  existingTeamWorkspaces = [],
}: ManageWorkspaceModalProps) {
  const user = useAuthStore((s) => s.user);
  const userId = user?.id;
  const personalWsId = useAuthStore((s) => s.personalWorkspaceId);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const queryClient = useQueryClient();

  const [invite, setInvite] = useState<InviteResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');

  useEffect(() => {
    if (open) {
      setInvite(null);
      setCopied(false);
      const first = user?.displayName.split(' ')[0] ?? 'My';
      setNewTeamName(`${first}'s Team`);
    }
  }, [open, workspace.id, user?.displayName]);

  const canManage = workspace.myRole === 'OWNER' || workspace.myRole === 'ADMIN';
  const isOwner = workspace.myRole === 'OWNER';

  const inviteMutation = useMutation({
    mutationFn: (targetWsId: string) =>
      apiRequest(`/api/v1/workspaces/${targetWsId}/invites`, {
        method: 'POST',
        body: { role: 'MEMBER', expiresInHours: 72, maxUses: 10 },
        schema: InviteResponseSchema,
      }),
    onSuccess: (res) => {
      setInvite(res);
      toast.success('Invite link ready (valid 72h, 10 uses)');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create invite'),
  });

  // One-click flow for Personal Workspace users: create a Team Workspace AND immediately mint its invite link!
  const createTeamAndInviteMutation = useMutation({
    mutationFn: async () => {
      const name = newTeamName.trim();
      if (name.length < 2) {
        throw new Error('Team name must be at least 2 characters');
      }
      const created = await apiRequest('/api/v1/workspaces', {
        method: 'POST',
        body: { name, standupCutoffTime: '11:00:00' },
        schema: WorkspaceSummarySchema,
      });
      const createdInvite = await apiRequest(`/api/v1/workspaces/${created.id}/invites`, {
        method: 'POST',
        body: { role: 'MEMBER', expiresInHours: 72, maxUses: 10 },
        schema: InviteResponseSchema,
      });
      return { created, createdInvite };
    },
    onSuccess: ({ created, createdInvite }) => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setActiveWorkspaceId(created.id);
      setInvite(createdInvite);
      toast.success(`Created "${created.name}" & generated your invite link!`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Could not create team invite'),
  });

  const leaveOrRemoveMutation = useMutation({
    mutationFn: (targetUserId: string) =>
      apiRequest(`/api/v1/workspaces/${workspace.id}/members/${targetUserId}`, {
        method: 'DELETE',
      }),
    onSuccess: (_, targetUserId) => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      queryClient.invalidateQueries({ queryKey: ['workspaceMembers', workspace.id] });
      if (targetUserId === userId) {
        setActiveWorkspaceId(personalWsId);
        toast.success(`Left ${workspace.name}`);
        onClose();
      } else {
        toast.success('Member removed');
      }
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Action failed'),
  });

  const deleteWsMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/v1/workspaces/${workspace.id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setActiveWorkspaceId(personalWsId);
      toast.success(`Deleted ${workspace.name}`);
      onClose();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Could not delete workspace'),
  });

  const copyInvite = async () => {
    if (!invite) return;
    await navigator.clipboard.writeText(invite.inviteUrl);
    setCopied(true);
    toast.success('Invite link copied!');
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={workspace.isPersonal ? 'Invite teammates' : workspace.name}
      subtitle={
        workspace.isPersonal
          ? 'Your Personal Workspace stays private. Switch to or create a Team Workspace to share invite links.'
          : `Team workspace · ${members.length} member${members.length === 1 ? '' : 's'}`
      }
    >
      <div className="space-y-5">
        {/* Personal workspace fast-track to Team + Invite */}
        {workspace.isPersonal && (
          <div className="space-y-4">
            {existingTeamWorkspaces.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--c-ink-soft)]">
                  Switch to an existing team
                </span>
                <div className="space-y-1.5">
                  {existingTeamWorkspaces.map((tw) => (
                    <button
                      key={tw.id}
                      type="button"
                      onClick={() => {
                        setActiveWorkspaceId(tw.id);
                        setInvite(null);
                      }}
                      className="w-full flex items-center justify-between rounded-xl border border-[var(--c-border)] bg-[var(--c-surface-soft)] hover:border-[var(--c-accent-border)] px-3.5 py-2.5 text-sm text-[var(--c-ink)] transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                        {tw.name}
                      </span>
                      <span className="text-xs text-[var(--c-accent-text)] font-medium">
                        Open &amp; invite →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--c-accent-text)]">
                <Sparkles className="w-4 h-4 text-[#FACC15]" />
                Create a team &amp; get an invite link
              </div>
              <input
                type="text"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Team name (e.g., Product Squad)"
                className="w-full rounded-xl cadence-input px-3.5 py-2.5 text-sm"
              />
              <button
                type="button"
                disabled={createTeamAndInviteMutation.isPending}
                onClick={() => createTeamAndInviteMutation.mutate()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white text-sm font-semibold px-4 py-2.5 transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                {createTeamAndInviteMutation.isPending
                  ? 'Creating link…'
                  : 'Create team & get link'}
              </button>
            </div>
          </div>
        )}

        {/* Team workspace invite generator */}
        {!workspace.isPersonal && canManage && (
          <div className="rounded-2xl bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--c-accent-text)]">
                <Link2 className="w-4 h-4" />
                Shareable invite link
              </div>
              <button
                type="button"
                disabled={inviteMutation.isPending}
                onClick={() => inviteMutation.mutate(workspace.id)}
                className="rounded-xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white text-xs font-semibold px-3.5 py-1.5 transition-colors disabled:opacity-60"
              >
                {inviteMutation.isPending ? 'Generating…' : invite ? 'New link' : 'Generate link'}
              </button>
            </div>
            {!invite && (
              <p className="text-xs text-[var(--c-ink-muted)]">
                Creates a secure link valid for 72 hours (up to 10 teammates).
              </p>
            )}
          </div>
        )}

        {/* Display generated invite URL in both flows */}
        {invite && (
          <div className="rounded-2xl bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] p-3.5 space-y-2">
            <div className="text-xs font-semibold text-[var(--c-sun-text)]">
              Send this link to your teammates
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-[var(--c-surface)] border border-[var(--c-border)] px-3 py-2">
              <span className="flex-1 text-xs font-mono text-[var(--c-ink)] truncate">
                {invite.inviteUrl}
              </span>
              <button
                type="button"
                onClick={copyInvite}
                className="inline-flex items-center gap-1 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] px-2.5 py-1 text-xs font-semibold text-[#112218] transition-colors shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        {/* Member list */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--c-ink-soft)]">
            <Users className="w-3.5 h-3.5" />
            Members
          </div>
          <div className="divide-y divide-[var(--c-border)] rounded-2xl border border-[var(--c-border)] overflow-hidden">
            {members.map((m) => (
              <div
                key={m.userId}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[var(--c-surface)]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--c-ink)] truncate">
                    {m.displayName}
                    {m.userId === userId && (
                      <span className="ml-1.5 text-xs text-[var(--c-ink-soft)]">(you)</span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--c-ink-soft)] truncate">{m.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--c-surface-soft)] border border-[var(--c-border)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--c-ink-muted)]">
                    {m.role}
                  </span>
                  {!workspace.isPersonal &&
                    canManage &&
                    m.userId !== userId &&
                    m.role !== 'OWNER' && (
                      <button
                        type="button"
                        onClick={() => leaveOrRemoveMutation.mutate(m.userId)}
                        className="p-1.5 rounded-lg text-[var(--c-ink-soft)] hover:text-[var(--c-danger-text)] hover:bg-[var(--c-danger-soft)] transition-colors"
                        title="Remove member"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {!workspace.isPersonal && (
          <div className="pt-3 border-t border-[var(--c-border)] flex items-center justify-between gap-2">
            {userId && (
              <button
                type="button"
                onClick={() => leaveOrRemoveMutation.mutate(userId)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--c-border)] hover:border-[var(--c-danger-border)] hover:bg-[var(--c-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--c-ink-muted)] hover:text-[var(--c-danger-text)] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Leave workspace
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Delete "${workspace.name}" and all its standups?`)) {
                    deleteWsMutation.mutate();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--c-danger-soft)] border border-[var(--c-danger-border)] px-3 py-2 text-xs font-medium text-[var(--c-danger-text)] hover:opacity-90 transition-opacity"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete workspace
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
