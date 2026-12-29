import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface PendingTimerDraft {
  label: string;
  planItemId: string | null;
  standupId: string | null;
  durationSec: number;
}

interface UiState {
  activeWorkspaceId: string | null;
  soundEnabled: boolean;
  soundVolume: number;
  browserAlertsEnabled: boolean;
  pendingTimerDraft: PendingTimerDraft | null;
  setActiveWorkspaceId: (id: string | null) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;
  setBrowserAlertsEnabled: (enabled: boolean) => void;
  setPendingTimerDraft: (draft: PendingTimerDraft | null) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      activeWorkspaceId: null,
      soundEnabled: true,
      soundVolume: 0.22,
      browserAlertsEnabled: false,
      pendingTimerDraft: null,
      setActiveWorkspaceId: (activeWorkspaceId) => set({ activeWorkspaceId }),
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
      setSoundVolume: (soundVolume) => set({ soundVolume }),
      setBrowserAlertsEnabled: (browserAlertsEnabled) => set({ browserAlertsEnabled }),
      setPendingTimerDraft: (pendingTimerDraft) => set({ pendingTimerDraft }),
    }),
    {
      name: 'cadence-ui-prefs',
      partialize: (state) => ({
        activeWorkspaceId: state.activeWorkspaceId,
        soundEnabled: state.soundEnabled,
        soundVolume: state.soundVolume,
        browserAlertsEnabled: state.browserAlertsEnabled,
      }),
    },
  ),
);
