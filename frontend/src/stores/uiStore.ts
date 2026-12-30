import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'dark' | 'light';

interface PendingTimerDraft {
  label: string;
  planItemId: string | null;
  standupId: string | null;
  durationSec: number;
}

interface UiState {
  theme: ThemeMode;
  activeWorkspaceId: string | null;
  soundEnabled: boolean;
  soundVolume: number;
  browserAlertsEnabled: boolean;
  pendingTimerDraft: PendingTimerDraft | null;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setActiveWorkspaceId: (id: string | null) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;
  setBrowserAlertsEnabled: (enabled: boolean) => void;
  setPendingTimerDraft: (draft: PendingTimerDraft | null) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'dark',
      activeWorkspaceId: null,
      soundEnabled: true,
      soundVolume: 0.22,
      browserAlertsEnabled: false,
      pendingTimerDraft: null,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setActiveWorkspaceId: (activeWorkspaceId) => set({ activeWorkspaceId }),
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
      setSoundVolume: (soundVolume) => set({ soundVolume }),
      setBrowserAlertsEnabled: (browserAlertsEnabled) => set({ browserAlertsEnabled }),
      setPendingTimerDraft: (pendingTimerDraft) => set({ pendingTimerDraft }),
    }),
    {
      name: 'cadence-ui-prefs',
      partialize: (state) => ({
        theme: state.theme,
        activeWorkspaceId: state.activeWorkspaceId,
        soundEnabled: state.soundEnabled,
        soundVolume: state.soundVolume,
        browserAlertsEnabled: state.browserAlertsEnabled,
      }),
    },
  ),
);
