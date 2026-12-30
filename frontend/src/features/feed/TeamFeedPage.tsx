import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  ShieldAlert,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../api/client';
import {
  BlockerSchema,
  StandupFeedSchema,
  type Blocker,
  type WorkspaceMember,
  type WorkspaceSummary,
} from '../../schemas/api';
import { formatShortDate, formatTimeClock, getInitials, todayLocalIso } from '../../lib/format';
import { Modal } from '../../components/Modal';

interface TeamFeedPageProps {
  workspace: WorkspaceSummary;
  members: WorkspaceMember[];
  onOpenInvite: () => void;
}

export function TeamFeedPage({ workspace, members, onOpenInvite }: TeamFeedPageProps) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => todayLocalIso());
  const [memberFilter, setMemberFilter] = useState('');
  const [onlyBlocked, setOnlyBlocked] = useState(false);
  const [resolvingBlocker, setResolvingBlocker] = useState<Blocker | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');

  const feedQuery = useQuery({
    queryKey: ['standupFeed', workspace.id, date, memberFilter, onlyBlocked],
    queryFn: () => {
      const params = new URLSearchParams({ date, onlyBlocked: String(onlyBlocked) });
      if (memberFilter) params.set('userId', memberFilter);
      return apiRequest(`/api/v1/workspaces/${workspace.id}/standups/feed?${params.toString()}`, {
        schema: StandupFeedSchema,
      });
    },
    staleTime: 15_000,
  });

  const updateBlockerMutation = useMutation({
    mutationFn: (payload: { blockerId: string; status: 'ACKNOWLEDGED' | 'RESOLVED'; note?: string }) =>
      apiRequest(`/api/v1/workspaces/${workspace.id}/blockers/${payload.blockerId}`, {
        method: 'PATCH',
        schema: BlockerSchema,
        body: {
          status: payload.status,
          resolutionNote: payload.note ?? null,
        },
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['standupFeed', workspace.id] });
      queryClient.invalidateQueries({ queryKey: ['todayStandup', workspace.id] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setResolvingBlocker(null);
      setResolutionNote('');
      toast.success(
        updated.status === 'RESOLVED' ? 'Blocker resolved' : 'Blocker acknowledged',
      );
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to update blocker'),
  });

  const feed = feedQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--c-ink)]">
            Async standup feed
          </h1>
          <p className="text-sm text-[var(--c-ink-muted)] mt-0.5">
            {workspace.name} · {formatShortDate(date)}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="col-span-2 sm:col-span-1 min-h-[42px] rounded-xl cadence-input px-3 py-2 text-xs w-full sm:w-auto"
          />
          {members.length > 1 && (
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              aria-label="Filter by member"
              className="col-span-2 sm:col-span-1 min-h-[42px] rounded-xl cadence-select px-3 py-2 text-xs w-full sm:w-auto"
            >
              <option value="">All members</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setOnlyBlocked((v) => !v)}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-xl border px-3 py-2 text-xs font-medium transition-all whitespace-nowrap ${
              onlyBlocked
                ? 'bg-[var(--c-sun-soft)] border-[var(--c-sun-border)] text-[var(--c-sun-text)]'
                : 'bg-[var(--c-surface)] border-[var(--c-border)] text-[var(--c-ink-muted)] hover:bg-[var(--c-surface-soft)]'
            }`}
          >
            <Filter className="w-3.5 h-3.5 shrink-0" />
            Open blockers
          </button>
          <button
            type="button"
            onClick={onOpenInvite}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            Invite
          </button>
        </div>
      </div>

      {/* Live Presence Bar */}
      <div className="cadence-card p-4 flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--c-ink-muted)] mr-1">
          <Users className="w-4 h-4 text-[#22C55E]" />
          Presence:
        </span>
        {members.map((m) => {
          const running = m.focusPresence?.status === 'RUNNING';
          const minsLeft = m.focusPresence
            ? Math.max(1, Math.ceil(m.focusPresence.remainingSeconds / 60))
            : 0;
          return (
            <div
              key={m.userId}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${
                running
                  ? 'bg-[var(--c-accent-soft)] border-[var(--c-accent-border)] text-[var(--c-accent-text)]'
                  : 'bg-[var(--c-surface-soft)] border-[var(--c-border)] text-[var(--c-ink-muted)]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  running ? 'bg-[#22C55E] animate-pulse' : 'bg-[#FACC15]'
                }`}
              />
              <span className="font-medium text-[var(--c-ink)]">{m.displayName}</span>
              <span className="text-[11px] tabular-nums">
                {running ? `Focusing · ${minsLeft}m left` : 'Available'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Pending Members */}
      {feed && feed.pendingMembers.length > 0 && (
        <div className="rounded-2xl bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--c-sun-text)] mr-1">
            <Clock className="w-3.5 h-3.5" />
            Waiting on:
          </span>
          {feed.pendingMembers.map((p) => (
            <span
              key={p.userId}
              className="rounded-full bg-[var(--c-surface)] border border-[var(--c-sun-border)] px-2.5 py-0.5 text-xs text-[var(--c-ink)]"
            >
              {p.displayName}
            </span>
          ))}
        </div>
      )}

      {/* Feed Cards */}
      {feedQuery.isLoading ? (
        <div className="grid gap-4 animate-pulse">
          {[1, 2].map((k) => (
            <div key={k} className="cadence-card h-44 bg-[var(--c-surface-soft)]" />
          ))}
        </div>
      ) : feed && feed.entries.length > 0 ? (
        <div className="grid gap-4">
          {feed.entries.map((entry, idx) => (
            <motion.article
              key={entry.standup.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.04 }}
              className="cadence-card p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] text-[var(--c-accent-text)] font-bold text-sm flex items-center justify-center">
                    {getInitials(entry.authorDisplayName)}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[var(--c-ink)]">
                      {entry.authorDisplayName}
                    </div>
                    <div className="text-xs text-[var(--c-ink-soft)]">
                      Posted {formatTimeClock(entry.standup.submittedAt)}
                      {entry.standup.moodScore ? ` · Energy ${entry.standup.moodScore}/5` : ''}
                    </div>
                  </div>
                </div>
                {entry.hasOpenBlockers && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--c-danger-soft)] border border-[var(--c-danger-border)] px-3 py-1 text-xs font-medium text-[var(--c-danger-text)]">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Has blocker
                  </span>
                )}
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--c-ink-soft)] mb-1.5">
                    Completed
                  </h3>
                  <p className="text-sm text-[var(--c-ink)] whitespace-pre-wrap leading-relaxed">
                    {entry.standup.yesterdaySummary || '—'}
                  </p>
                </div>

                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--c-ink-soft)] mb-1.5">
                    Plan for today
                  </h3>
                  {entry.standup.todayPlan.length > 0 ? (
                    <ul className="space-y-1.5">
                      {entry.standup.todayPlan.map((task) => (
                        <li key={task.id} className="flex items-center gap-2 text-sm">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${
                              task.completed ? 'text-[#22C55E]' : 'text-[var(--c-border-strong)]'
                            }`}
                          />
                          <span className={task.completed ? 'line-through text-[var(--c-ink-soft)]' : 'text-[var(--c-ink)]'}>
                            {task.title}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-[var(--c-ink-soft)]">No tasks listed.</p>
                  )}
                </div>
              </div>

              {/* Blockers lifecycle */}
              {entry.standup.blockers.length > 0 && (
                <div className="pt-3 border-t border-[var(--c-border)] space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--c-ink-soft)]">
                    Blockers
                  </h3>
                  {entry.standup.blockers.map((b) => (
                    <div
                      key={b.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
                        b.status === 'RESOLVED'
                          ? 'bg-[var(--c-accent-soft)] border-[var(--c-accent-border)]'
                          : b.status === 'ACKNOWLEDGED'
                            ? 'bg-[var(--c-sun-soft)] border-[var(--c-sun-border)]'
                            : 'bg-[var(--c-danger-soft)] border-[var(--c-danger-border)]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            b.status === 'RESOLVED'
                              ? 'text-[#22C55E]'
                              : b.status === 'ACKNOWLEDGED'
                                ? 'text-[#FACC15]'
                                : 'text-[#F87171]'
                          }`}
                        />
                        <div>
                          <div className="font-semibold text-[var(--c-ink)]">{b.title}</div>
                          <div className="text-[var(--c-ink-muted)] mt-0.5">
                            {b.severity} · {b.status}
                            {b.resolutionNote ? ` — "${b.resolutionNote}"` : ''}
                          </div>
                        </div>
                      </div>

                      {b.status !== 'RESOLVED' && (
                        <div className="flex items-center gap-2 shrink-0">
                          {b.status === 'OPEN' && (
                            <button
                              type="button"
                              disabled={updateBlockerMutation.isPending}
                              onClick={() =>
                                updateBlockerMutation.mutate({
                                  blockerId: b.id,
                                  status: 'ACKNOWLEDGED',
                                })
                              }
                              className="rounded-xl bg-[#FACC15] hover:bg-[#EAB308] px-3 py-1.5 font-semibold text-[#112218] transition-colors"
                            >
                              Acknowledge
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setResolvingBlocker(b);
                              setResolutionNote(b.resolutionNote ?? '');
                            }}
                            className="rounded-xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] px-3 py-1.5 font-semibold text-white transition-colors"
                          >
                            Resolve
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.article>
          ))}
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="cadence-card p-10 text-center flex flex-col items-center gap-5"
        >
          <div className="cadence-art-frame rounded-2xl p-2">
            <img
              src="/images/cadence-standup-empty.jpg"
              alt="Calm async standup cards illustration"
              loading="eager"
              className="w-64 max-w-full rounded-xl block"
            />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-[var(--c-ink)]">Quiet feed so far</h2>
            <p className="text-sm text-[var(--c-ink-muted)] max-w-sm">
              {onlyBlocked
                ? 'No open blockers for this day — smooth sailing!'
                : 'Post your update from the Hub or invite teammates to align asynchronously.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenInvite}
            className="inline-flex items-center gap-2 min-h-[44px] rounded-xl bg-[var(--c-sun-soft)] hover:brightness-95 border border-[var(--c-sun-border)] px-5 py-2.5 text-xs font-semibold text-[var(--c-sun-text)] transition-all whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            Invite teammates
          </button>
        </motion.div>
      )}

      <Modal
        open={!!resolvingBlocker}
        onClose={() => setResolvingBlocker(null)}
        title="Resolve blocker"
        subtitle={resolvingBlocker?.title ?? ''}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="res-note" className="block text-xs font-medium text-[var(--c-ink-muted)] mb-1.5">
              Resolution note (optional)
            </label>
            <textarea
              id="res-note"
              rows={3}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="e.g., Provisioned staging credentials and verified connection"
              className="w-full rounded-2xl cadence-input px-4 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResolvingBlocker(null)}
              className="rounded-xl border border-[var(--c-border)] px-4 py-2 text-xs font-medium text-[var(--c-ink-muted)] hover:bg-[var(--c-surface-soft)]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={updateBlockerMutation.isPending || !resolvingBlocker}
              onClick={() => {
                if (!resolvingBlocker) return;
                updateBlockerMutation.mutate({
                  blockerId: resolvingBlocker.id,
                  status: 'RESOLVED',
                  note: resolutionNote.trim() || 'Resolved',
                });
              }}
              className="rounded-xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] px-4 py-2 text-xs font-semibold text-white transition-colors"
            >
              Mark resolved
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
