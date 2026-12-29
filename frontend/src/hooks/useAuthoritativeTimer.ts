import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError, apiRequest, createIdempotencyKey } from '../api/client';
import {
  ActiveTimerEnvelopeSchema,
  FocusSessionSchema,
  type FocusSession,
  type TimerMode,
} from '../schemas/api';
import { useUiStore } from '../stores/uiStore';
import { formatCountdown } from '../lib/format';
import {
  playFocusCompleteChime,
  playStartChime,
  showBrowserNotification,
} from '../lib/sound';

interface StartTimerPayload {
  workspaceId: string;
  standupId?: string | null;
  planItemId?: string | null;
  label?: string;
  mode: TimerMode;
  plannedDurationSec: number;
}

/**
 * Edge case #2: Never decrement with setInterval(s => s - 1).
 * Always derive remaining time from serverNow clock offset + expectedEndAt,
 * recalculating on animation/tick AND visibilitychange events.
 */
export function useAuthoritativeTimer() {
  const queryClient = useQueryClient();
  const soundEnabled = useUiStore((s) => s.soundEnabled);
  const soundVolume = useUiStore((s) => s.soundVolume);
  const browserAlertsEnabled = useUiStore((s) => s.browserAlertsEnabled);

  const clockOffsetRef = useRef<number>(0);
  const notifiedCompletedIdsRef = useRef<Set<string>>(new Set());
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const activeQuery = useQuery({
    queryKey: ['activeTimer'],
    queryFn: async () => {
      const env = await apiRequest('/api/v1/timers/active', {
        schema: ActiveTimerEnvelopeSchema,
      });
      const serverMs = new Date(env.serverNow).getTime();
      if (!Number.isNaN(serverMs)) {
        clockOffsetRef.current = serverMs - Date.now();
      }
      return env;
    },
    staleTime: 10_000,
    refetchOnWindowFocus: true,
  });

  const session: FocusSession | null = activeQuery.data?.session ?? null;

  const updateClockFromSession = useCallback((s: FocusSession) => {
    const serverMs = new Date(s.serverNow).getTime();
    if (!Number.isNaN(serverMs)) {
      clockOffsetRef.current = serverMs - Date.now();
    }
    queryClient.setQueryData(['activeTimer'], {
      session: s.status === 'RUNNING' || s.status === 'PAUSED' ? s : null,
      serverNow: s.serverNow,
    });
  }, [queryClient]);

  const computeRemaining = useCallback((s: FocusSession | null): number => {
    if (!s) return 0;
    if (s.status === 'RUNNING' && s.expectedEndAt) {
      const endMs = new Date(s.expectedEndAt).getTime();
      const syncedNowMs = Date.now() + clockOffsetRef.current;
      return Math.max(0, (endMs - syncedNowMs) / 1000);
    }
    if (s.status === 'PAUSED') {
      return Math.max(0, s.plannedDurationSec - s.accumulatedActiveSec);
    }
    return 0;
  }, []);

  // Recompute remaining on tick & visibilitychange (handles tab throttling / sleep)
  useEffect(() => {
    setRemainingSeconds(computeRemaining(session));
    if (!session || session.status !== 'RUNNING') {
      return;
    }

    let zeroRefetched = false;
    const tick = () => {
      const rem = computeRemaining(session);
      setRemainingSeconds(rem);
      if (rem <= 0 && !zeroRefetched) {
        zeroRefetched = true;
        // Let server confirm AUTO_COMPLETED; sweeper runs every 30s
        if (!notifiedCompletedIdsRef.current.has(session.id)) {
          notifiedCompletedIdsRef.current.add(session.id);
          if (soundEnabled) playFocusCompleteChime(soundVolume);
          if (browserAlertsEnabled) {
            showBrowserNotification(
              session.mode === 'FOCUS' ? 'Focus session complete' : 'Break complete',
              session.label || 'Nice work. Time to wrap up or take a breather.',
            );
          }
          toast.success(
            session.mode === 'FOCUS'
              ? `Focus complete — "${session.label}"`
              : 'Break is over — ready for another round?',
          );
        }
        window.setTimeout(() => {
          queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
          queryClient.invalidateQueries({ queryKey: ['analytics'] });
          queryClient.invalidateQueries({ queryKey: ['me'] });
        }, 1500);
      }
    };

    const interval = window.setInterval(tick, 250);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
        queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [session, computeRemaining, queryClient, soundEnabled, soundVolume, browserAlertsEnabled]);

  // Dynamic browser tab title countdown: "24:15 · Cadence"
  useEffect(() => {
    const baseTitle = 'Cadence — Focus Timer & Async Standup Hub';
    if (session?.status === 'RUNNING') {
      document.title = `${formatCountdown(Math.ceil(remainingSeconds))} · Cadence`;
    } else if (session?.status === 'PAUSED') {
      document.title = `⏸ ${formatCountdown(Math.ceil(remainingSeconds))} · Cadence`;
    } else {
      document.title = baseTitle;
    }
    return () => {
      document.title = baseTitle;
    };
  }, [session?.status, remainingSeconds]);

  const invalidateAfterFinish = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
    queryClient.invalidateQueries({ queryKey: ['timerHistory'] });
    queryClient.invalidateQueries({ queryKey: ['workspaceMembers'] });
    queryClient.invalidateQueries({ queryKey: ['me'] });
  }, [queryClient]);

  const startMutation = useMutation({
    mutationFn: async (payload: StartTimerPayload) => {
      return apiRequest('/api/v1/timers/start', {
        method: 'POST',
        idempotencyKey: createIdempotencyKey(),
        body: {
          workspaceId: payload.workspaceId,
          standupId: payload.standupId ?? null,
          planItemId: payload.planItemId ?? null,
          label: payload.label?.trim() || (payload.mode === 'FOCUS' ? 'Focus Session' : 'Mindful Break'),
          mode: payload.mode,
          plannedDurationSec: payload.plannedDurationSec,
        },
        schema: FocusSessionSchema,
      });
    },
    onSuccess: (created) => {
      updateClockFromSession(created);
      if (soundEnabled) playStartChime(soundVolume * 0.8);
      queryClient.invalidateQueries({ queryKey: ['workspaceMembers'] });
    },
    onError: (err) => {
      // Edge case #1: Sync immediately if another tab already started a timer
      if (err instanceof ApiError && err.status === 409) {
        const parsed = FocusSessionSchema.safeParse(err.problem['activeSession']);
        if (parsed.success) {
          updateClockFromSession(parsed.data);
          toast.info('Synced with your active timer from another tab.');
          return;
        }
        queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
      }
      toast.error(err instanceof Error ? err.message : 'Could not start timer');
    },
  });

  const pauseMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest(`/api/v1/timers/${id}/pause`, {
        method: 'POST',
        schema: FocusSessionSchema,
      }),
    onSuccess: (updated) => {
      updateClockFromSession(updated);
      queryClient.invalidateQueries({ queryKey: ['workspaceMembers'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Could not pause timer');
      queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest(`/api/v1/timers/${id}/resume`, {
        method: 'POST',
        schema: FocusSessionSchema,
      }),
    onSuccess: (updated) => {
      updateClockFromSession(updated);
      if (updated.status === 'COMPLETED') {
        if (soundEnabled) playFocusCompleteChime(soundVolume);
        toast.success('Timer completed right on time!');
        invalidateAfterFinish();
      } else {
        if (soundEnabled) playStartChime(soundVolume * 0.7);
        queryClient.invalidateQueries({ queryKey: ['workspaceMembers'] });
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Could not resume timer');
      queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
    },
  });

  const completeMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest(`/api/v1/timers/${id}/complete`, {
        method: 'POST',
        schema: FocusSessionSchema,
      }),
    onSuccess: (updated) => {
      notifiedCompletedIdsRef.current.add(updated.id);
      updateClockFromSession(updated);
      if (soundEnabled) playFocusCompleteChime(soundVolume);
      if (updated.mode === 'FOCUS' && updated.accumulatedActiveSec < 60) {
        toast.info('Session ended early (< 60s — not counted toward stats).');
      } else {
        toast.success(
          updated.mode === 'FOCUS'
            ? `Logged ${Math.max(1, Math.round(updated.accumulatedActiveSec / 60))}m of deep focus`
            : 'Break finished — welcome back!',
        );
      }
      invalidateAfterFinish();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Could not complete timer');
      queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest(`/api/v1/timers/${id}/cancel`, {
        method: 'POST',
        schema: FocusSessionSchema,
      }),
    onSuccess: (updated) => {
      updateClockFromSession(updated);
      toast('Session cancelled');
      invalidateAfterFinish();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Could not cancel timer');
      queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
    },
  });

  const progress = useMemo(() => {
    if (!session || session.plannedDurationSec <= 0) return 0;
    const elapsed = Math.max(0, session.plannedDurationSec - remainingSeconds);
    return Math.min(1, Math.max(0, elapsed / session.plannedDurationSec));
  }, [session, remainingSeconds]);

  const isMutating =
    startMutation.isPending ||
    pauseMutation.isPending ||
    resumeMutation.isPending ||
    completeMutation.isPending ||
    cancelMutation.isPending;

  return {
    session,
    remainingSeconds,
    progress,
    isLoading: activeQuery.isLoading,
    isMutating,
    start: startMutation.mutate,
    pause: pauseMutation.mutate,
    resume: resumeMutation.mutate,
    complete: completeMutation.mutate,
    cancel: cancelMutation.mutate,
  };
}
