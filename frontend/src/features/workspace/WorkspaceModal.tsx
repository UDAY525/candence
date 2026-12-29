import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Check, Link2, LogOut, Trash2, Users } from 'lucide-react';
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
          <label htmlFor="ws-name" className="block text-xs font-medium text-[#53685A] mb-1.5">
            Workspace name
          </label>
          <input
            id="ws-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Core Engineering"
            className="w-full rounded-xl border border-[#DCE5DA] bg-[#FAFAF6] px-3.5 py-2.5 text-sm text-[#14261C] focus:outline-none focus:border-[#16A34A] focus:ring-4 focus:ring-[#DCFCE7]"
          />
        </div>
        <div>
          <label htmlFor="ws-cutoff" className="block text-xs font-medium text-[#53685A] mb-1.5">
            Soft standup reminder time
          </label>
          <input
            id="ws-cutoff"
            type="time"
            value={cutoff}
            onChange={(e) => setCutoff(e.target.value)}
            className="rounded-xl border border-[#DCE5DA] bg-[#FAFAF6] px-3.5 py-2 text-sm text-[#14261C] focus:outline-none focus:border-[#16A34A]"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DCE5DA] px-4 py-2 text-sm font-medium text-[#53685A] hover:bg-[#F3F7F2]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-xl bg-[#15803D] hover:bg-[#166534] px-5 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-60"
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
}

export function ManageWorkspaceModal({
  open,
  onClose,
  workspace,
  members,
}: ManageWorkspaceModalProps) {
  const userId = useAuthStore((s) => s.user?.id);
  const personalWsId = useAuthStore((s) => s.personalWorkspaceId);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const queryClient = useQueryClient();

  const [invite, setInvite] = useState<InviteResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const canManage = workspace.myRole === 'OWNER' || workspace.myRole === 'ADMIN';
  const isOwner = workspace.myRole === 'OWNER';

  const inviteMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/v1/workspaces/${workspace.id}/invites`, {
        method: 'POST',
        body: { role: 'MEMBER', expiresInHours: 72, maxUses: 10 },
        schema: InviteResponseSchema,
      }),
    onSuccess: (res) => {
      setInvite(res);
      toast.success('Invite link generated (valid 72h, 10 uses)');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to create invite'),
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
      title={workspace.name}
      subtitle={`${workspace.isPersonal ? 'Personal workspace' : 'Team workspace'} · ${members.length} member${members.length === 1 ? '' : 's'}`}
    >
      <div className="space-y-5">
        {!workspace.isPersonal && canManage && (
          <div className="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium text-[#14532D]">
                <Link2 className="w-4 h-4" />
                Invite teammates
              </div>
              <button
                type="button"
                disabled={inviteMutation.isPending}
                onClick={() => inviteMutation.mutate()}
                className="rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold px-3 py-1.5 transition-colors disabled:opacity-60"
              >
                {inviteMutation.isPending ? 'Generating…' : 'New invite link'}
              </button>
            </div>
            {invite && (
              <div className="flex items-center gap-2 rounded-xl bg-white border border-[#DCFCE7] px-3 py-2">
                <span className="flex-1 text-xs font-mono text-[#14261C] truncate">
                  {invite.inviteUrl}
                </span>
                <button
                  type="button"
                  onClick={copyInvite}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FEF9C3] hover:bg-[#FEF08A] px-2.5 py-1 text-xs font-medium text-[#14261C]"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#7B8E80]">
            <Users className="w-3.5 h-3.5" />
            Members
          </div>
          <div className="divide-y divide-[#EDF2EC] rounded-2xl border border-[#E4EBE2]">
            {members.map((m) => (
              <div key={m.userId} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#14261C] truncate">
                    {m.displayName}
                    {m.userId === userId && (
                      <span className="ml-1.5 text-xs text-[#7B8E80]">(you)</span>
                    )}
                  </div>
                  <div className="text-xs text-[#7B8E80] truncate">{m.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#F3F7F2] px-2.5 py-0.5 text-[10px] font-semibold text-[#53685A]">
                    {m.role}
                  </span>
                  {!workspace.isPersonal &&
                    canManage &&
                    m.userId !== userId &&
                    m.role !== 'OWNER' && (
                      <button
                        type="button"
                        onClick={() => leaveOrRemoveMutation.mutate(m.userId)}
                        className="p-1.5 rounded-lg text-[#9CB0A1] hover:text-red-600 hover:bg-red-50 transition-colors"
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
          <div className="pt-3 border-t border-[#EDF2EC] flex items-center justify-between gap-2">
            {userId && (
              <button
                type="button"
                onClick={() => leaveOrRemoveMutation.mutate(userId)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4EBE2] hover:border-red-200 hover:bg-red-50 px-3 py-2 text-xs font-medium text-[#53685A] hover:text-red-700 transition-colors"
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-2 text-xs font-medium text-red-700 transition-colors"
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
