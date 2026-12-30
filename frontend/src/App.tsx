import { useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { apiRequest, refreshAccessToken } from './api/client';
import {
  WorkspaceMemberSchema,
  WorkspaceSummarySchema,
} from './schemas/api';
import { useAuthStore } from './stores/authStore';
import { useUiStore } from './stores/uiStore';
import { useEventStream } from './hooks/useEventStream';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useThemeSync } from './hooks/useThemeSync';
import { AppShell } from './components/AppShell';
import { CadenceLogo } from './components/CadenceLogo';
import { AuthPage } from './features/auth/AuthPage';
import { InviteAcceptPage } from './features/workspace/InviteAcceptPage';
import { LandingPage } from './pages/LandingPage';
import { HubPage } from './pages/HubPage';
import { TeamFeedPage } from './features/feed/TeamFeedPage';
import { AnalyticsPage } from './features/analytics/AnalyticsPage';
import { SettingsPage } from './features/settings/SettingsPage';

function AuthenticatedWorkspaceApp() {
  const location = useLocation();
  const online = useOnlineStatus();
  const streamStatus = useEventStream();
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const personalWsId = useAuthStore((s) => s.personalWorkspaceId);
  const [inviteOpen, setInviteOpen] = useState(false);

  const workspacesQuery = useQuery({
    queryKey: ['workspaces'],
    queryFn: () =>
      apiRequest('/api/v1/workspaces', {
        schema: z.array(WorkspaceSummarySchema),
      }),
    staleTime: 60_000,
  });

  const workspaces = workspacesQuery.data ?? [];

  const activeWorkspace = useMemo(() => {
    if (workspaces.length === 0) return null;
    return (
      workspaces.find((w) => w.id === activeWorkspaceId) ??
      workspaces.find((w) => w.id === personalWsId) ??
      workspaces[0] ??
      null
    );
  }, [workspaces, activeWorkspaceId, personalWsId]);

  useEffect(() => {
    if (activeWorkspace && activeWorkspace.id !== activeWorkspaceId) {
      setActiveWorkspaceId(activeWorkspace.id);
    }
  }, [activeWorkspace, activeWorkspaceId, setActiveWorkspaceId]);

  const membersQuery = useQuery({
    queryKey: ['workspaceMembers', activeWorkspace?.id],
    enabled: !!activeWorkspace,
    queryFn: () =>
      apiRequest(`/api/v1/workspaces/${activeWorkspace?.id}/members`, {
        schema: z.array(WorkspaceMemberSchema),
      }),
    staleTime: 15_000,
  });

  if (location.pathname.startsWith('/invite/')) {
    return (
      <Routes>
        <Route path="/invite/:token" element={<InviteAcceptPage />} />
      </Routes>
    );
  }

  return (
    <AppShell
      workspaces={workspaces}
      activeWorkspace={activeWorkspace}
      members={membersQuery.data ?? []}
      streamStatus={streamStatus}
      online={online}
      inviteOpen={inviteOpen}
      onOpenInvite={() => setInviteOpen(true)}
      onCloseInvite={() => setInviteOpen(false)}
    >
      {!activeWorkspace ? (
        <div className="cadence-card p-10 text-center text-sm text-[var(--c-ink-muted)] animate-pulse">
          Loading your workspace…
        </div>
      ) : (
        <Routes>
          <Route
            path="/"
            element={
              <HubPage
                workspace={activeWorkspace}
                members={membersQuery.data ?? []}
                onOpenInvite={() => setInviteOpen(true)}
              />
            }
          />
          <Route
            path="/feed"
            element={
              <TeamFeedPage
                workspace={activeWorkspace}
                members={membersQuery.data ?? []}
                onOpenInvite={() => setInviteOpen(true)}
              />
            }
          />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </AppShell>
  );
}

export function App() {
  useThemeSync();
  const theme = useUiStore((s) => s.theme);
  const accessToken = useAuthStore((s) => s.accessToken);
  const hydrated = useAuthStore((s) => s.hydrated);
  const location = useLocation();

  // Silent refresh on app load via HttpOnly cookie before rendering protected routes
  useEffect(() => {
    void refreshAccessToken();
  }, []);

  if (!hydrated) {
    return (
      <div className="min-h-screen cadence-sun-glow flex flex-col items-center justify-center gap-4">
        <div className="animate-pulse">
          <CadenceLogo size={42} />
        </div>
        <p className="text-xs font-medium text-[var(--c-ink-soft)]">Restoring your session…</p>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <Toaster
        position="bottom-right"
        mobileOffset={{ bottom: 84, left: 16, right: 16 }}
        theme={theme}
        richColors
        toastOptions={{
          style: {
            borderRadius: '14px',
            borderColor: 'var(--c-border)',
            fontFamily: 'var(--font-sans)',
          },
        }}
      />
      <Routes>
        <Route
          path="/auth"
          element={accessToken ? <Navigate to="/" replace /> : <AuthPage />}
        />
        <Route
          path="/"
          element={accessToken ? <AuthenticatedWorkspaceApp /> : <LandingPage />}
        />
        <Route
          path="/*"
          element={
            accessToken ? (
              <AuthenticatedWorkspaceApp />
            ) : (
              <Navigate to="/auth" replace state={{ from: location.pathname }} />
            )
          }
        />
      </Routes>
    </MotionConfig>
  );
}
export default App;
