import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownToLine,
  Check,
  CheckCircle2,
  Moon,
  Play,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../api/client';
import {
  AutoFillSchema,
  BlockerSchema,
  StandupSchema,
  type Blocker,
  type BlockerSeverity,
  type PlanItem,
  type TodayStandup,
  type WorkspaceMember,
} from '../../schemas/api';
import { useUiStore } from '../../stores/uiStore';
import { formatShortDate, subtractOneDay } from '../../lib/format';
import { playStandupSuccessChime } from '../../lib/sound';

interface StandupCardProps {
  workspaceId: string;
  todayData: TodayStandup;
  members: WorkspaceMember[];
  isTeamWorkspace: boolean;
  onPlanChange?: (items: PlanItem[]) => void;
}

interface DraftBlockerInput {
  id?: string;
  title: string;
  description: string;
  severity: BlockerSeverity;
  assignedTo: string;
}

const MOODS: ReadonlyArray<{ score: number; label: string; tone: string }> = [
  { score: 1, label: 'Drained', tone: 'hover:bg-stone-100' },
  { score: 2, label: 'Low', tone: 'hover:bg-[#FEFCE8]' },
  { score: 3, label: 'Steady', tone: 'hover:bg-[#FEF9C3]' },
  { score: 4, label: 'Good', tone: 'hover:bg-[#ECFDF5]' },
  { score: 5, label: 'Energized', tone: 'hover:bg-[#DCFCE7]' },
];

const SEVERITY_BADGE: Record<BlockerSeverity, string> = {
  LOW: 'bg-[#F3F7F2] text-[#53685A] border-[#E4EBE2]',
  MEDIUM: 'bg-[#FEF9C3] text-[#854D0E] border-[#FDE047]',
  HIGH: 'bg-red-50 text-red-700 border-red-200',
};

function createItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `plan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function StandupCard({
  workspaceId,
  todayData,
  members,
  isTeamWorkspace,
  onPlanChange,
}: StandupCardProps) {
  const queryClient = useQueryClient();
  const setPendingTimerDraft = useUiStore((s) => s.setPendingTimerDraft);
  const soundEnabled = useUiStore((s) => s.soundEnabled);
  const soundVolume = useUiStore((s) => s.soundVolume);

  const [targetYesterday, setTargetYesterday] = useState(false);
  const targetDate = targetYesterday ? subtractOneDay(todayData.localDate) : todayData.localDate;

  const [yesterdaySummary, setYesterdaySummary] = useState('');
  const [todayPlan, setTodayPlan] = useState<PlanItem[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPoms, setNewTaskPoms] = useState(2);
  const [moodScore, setMoodScore] = useState<number | null>(null);
  const [draftBlockers, setDraftBlockers] = useState<DraftBlockerInput[]>([]);
  const [newBlockerTitle, setNewBlockerTitle] = useState('');
  const [newBlockerSeverity, setNewBlockerSeverity] = useState<BlockerSeverity>('MEDIUM');
  const [newBlockerAssignee, setNewBlockerAssignee] = useState('');

  // Sync local form state when switching workspace or loading today's standup
  useEffect(() => {
    const s = todayData.standup;
    setYesterdaySummary(s?.yesterdaySummary ?? '');
    setTodayPlan(s?.todayPlan ?? []);
    setMoodScore(s?.moodScore ?? null);
    setDraftBlockers(
      (s?.blockers ?? [])
        .filter((b) => b.status !== 'RESOLVED')
        .map((b) => ({
          id: b.id,
          title: b.title,
          description: b.description,
          severity: b.severity,
          assignedTo: b.assignedTo ?? '',
        })),
    );
  }, [workspaceId, todayData.localDate, todayData.standup?.id, todayData.standup?.updatedAt]);

  useEffect(() => {
    onPlanChange?.(todayPlan);
  }, [todayPlan, onPlanChange]);

  const autoFillMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/v1/workspaces/${workspaceId}/standups/${targetDate}/auto-fill`, {
        method: 'POST',
        schema: AutoFillSchema,
      }),
    onSuccess: (res) => {
      setYesterdaySummary(res.suggestedYesterdaySummary);
      if (res.completedFocusSessionsCount > 0) {
        toast.success(
          `Pulled ${res.completedFocusSessionsCount} focus session${res.completedFocusSessionsCount === 1 ? '' : 's'} (${res.totalFocusMinutes}m)`,
        );
      } else {
        toast.info('No completed focus sessions found yet for this day.');
      }
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Auto-fill failed'),
  });

  const saveMutation = useMutation({
    mutationFn: (status: 'DRAFT' | 'SUBMITTED') =>
      apiRequest(`/api/v1/workspaces/${workspaceId}/standups/${targetDate}`, {
        method: 'PUT',
        schema: StandupSchema,
        body: {
          status,
          yesterdaySummary,
          todayPlan,
          moodScore,
          blockers: draftBlockers.map((b) => ({
            ...(b.id ? { id: b.id } : {}),
            title: b.title,
            description: b.description,
            severity: b.severity,
            assignedTo: b.assignedTo || null,
          })),
        },
      }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['todayStandup', workspaceId] });
      queryClient.invalidateQueries({ queryKey: ['standupFeed', workspaceId] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      if (saved.status === 'SUBMITTED') {
        if (soundEnabled) playStandupSuccessChime(soundVolume);
        toast.success('Standup posted — streak updated!');
      } else {
        toast.success('Draft saved');
      }
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Could not save standup'),
  });

  const resolveBlockerMutation = useMutation({
    mutationFn: (blockerId: string) =>
      apiRequest(`/api/v1/workspaces/${workspaceId}/blockers/${blockerId}`, {
        method: 'PATCH',
        schema: BlockerSchema,
        body: { status: 'RESOLVED', resolutionNote: 'Resolved from daily hub' },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['todayStandup', workspaceId] });
      queryClient.invalidateQueries({ queryKey: ['standupFeed', workspaceId] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success('Blocker marked resolved');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to resolve blocker'),
  });

  const addTask = () => {
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    setTodayPlan((prev) => [
      ...prev,
      { id: createItemId(), title: trimmed, estimatedPomodoros: newTaskPoms, completed: false },
    ]);
    setNewTaskTitle('');
    setNewTaskPoms(2);
  };

  const handleCarryOver = () => {
    if (todayData.carryoverTasks.length === 0) return;
    setTodayPlan((prev) => {
      const existingTitles = new Set(prev.map((p) => p.title.toLowerCase()));
      const additions = todayData.carryoverTasks
        .filter((t) => !existingTitles.has(t.title.toLowerCase()))
        .map((t) => ({ ...t, id: createItemId(), completed: false }));
      if (additions.length === 0) {
        toast.info('All carryover tasks are already on your list.');
        return prev;
      }
      toast.success(`Carried over ${additions.length} task${additions.length === 1 ? '' : 's'}`);
      return [...prev, ...additions];
    });
  };

  const addBlocker = () => {
    const trimmed = newBlockerTitle.trim();
    if (!trimmed) return;
    setDraftBlockers((prev) => [
      ...prev,
      {
        title: trimmed,
        description: '',
        severity: newBlockerSeverity,
        assignedTo: newBlockerAssignee,
      },
    ]);
    setNewBlockerTitle('');
    setNewBlockerAssignee('');
  };

  const focusOnTask = (item: PlanItem) => {
    setPendingTimerDraft({
      label: item.title,
      planItemId: item.id,
      standupId: todayData.standup?.id ?? null,
      durationSec: Math.max(1, Math.min(4, item.estimatedPomodoros || 1)) * 25 * 60,
    });
    toast.info(`Loaded "${item.title}" into Focus Timer`);
  };

  const isSubmitted = todayData.standup?.status === 'SUBMITTED' && !targetYesterday;
  const unresolvedCarryover: Blocker[] = todayData.unresolvedBlockers.filter(
    (b) => b.standupId !== todayData.standup?.id,
  );

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="cadence-card p-6 sm:p-7 flex flex-col gap-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold text-[#14261C] tracking-tight">
              {targetYesterday ? "Yesterday's standup" : "Today's standup"}
            </h2>
            {isSubmitted ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] border border-[#86EFAC] px-2.5 py-0.5 text-[11px] font-medium text-[#14532D]">
                <CheckCircle2 className="w-3 h-3" />
                Submitted
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF9C3] border border-[#FDE047] px-2.5 py-0.5 text-[11px] font-medium text-[#854D0E]">
                Draft
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#7B8E80]">{formatShortDate(targetDate)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={autoFillMutation.isPending}
            onClick={() => autoFillMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FEF9C3] hover:bg-[#FEF08A] border border-[#FDE047]/80 px-3 py-1.5 text-xs font-medium text-[#14261C] transition-colors disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#CA8A04]" />
            {autoFillMutation.isPending ? 'Filling…' : 'Auto-fill'}
          </button>
          {todayData.carryoverTasks.length > 0 && (
            <button
              type="button"
              onClick={handleCarryOver}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0] px-3 py-1.5 text-xs font-medium text-[#15803D] transition-colors"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              Carry over ({todayData.carryoverTasks.length})
            </button>
          )}
        </div>
      </div>

      {/* Edge case #8: 00:00-02:59 AM grace window toggle */}
      {todayData.graceWindowActive && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FEFCE8] border border-[#FDE047]/70 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-[#14261C]">
            <Moon className="w-3.5 h-3.5 text-[#CA8A04]" />
            <span>Late-night grace window active until 3:00 AM</span>
          </div>
          <button
            type="button"
            onClick={() => setTargetYesterday((v) => !v)}
            className="font-semibold text-[#15803D] hover:underline whitespace-nowrap"
          >
            {targetYesterday ? 'Switch to today' : 'Post for yesterday'}
          </button>
        </div>
      )}

      {/* Edge case #16: Resurfaced unresolved blockers from prior days */}
      <AnimatePresence initial={false}>
        {unresolvedCarryover.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl bg-red-50/70 border border-red-200/80 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700">
                <AlertTriangle className="w-3.5 h-3.5" />
                Unresolved blockers from earlier days
              </div>
              {unresolvedCarryover.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/90 border border-red-100 px-3 py-2 text-xs"
                >
                  <span className="text-[#14261C] font-medium truncate">{b.title}</span>
                  <button
                    type="button"
                    disabled={resolveBlockerMutation.isPending}
                    onClick={() => resolveBlockerMutation.mutate(b.id)}
                    className="shrink-0 rounded-lg bg-[#DCFCE7] hover:bg-[#BBF7D0] text-[#14532D] font-medium px-2.5 py-1 transition-colors"
                  >
                    Resolve
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Section 1: Yesterday / Completed */}
      <div className="space-y-1.5">
        <label htmlFor="standup-yesterday" className="text-xs font-semibold uppercase tracking-wider text-[#7B8E80]">
          1. Yesterday / Completed
        </label>
        <textarea
          id="standup-yesterday"
          rows={3}
          value={yesterdaySummary}
          onChange={(e) => setYesterdaySummary(e.target.value)}
          placeholder="Click Auto-fill to pull your completed focus sessions, or jot down highlights…"
          className="w-full rounded-2xl border border-[#DCE5DA] bg-[#FAFAF6] px-4 py-3 text-sm text-[#14261C] placeholder:text-[#8A9D90] focus:outline-none focus:border-[#16A34A] focus:ring-4 focus:ring-[#DCFCE7] transition-all resize-y"
        />
      </div>

      {/* Section 2: Today's Plan checklist */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#7B8E80]">
            2. Today&apos;s Plan
          </span>
          <span className="text-[11px] text-[#7B8E80] tabular-nums">
            {todayPlan.filter((i) => i.completed).length}/{todayPlan.length} done
          </span>
        </div>

        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {todayPlan.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.2 }}
                className={`group flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition-colors ${
                  item.completed
                    ? 'bg-[#F0FDF4]/70 border-[#DCFCE7]'
                    : 'bg-white border-[#E4EBE2] hover:border-[#CDD9CB]'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setTodayPlan((prev) =>
                      prev.map((p) => (p.id === item.id ? { ...p, completed: !p.completed } : p)),
                    )
                  }
                  aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                    item.completed
                      ? 'bg-[#16A34A] border-[#16A34A] text-white'
                      : 'border-[#C5D3C2] hover:border-[#16A34A]'
                  }`}
                >
                  {item.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                </button>

                <span
                  className={`flex-1 text-sm leading-snug ${
                    item.completed ? 'line-through text-[#7B8E80]' : 'text-[#14261C]'
                  }`}
                >
                  {item.title}
                </span>

                {item.estimatedPomodoros > 0 && (
                  <span className="hidden sm:inline-flex items-center rounded-full bg-[#FEF9C3] px-2 py-0.5 text-[10px] font-semibold text-[#854D0E] tabular-nums">
                    {item.estimatedPomodoros}p
                  </span>
                )}

                {!item.completed && (
                  <button
                    type="button"
                    onClick={() => focusOnTask(item)}
                    title="Focus on this task"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#DCFCE7] hover:bg-[#15803D] text-[#15803D] hover:text-white px-2.5 py-1 text-[11px] font-medium transition-colors"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Focus
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setTodayPlan((prev) => prev.filter((p) => p.id !== item.id))}
                  aria-label="Remove task"
                  className="p-1 rounded-lg text-[#9CB0A1] hover:text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addTask();
              }
            }}
            placeholder="Add a planned task and press Enter…"
            className="flex-1 rounded-xl border border-[#DCE5DA] bg-[#FAFAF6] px-3.5 py-2 text-sm text-[#14261C] placeholder:text-[#8A9D90] focus:outline-none focus:border-[#16A34A] transition-colors"
          />
          <select
            value={newTaskPoms}
            onChange={(e) => setNewTaskPoms(Number(e.target.value))}
            aria-label="Estimated pomodoros"
            className="rounded-xl border border-[#DCE5DA] bg-white px-2 py-2 text-xs text-[#53685A] focus:outline-none focus:border-[#16A34A]"
          >
            {[1, 2, 3, 4, 6].map((n) => (
              <option key={n} value={n}>
                {n} pom
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={addTask}
            className="p-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white transition-colors"
            aria-label="Add task"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Section 3: Blockers */}
      <div className="space-y-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#7B8E80]">
          3. Blockers (optional)
        </span>
        {draftBlockers.length > 0 && (
          <div className="space-y-1.5">
            {draftBlockers.map((b, idx) => (
              <div
                key={b.id ?? `new-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#E4EBE2] bg-[#FAFAF6] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${SEVERITY_BADGE[b.severity]}`}>
                    {b.severity}
                  </span>
                  <span className="truncate font-medium text-[#14261C]">{b.title}</span>
                </div>
                {!b.id && (
                  <button
                    type="button"
                    onClick={() => setDraftBlockers((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove blocker"
                    className="p-1 rounded-lg text-[#9CB0A1] hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input
            type="text"
            value={newBlockerTitle}
            onChange={(e) => setNewBlockerTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addBlocker();
              }
            }}
            placeholder="Flag a blocker (e.g., Waiting on staging DB)…"
            className="flex-1 min-w-[180px] rounded-xl border border-[#DCE5DA] bg-[#FAFAF6] px-3.5 py-2 text-xs text-[#14261C] placeholder:text-[#8A9D90] focus:outline-none focus:border-[#16A34A]"
          />
          <select
            value={newBlockerSeverity}
            onChange={(e) => setNewBlockerSeverity(e.target.value as BlockerSeverity)}
            aria-label="Blocker severity"
            className="rounded-xl border border-[#DCE5DA] bg-white px-2.5 py-2 text-xs text-[#53685A]"
          >
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>
          {isTeamWorkspace && members.length > 1 && (
            <select
              value={newBlockerAssignee}
              onChange={(e) => setNewBlockerAssignee(e.target.value)}
              aria-label="Assign teammate"
              className="rounded-xl border border-[#DCE5DA] bg-white px-2.5 py-2 text-xs text-[#53685A]"
            >
              <option value="">Assign…</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={addBlocker}
            className="px-3 py-2 rounded-xl border border-[#E4EBE2] bg-white hover:bg-[#FEFCE8] text-xs font-medium text-[#14261C] transition-colors"
          >
            Add
          </button>
        </div>
      </div>

      {/* Footer: Mood selector + Save/Submit */}
      <div className="pt-3 border-t border-[#EDF2EC] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-[#7B8E80] mr-1">Energy:</span>
          {MOODS.map((m) => {
            const active = moodScore === m.score;
            return (
              <button
                key={m.score}
                type="button"
                title={m.label}
                onClick={() => setMoodScore(active ? null : m.score)}
                className={`w-7 h-7 rounded-lg text-xs font-semibold transition-all border ${
                  active
                    ? 'bg-[#FACC15] border-[#EAB308] text-[#14261C] scale-105 shadow-xs'
                    : `bg-[#FAFAF6] border-[#E4EBE2] text-[#53685A] ${m.tone}`
                }`}
              >
                {m.score}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate('DRAFT')}
            className="rounded-xl border border-[#DCE5DA] bg-white hover:bg-[#F3F7F2] px-4 py-2 text-xs font-semibold text-[#14261C] transition-colors disabled:opacity-60"
          >
            Save draft
          </button>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate('SUBMITTED')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] px-4 py-2 text-xs font-semibold text-white shadow-md shadow-[#15803D]/18 transition-colors disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            {saveMutation.isPending
              ? 'Posting…'
              : isSubmitted
                ? 'Update standup'
                : 'Submit standup'}
          </motion.button>
        </div>
      </div>
    </motion.section>
  );
}
