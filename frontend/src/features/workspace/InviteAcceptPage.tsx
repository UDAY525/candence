import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { CheckCircle2, Loader2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../api/client';
import { AcceptInviteResponseSchema } from '../../schemas/api';
import { useUiStore } from '../../stores/uiStore';
import { CadenceLogo } from '../../components/CadenceLogo';

export function InviteAcceptPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);

  const [state, setState] = useState<'idle' | 'joining' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setState('error');
      setMessage('This invite link is missing a token.');
    }
  }, [token]);

  const handleJoin = async () => {
    if (!token) return;
    setState('joining');
    try {
      const res = await apiRequest(`/api/v1/workspaces/invites/${encodeURIComponent(token)}/accept`, {
        method: 'POST',
        schema: AcceptInviteResponseSchema,
      });
      await queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setActiveWorkspaceId(res.workspaceId);
      setState('done');
      setMessage(
        res.alreadyMember
          ? `You are already a member of ${res.workspaceName}.`
          : `Joined ${res.workspaceName} as ${res.role.toLowerCase()}!`,
      );
      toast.success(`Switched to ${res.workspaceName}`);
      window.setTimeout(() => navigate('/', { replace: true }), 900);
    } catch (err) {
      setState('error');
      setMessage(err instanceof Error ? err.message : 'Invite link is invalid or expired.');
    }
  };

  return (
    <div className="min-h-screen cadence-sun-glow flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md cadence-card p-8 text-center space-y-5"
      >
        <div className="flex justify-center">
          <CadenceLogo size={38} />
        </div>

        <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] text-[var(--c-accent-text)] flex items-center justify-center">
          {state === 'done' ? (
            <CheckCircle2 className="w-7 h-7" />
          ) : state === 'joining' ? (
            <Loader2 className="w-7 h-7 animate-spin" />
          ) : (
            <Users className="w-7 h-7" />
          )}
        </div>

        <div>
          <h1 className="text-xl font-bold text-[var(--c-ink)]">Join team workspace</h1>
          <p className="mt-1.5 text-sm text-[var(--c-ink-muted)]">
            {message || 'Accept this invite to share async standups, see gentle focus presence, and resolve blockers together.'}
          </p>
        </div>

        {state !== 'done' && (
          <div className="flex flex-col gap-2.5 pt-2">
            {state !== 'error' && (
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                disabled={state === 'joining'}
                onClick={handleJoin}
                className="w-full rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white font-semibold text-sm py-3 transition-colors disabled:opacity-60"
              >
                {state === 'joining' ? 'Joining…' : 'Accept invite'}
              </motion.button>
            )}
            <button
              type="button"
              onClick={() => navigate('/', { replace: true })}
              className="w-full rounded-2xl border border-[var(--c-border)] hover:bg-[var(--c-surface-soft)] text-[var(--c-ink)] font-medium text-sm py-2.5 transition-colors"
            >
              Back to dashboard
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
