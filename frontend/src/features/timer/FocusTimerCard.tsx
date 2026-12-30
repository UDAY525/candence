import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuthoritativeTimer } from '../../hooks/useAuthoritativeTimer';
import { useUiStore } from '../../stores/uiStore';
import type { PlanItem, TimerMode } from '../../schemas/api';
import { formatCountdown } from '../../lib/format';
import { playFocusCompleteChime } from '../../lib/sound';

interface FocusTimerCardProps {
  workspaceId: string;
  standupId: string | null;
  todayPlan: PlanItem[];
  defaultFocusSec: number;
  defaultBreakSec: number;
}

const PRESETS: ReadonlyArray<{ label: string; shortLabel: string; mode: TimerMode; seconds: number }> = [
  { label: 'Focus', shortLabel: '25m', mode: 'FOCUS', seconds: 25 * 60 },
  { label: 'Deep', shortLabel: '50m', mode: 'FOCUS', seconds: 50 * 60 },
  { label: 'Break', shortLabel: '5m', mode: 'SHORT_BREAK', seconds: 5 * 60 },
  { label: 'Rest', shortLabel: '15m', mode: 'LONG_BREAK', seconds: 15 * 60 },
];

export function FocusTimerCard({
  workspaceId,
  standupId,
  todayPlan,
  defaultFocusSec,
  defaultBreakSec,
}: FocusTimerCardProps) {
  const timer = useAuthoritativeTimer();
  const theme = useUiStore((s) => s.theme);
  const pendingTimerDraft = useUiStore((s) => s.pendingTimerDraft);
  const setPendingTimerDraft = useUiStore((s) => s.setPendingTimerDraft);
  const soundEnabled = useUiStore((s) => s.soundEnabled);
  const soundVolume = useUiStore((s) => s.soundVolume);
  const setSoundEnabled = useUiStore((s) => s.setSoundEnabled);

  const [selectedMode, setSelectedMode] = useState<TimerMode>('FOCUS');
  const [selectedDurationSec, setSelectedDurationSec] = useState<number>(defaultFocusSec || 1500);
  const [customMinutes, setCustomMinutes] = useState<string>('35');
  const [showCustom, setShowCustom] = useState(false);
  const [label, setLabel] = useState('');
  const [selectedPlanItemId, setSelectedPlanItemId] = useState<string>('');

  useEffect(() => {
    if (!pendingTimerDraft) return;
    setSelectedMode('FOCUS');
    setLabel(pendingTimerDraft.label);
    setSelectedPlanItemId(pendingTimerDraft.planItemId ?? '');
    if (pendingTimerDraft.durationSec >= 60) {
      setSelectedDurationSec(pendingTimerDraft.durationSec);
    }
    setPendingTimerDraft(null);
  }, [pendingTimerDraft, setPendingTimerDraft]);

  const activeSession = timer.session;
  const isRunning = activeSession?.status === 'RUNNING';
  const isPaused = activeSession?.status === 'PAUSED';
  const isBreak = (activeSession?.mode ?? selectedMode) !== 'FOCUS';
  const isDark = theme === 'dark';

  const displaySeconds = activeSession ? Math.ceil(timer.remainingSeconds) : selectedDurationSec;
  const ringProgress = activeSession ? timer.progress : 0;

  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ringProgress);

  const ringColor = isBreak ? '#FACC15' : '#22C55E';
  const ringTrack = isBreak
    ? isDark
      ? 'rgba(250, 204, 21, 0.16)'
      : '#FEF9C3'
    : isDark
      ? 'rgba(34, 197, 94, 0.15)'
      : '#DCFCE7';

  const statusBadge = useMemo(() => {
    if (isRunning) return isBreak ? 'On break' : 'In focus';
    if (isPaused) return 'Paused';
    return isBreak ? 'Break ready' : 'Ready to focus';
  }, [isRunning, isPaused, isBreak]);

  const handleStart = () => {
    const linked = todayPlan.find((t) => t.id === selectedPlanItemId);
    const payload: {
      workspaceId: string;
      standupId?: string | null;
      planItemId?: string | null;
      label?: string;
      mode: TimerMode;
      plannedDurationSec: number;
    } = {
      workspaceId,
      mode: selectedMode,
      plannedDurationSec: selectedDurationSec,
      label: label.trim() || linked?.title || (selectedMode === 'FOCUS' ? 'Focus Session' : 'Mindful Break'),
    };
    if (linked && standupId) {
      payload.standupId = standupId;
      payload.planItemId = linked.id;
    }
    timer.start(payload);
  };

  const applyCustomMinutes = () => {
    const mins = Number.parseInt(customMinutes, 10);
    if (Number.isNaN(mins) || mins < 5 || mins > 120) return;
    setSelectedMode('FOCUS');
    setSelectedDurationSec(mins * 60);
    setShowCustom(false);
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="cadence-card min-w-0 p-5 sm:p-8 flex flex-col justify-between relative overflow-hidden"
    >
      {/* Subtle ambient glow when active */}
      <AnimatePresence>
        {isRunning && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl"
            style={{
              background: isBreak
                ? 'radial-gradient(circle, rgba(250,204,21,0.28) 0%, rgba(250,204,21,0) 70%)'
                : 'radial-gradient(circle, rgba(34,197,94,0.24) 0%, rgba(34,197,94,0) 70%)',
            }}
          />
        )}
      </AnimatePresence>

      {/* Top header */}
      <div className="relative flex items-center justify-between gap-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
            isRunning
              ? isBreak
                ? 'bg-[var(--c-sun-soft)] border-[var(--c-sun-border)] text-[var(--c-sun-text)]'
                : 'bg-[var(--c-accent-soft)] border-[var(--c-accent-border)] text-[var(--c-accent-text)]'
              : isPaused
                ? 'bg-[var(--c-sun-soft)] border-[var(--c-sun-border)] text-[var(--c-sun-text)]'
                : 'bg-[var(--c-surface-soft)] border-[var(--c-border)] text-[var(--c-ink-muted)]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isRunning
                ? isBreak
                  ? 'bg-[#FACC15] animate-pulse'
                  : 'bg-[#22C55E] animate-pulse'
                : isPaused
                  ? 'bg-[#FACC15]'
                  : 'bg-[var(--c-ink-soft)]'
            }`}
          />
          {statusBadge}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playFocusCompleteChime(soundVolume * 0.65);
            }}
            title={soundEnabled ? 'Mute completion chime' : 'Enable completion chime'}
            aria-label={soundEnabled ? 'Mute completion chime' : 'Enable completion chime'}
            className={`p-2 rounded-xl transition-colors ${
              soundEnabled
                ? 'text-[var(--c-accent-text)] bg-[var(--c-accent-soft)] hover:brightness-110'
                : 'text-[var(--c-ink-soft)] hover:bg-[var(--c-surface-soft)]'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            disabled={!!activeSession}
            onClick={() => setShowCustom((v) => !v)}
            title="Custom duration (5–120m)"
            aria-label="Custom duration"
            className="p-2 rounded-xl text-[var(--c-ink-muted)] hover:text-[var(--c-ink)] hover:bg-[var(--c-surface-soft)] transition-colors disabled:opacity-40"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Presets strip (balanced 2x2 grid on mobile, single row on desktop) */}
      <div className="relative mt-5 grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-1.5 justify-center">
        {PRESETS.map((preset) => {
          const isSelected =
            !activeSession &&
            selectedMode === preset.mode &&
            selectedDurationSec === preset.seconds;
          return (
            <button
              key={preset.label}
              type="button"
              disabled={!!activeSession}
              onClick={() => {
                setSelectedMode(preset.mode);
                setSelectedDurationSec(preset.seconds);
                setShowCustom(false);
              }}
              className={`relative min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all disabled:opacity-45 inline-flex items-center justify-center gap-1 ${
                isSelected
                  ? preset.mode === 'FOCUS'
                    ? 'bg-[var(--c-accent)] text-white shadow-sm shadow-[#16A34A]/30'
                    : 'bg-[#FACC15] text-[#112218] shadow-sm shadow-[#FACC15]/25'
                  : 'bg-[var(--c-surface-soft)] text-[var(--c-ink-muted)] hover:text-[var(--c-ink)] hover:bg-[var(--c-surface-muted)]'
              }`}
            >
              {preset.label}{' '}
              <span className={isSelected ? 'opacity-85' : 'text-[var(--c-ink-soft)]'}>
                {preset.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Custom duration popover */}
      <AnimatePresence initial={false}>
        {showCustom && !activeSession && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 mx-auto max-w-xs flex items-center gap-2 rounded-2xl bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] p-2">
              <input
                type="number"
                min={5}
                max={120}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                aria-label="Custom minutes"
                className="w-20 rounded-xl cadence-input px-3 py-1.5 text-base sm:text-sm font-mono tabular-nums"
              />
              <span className="text-xs text-[var(--c-ink-muted)] flex-1">minutes (5–120)</span>
              <button
                type="button"
                onClick={applyCustomMinutes}
                className="px-3 py-1.5 rounded-xl bg-[var(--c-accent)] text-white text-xs font-semibold hover:bg-[var(--c-accent-hover)] transition-colors"
              >
                Set
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center animated circular countdown */}
      <div className="relative my-6 sm:my-7 flex items-center justify-center">
        <div className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 260 260">
            <circle
              cx="130"
              cy="130"
              r={radius}
              fill="none"
              stroke={ringTrack}
              strokeWidth="12"
            />
            <motion.circle
              cx="130"
              cy="130"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={false}
              animate={{ strokeDashoffset }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              style={{
                filter: isRunning
                  ? isBreak
                    ? 'drop-shadow(0 0 8px rgba(250, 204, 21, 0.45))'
                    : 'drop-shadow(0 0 8px rgba(34, 197, 94, 0.45))'
                  : 'none',
              }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <motion.div
              key={isRunning ? 'run' : isPaused ? 'pause' : 'idle'}
              initial={{ scale: 0.96, opacity: 0.8 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="font-mono text-[2.85rem] sm:text-[3.4rem] font-semibold tracking-tight tabular-nums text-[var(--c-ink)]"
            >
              {formatCountdown(displaySeconds)}
            </motion.div>
            <p className="mt-2 text-xs font-medium text-[var(--c-ink-muted)] truncate max-w-[175px]">
              {activeSession
                ? activeSession.label
                : label.trim() || (selectedMode === 'FOCUS' ? 'What are you building?' : 'Step away & recharge')}
            </p>
            {activeSession && (
              <p className="mt-1 text-[11px] text-[var(--c-ink-soft)] tabular-nums">
                {Math.round(ringProgress * 100)}% complete
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Session task linker */}
      {!activeSession ? (
        <div className="relative space-y-2.5 mb-6">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={160}
            placeholder="What are you focusing on?"
            className="w-full min-h-[44px] rounded-2xl cadence-input px-4 py-2.5 text-base sm:text-sm"
          />
          {todayPlan.length > 0 && selectedMode === 'FOCUS' && (
            <select
              value={selectedPlanItemId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedPlanItemId(id);
                const found = todayPlan.find((item) => item.id === id);
                if (found) setLabel(found.title);
              }}
              aria-label="Link to Today's Plan item"
              className="w-full rounded-2xl cadence-select px-4 py-2 text-xs"
            >
              <option value="">Attach to a task from Today&apos;s Plan (optional)</option>
              {todayPlan
                .filter((i) => !i.completed)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} {item.estimatedPomodoros > 0 ? `(${item.estimatedPomodoros} pom)` : ''}
                  </option>
                ))}
            </select>
          )}
        </div>
      ) : (
        <div className="mb-6 flex items-center justify-center gap-2 text-xs text-[var(--c-ink-muted)]">
          <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
          <span>Synced live across all open tabs and teammates</span>
        </div>
      )}

      {/* Primary controls */}
      <div className="relative flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
        {!activeSession && (
          <>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              disabled={timer.isMutating || !workspaceId}
              onClick={handleStart}
              className={`flex-1 max-w-[230px] inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 px-6 text-sm font-semibold shadow-lg transition-colors disabled:opacity-60 ${
                selectedMode === 'FOCUS'
                  ? 'bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white shadow-[#16A34A]/25'
                  : 'bg-[#FACC15] hover:bg-[#EAB308] text-[#112218] shadow-[#FACC15]/25'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              Start {selectedMode === 'FOCUS' ? 'Focus' : 'Break'}
            </motion.button>
            <button
              type="button"
              onClick={() => {
                setSelectedMode('FOCUS');
                setSelectedDurationSec(defaultFocusSec || 1500);
                setLabel('');
                setSelectedPlanItemId('');
              }}
              title={`Reset to default (${Math.round((defaultFocusSec || 1500) / 60)}m focus / ${Math.round((defaultBreakSec || 300) / 60)}m break)`}
              aria-label="Reset timer preset"
              className="p-3.5 rounded-2xl border border-[var(--c-border)] bg-[var(--c-surface)] hover:bg-[var(--c-surface-soft)] text-[var(--c-ink-muted)] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </>
        )}

        {isRunning && activeSession && (
          <>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={timer.isMutating}
              onClick={() => timer.pause(activeSession.id)}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--c-sun-soft)] hover:brightness-95 border border-[var(--c-sun-border)] text-[var(--c-sun-text)] font-semibold text-sm py-3 px-6 transition-all"
            >
              <Pause className="w-4 h-4" />
              Pause
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={timer.isMutating}
              onClick={() => timer.complete(activeSession.id)}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white font-semibold text-sm py-3 px-5 shadow-md shadow-[#16A34A]/25 transition-colors"
            >
              <Check className="w-4 h-4" />
              Finish
            </motion.button>
            <button
              type="button"
              disabled={timer.isMutating}
              onClick={() => timer.cancel(activeSession.id)}
              aria-label="Cancel timer"
              title="Cancel session (won't count toward stats)"
              className="p-3 rounded-2xl border border-[var(--c-border)] hover:border-[var(--c-danger-border)] hover:bg-[var(--c-danger-soft)] text-[var(--c-ink-muted)] hover:text-[var(--c-danger-text)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </>
        )}

        {isPaused && activeSession && (
          <>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={timer.isMutating}
              onClick={() => timer.resume(activeSession.id)}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white font-semibold text-sm py-3 px-6 shadow-md shadow-[#16A34A]/25 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              Resume
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              disabled={timer.isMutating}
              onClick={() => timer.complete(activeSession.id)}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--c-accent-soft)] hover:brightness-110 border border-[var(--c-accent-border)] text-[var(--c-accent-text)] font-semibold text-sm py-3 px-5 transition-all"
            >
              <Check className="w-4 h-4" />
              Complete
            </motion.button>
            <button
              type="button"
              disabled={timer.isMutating}
              onClick={() => timer.cancel(activeSession.id)}
              aria-label="Cancel timer"
              title="Cancel session"
              className="p-3 rounded-2xl border border-[var(--c-border)] hover:border-[var(--c-danger-border)] hover:bg-[var(--c-danger-soft)] text-[var(--c-ink-muted)] hover:text-[var(--c-danger-text)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </motion.section>
  );
}
