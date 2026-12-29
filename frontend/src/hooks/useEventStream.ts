import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiRequest } from '../api/client';
import { apiUrl } from '../config/env';
import { SseTicketSchema } from '../schemas/api';
import { useAuthStore } from '../stores/authStore';
import { useUiStore } from '../stores/uiStore';
import { playFocusCompleteChime, showBrowserNotification } from '../lib/sound';

export type StreamStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

const BACKOFF_MS = [1000, 2000, 5000, 15000, 30000] as const;

/**
 * Edge case #11: Zero-leak SSE ticket handshake with exponential backoff reconnect
 * and automatic state reconciliation after network drops.
 */
export function useEventStream(): StreamStatus {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StreamStatus>('connecting');
  const attemptRef = useRef<number>(0);

  useEffect(() => {
    if (!accessToken) {
      setStatus('offline');
      return;
    }

    let cancelled = false;
    let source: EventSource | null = null;
    let retryTimer: number | null = null;

    const cleanup = () => {
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (source) {
        source.close();
        source = null;
      }
    };

    const scheduleReconnect = () => {
      if (cancelled) return;
      setStatus('reconnecting');
      const idx = Math.min(attemptRef.current, BACKOFF_MS.length - 1);
      const delay = BACKOFF_MS[idx] ?? 30000;
      attemptRef.current += 1;
      retryTimer = window.setTimeout(() => {
        void connect();
      }, delay);
    };

    const connect = async () => {
      if (cancelled) return;
      try {
        const { ticket } = await apiRequest('/api/v1/events/ticket', {
          method: 'POST',
          schema: SseTicketSchema,
        });
        if (cancelled) return;

        source = new EventSource(apiUrl(`/api/v1/events/stream?ticket=${encodeURIComponent(ticket)}`));

        source.onopen = () => {
          if (cancelled) return;
          const wasReconnecting = attemptRef.current > 0;
          attemptRef.current = 0;
          setStatus('connected');
          if (wasReconnecting) {
            queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
            queryClient.invalidateQueries({ queryKey: ['workspaceMembers'] });
          }
        };

        const timerEvents = [
          'TIMER_STARTED',
          'TIMER_PAUSED',
          'TIMER_RESUMED',
          'TIMER_COMPLETED',
          'TIMER_AUTO_COMPLETED',
          'TIMER_CANCELLED',
        ];
        timerEvents.forEach((evtName) => {
          source?.addEventListener(evtName, () => {
            queryClient.invalidateQueries({ queryKey: ['activeTimer'] });
            if (
              evtName === 'TIMER_COMPLETED' ||
              evtName === 'TIMER_AUTO_COMPLETED' ||
              evtName === 'TIMER_CANCELLED'
            ) {
              queryClient.invalidateQueries({ queryKey: ['analytics'] });
              queryClient.invalidateQueries({ queryKey: ['timerHistory'] });
              queryClient.invalidateQueries({ queryKey: ['me'] });
            }
            if (evtName === 'TIMER_AUTO_COMPLETED') {
              const { soundEnabled, soundVolume, browserAlertsEnabled } = useUiStore.getState();
              if (soundEnabled) playFocusCompleteChime(soundVolume);
              if (browserAlertsEnabled) {
                showBrowserNotification('Focus session completed', 'Your timer finished and was saved automatically.');
              }
              toast.success('Focus session auto-completed and logged');
            }
          });
        });

        source.addEventListener('PRESENCE_UPDATED', () => {
          queryClient.invalidateQueries({ queryKey: ['workspaceMembers'] });
        });

        source.addEventListener('STANDUP_SUBMITTED', () => {
          queryClient.invalidateQueries({ queryKey: ['standupFeed'] });
          queryClient.invalidateQueries({ queryKey: ['todayStandup'] });
          queryClient.invalidateQueries({ queryKey: ['analytics'] });
        });

        source.addEventListener('BLOCKER_UPDATED', () => {
          queryClient.invalidateQueries({ queryKey: ['standupFeed'] });
          queryClient.invalidateQueries({ queryKey: ['todayStandup'] });
          queryClient.invalidateQueries({ queryKey: ['analytics'] });
        });

        source.onerror = () => {
          if (source) {
            source.close();
            source = null;
          }
          scheduleReconnect();
        };
      } catch {
        scheduleReconnect();
      }
    };

    void connect();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [accessToken, queryClient]);

  return status;
}
