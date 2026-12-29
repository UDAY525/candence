import { create } from 'zustand';
import type { UserProfile } from '../schemas/api';

interface AuthState {
  accessToken: string | null;
  user: UserProfile | null;
  personalWorkspaceId: string | null;
  hydrated: boolean;
  setSession: (token: string, user: UserProfile, personalWorkspaceId: string | null) => void;
  setUser: (user: UserProfile) => void;
  clearSession: () => void;
  setHydrated: (hydrated: boolean) => void;
}

/**
 * Stores Access JWT strictly in memory (never localStorage/sessionStorage).
 * Silent refresh via HttpOnly cookie restores sessions on reload.
 */
export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  personalWorkspaceId: null,
  hydrated: false,
  setSession: (accessToken, user, personalWorkspaceId) =>
    set({ accessToken, user, personalWorkspaceId, hydrated: true }),
  setUser: (user) => set({ user }),
  clearSession: () =>
    set({ accessToken: null, user: null, personalWorkspaceId: null, hydrated: true }),
  setHydrated: (hydrated) => set({ hydrated }),
}));
