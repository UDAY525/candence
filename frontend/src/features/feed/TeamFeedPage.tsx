import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  ShieldAlert,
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
}

export function TeamFeedPage({ workspace, members }: TeamFeedPageProps) {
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
          <h1 className="text-2xl font-semibold tracking-tight text-[#14261C]">
            Async standup feed
          </h1>
          <p className="text-sm text-[#53685A] mt-0.5">
            {workspace.name} · {formatShortDate(date)}
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-[#DCE5DA] bg-white px-3 py-2 text-xs text-[#14261C] focus:outline-none focus:border-[#16A34A]"
          />
          {members.length > 1 && (
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              aria-label="Filter by member"
              className="rounded-xl border border-[#DCE5DA] bg-white px-3 py-2 text-xs text-[#53685A] focus:outline-none focus:border-[#16A34A]"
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
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
              onlyBlocked
                ? 'bg-[#FEF9C3] border-[#FDE047] text-[#14261C]'
                : 'bg-white border-[#DCE5DA] text-[#53685A] hover:bg-[#F3F7F2]'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            Open blockers
          </button>
        </div>
      </div>

      {/* Live Presence Bar */}
      <div className="cadence-card p-4 flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#53685A] mr-1">
          <Users className="w-4 h-4 text-[#15803D]" />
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
                  ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#14532D]'
                  : 'bg-[#FAFAF6] border-[#E4EBE2] text-[#53685A]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  running ? 'bg-[#16A34A] animate-pulse' : 'bg-[#FACC15]'
                }`}
              />
              <span className="font-medium text-[#14261C]">{m.displayName}</span>
              <span className="text-[11px] tabular-nums">
                {running ? `Focusing · ${minsLeft}m left` : 'Available'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Pending Members */}
      {feed && feed.pendingMembers.length > 0 && (
        <div className="rounded-2xl bg-[#FEFCE8] border border-[#FEF08A] px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#854D0E] mr-1">
            <Clock className="w-3.5 h-3.5" />
            Waiting on:
          </span>
          {feed.pendingMembers.map((p) => (
            <span
              key={p.userId}
              className="rounded-full bg-white border border-[#FDE047]/70 px-2.5 py-0.5 text-xs text-[#14261C]"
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
            <div key={k} className="cadence-card h-44 bg-[#F3F7F2]" />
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
                  <div className="w-10 h-10 rounded-full bg-[#DCFCE7] border border-[#86EFAC] text-[#14532D] font-semibold text-sm flex items-center justify-center">
                    {getInitials(entry.authorDisplayName)}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#14261C]">
                      {entry.authorDisplayName}
                    </div>
                    <div className="text-xs text-[#7B8E80]">
                      Posted {formatTimeClock(entry.standup.submittedAt)}
                      {entry.standup.moodScore ? ` · Energy ${entry.standup.moodScore}/5` : ''}
                    </div>
                  </div>
                </div>
                {entry.hasOpenBlockers && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-3 py-1 text-xs font-medium text-red-700">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Has blocker
                  </span>
                )}
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7B8E80] mb-1.5">
                    Completed
                  </h3>
                  <p className="text-sm text-[#14261C] whitespace-pre-wrap leading-relaxed">
                    {entry.standup.yesterdaySummary || '—'}
                  </p>
                </div>

                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7B8E80] mb-1.5">
                    Plan for today
                  </h3>
                  {entry.standup.todayPlan.length > 0 ? (
                    <ul className="space-y-1.5">
                      {entry.standup.todayPlan.map((task) => (
                        <li key={task.id} className="flex items-center gap-2 text-sm">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${
                              task.completed ? 'text-[#16A34A]' : 'text-[#C5D3C2]'
                            }`}
                          />
                          <span className={task.completed ? 'line-through text-[#7B8E80]' : 'text-[#14261C]'}>
                            {task.title}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-[#7B8E80]">No tasks listed.</p>
                  )}
                </div>
              </div>

              {/* Blockers lifecycle */}
              {entry.standup.blockers.length > 0 && (
                <div className="pt-3 border-t border-[#EDF2EC] space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7B8E80]">
                    Blockers
                  </h3>
                  {entry.standup.blockers.map((b) => (
                    <div
                      key={b.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
                        b.status === 'RESOLVED'
                          ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                          : b.status === 'ACKNOWLEDGED'
                            ? 'bg-[#FEFCE8] border-[#FDE047]'
                            : 'bg-red-50/70 border-red-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            b.status === 'RESOLVED'
                              ? 'text-[#16A34A]'
                              : b.status === 'ACKNOWLEDGED'
                                ? 'text-[#CA8A04]'
                                : 'text-red-600'
                          }`}
                        />
                        <div>
                          <div className="font-semibold text-[#14261C]">{b.title}</div>
                          <div className="text-[#53685A] mt-0.5">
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
                              className="rounded-xl bg-[#FEF9C3] hover:bg-[#FEF08A] border border-[#FDE047] px-3 py-1.5 font-medium text-[#14261C] transition-colors"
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
                            className="rounded-xl bg-[#15803D] hover:bg-[#166534] px-3 py-1.5 font-medium text-white transition-colors"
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
          className="cadence-card p-10 text-center flex flex-col items-center gap-4"
        >
          <img
            src="/images/cadence-standup-empty.jpg"
            alt="Calm async standup cards illustration"
            className="w-64 max-w-full rounded-2xl"
          />
          <div>
            <h2 className="text-lg font-semibold text-[#14261C]">Quiet feed so far</h2>
            <p className="mt-1 text-sm text-[#53685A] max-w-sm">
              {onlyBlocked
                ? 'No open blockers for this day — smooth sailing!'
                : 'No standups have been submitted for this date yet. Post yours from the Hub.'}
            </p>
          </div>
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
            <label htmlFor="res-note" className="block text-xs font-medium text-[#53685A] mb-1.5">
              Resolution note (optional)
            </label>
            <textarea
              id="res-note"
              rows={3}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="e.g., Provisioned staging credentials and verified connection"
              className="w-full rounded-2xl border border-[#DCE5DA] bg-[#FAFAF6] px-4 py-2.5 text-sm text-[#14261C] focus:outline-none focus:border-[#16A34A] focus:ring-4 focus:ring-[#DCFCE7]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResolvingBlocker(null)}
              className="rounded-xl border border-[#DCE5DA] px-4 py-2 text-xs font-medium text-[#53685A] hover:bg-[#F3F7F2]"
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
              className="rounded-xl bg-[#15803D] hover:bg-[#166534] px-4 py-2 text-xs font-semibold text-white transition-colors"
            >
              Mark resolved
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
