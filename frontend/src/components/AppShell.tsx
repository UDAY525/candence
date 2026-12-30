import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../api/client';
import { useAuthStore } from '../stores/authStore';
import { useUiStore } from '../stores/uiStore';
import type { WorkspaceMember, WorkspaceSummary } from '../schemas/api';
import type { StreamStatus } from '../hooks/useEventStream';
import { getInitials } from '../lib/format';
import { CadenceLogo } from './CadenceLogo';
import { ThemeToggle } from './ThemeToggle';
import { CreateWorkspaceModal, ManageWorkspaceModal } from '../features/workspace/WorkspaceModal';

interface AppShellProps {
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  members: WorkspaceMember[];
  streamStatus: StreamStatus;
  online: boolean;
  onOpenInvite: () => void;
  inviteOpen: boolean;
  onCloseInvite: () => void;
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Hub', mobileLabel: 'Hub', icon: LayoutDashboard },
  { to: '/feed', label: 'Team Feed', mobileLabel: 'Feed', icon: Users },
  { to: '/analytics', label: 'Analytics', mobileLabel: 'Stats', icon: BarChart3 },
  { to: '/settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
] as const;

export function AppShell({
  workspaces,
  activeWorkspace,
  members,
  streamStatus,
  online,
  onOpenInvite,
  inviteOpen,
  onCloseInvite,
  children,
}: AppShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const clearSession = useAuthStore((s) => s.clearSession);

  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const soundEnabled = useUiStore((s) => s.soundEnabled);
  const setSoundEnabled = useUiStore((s) => s.setSoundEnabled);

  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const teamWorkspaces = workspaces.filter((w) => !w.isPersonal);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/v1/auth/logout', { method: 'POST', skipAuth: true });
    } catch {
      // Clear local session regardless
    }
    clearSession();
    navigate('/auth', { replace: true });
    toast('Signed out');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--c-bg)]">
      {/* Non-blocking offline banner (EC12) */}
      <AnimatePresence>
        {!online && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-[#FACC15] text-[#112218] text-xs font-medium overflow-hidden"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-center gap-2">
              <WifiOff className="w-3.5 h-3.5" />
              <span>You&apos;re offline. Your timer continues counting accurately and will resync automatically.</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Navigation */}
      <header
        className="sticky top-0 z-30 backdrop-blur-xl border-b border-[var(--c-border)] transition-colors"
        style={{ backgroundColor: 'var(--c-header-bg)' }}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand + Workspace Switcher */}
          <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 flex-1 md:flex-initial">
            <Link to="/" className="shrink-0">
              <CadenceLogo size={31} className="[&>span]:hidden sm:[&>span]:inline" />
            </Link>

            <div className="h-5 w-px bg-[var(--c-border)] hidden sm:block" />

            <div className="relative min-w-0 flex-1 sm:flex-initial">
              <button
                type="button"
                onClick={() => setWsMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-[var(--c-border)] bg-[var(--c-surface)] hover:bg-[var(--c-surface-soft)] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium text-[var(--c-ink)] transition-colors max-w-full sm:max-w-[220px]"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    activeWorkspace?.isPersonal ? 'bg-[#FACC15]' : 'bg-[#22C55E]'
                  }`}
                />
                <span className="truncate">{activeWorkspace?.name ?? 'Workspace'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--c-ink-soft)] shrink-0" />
              </button>

              <AnimatePresence>
                {wsMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => setWsMenuOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.97 }}
                      transition={{ duration: 0.16 }}
                      className="absolute left-0 mt-2 w-64 z-30 rounded-2xl bg-[var(--c-surface-elevated)] border border-[var(--c-border-strong)] shadow-2xl p-1.5"
                    >
                      <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-ink-soft)]">
                        Workspaces
                      </div>
                      {workspaces.map((ws) => {
                        const selected = ws.id === activeWorkspace?.id;
                        return (
                          <button
                            key={ws.id}
                            type="button"
                            onClick={() => {
                              setActiveWorkspaceId(ws.id);
                              setWsMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                              selected
                                ? 'bg-[var(--c-accent-soft)] text-[var(--c-accent-text)] font-semibold'
                                : 'text-[var(--c-ink)] hover:bg-[var(--c-surface-soft)]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  ws.isPersonal ? 'bg-[#FACC15]' : 'bg-[#22C55E]'
                                }`}
                              />
                              <span className="truncate">{ws.name}</span>
                            </span>
                            <span className="text-[10px] text-[var(--c-ink-soft)] shrink-0">
                              {ws.isPersonal ? 'Solo' : `${ws.memberCount}`}
                            </span>
                          </button>
                        );
                      })}
                      <div className="my-1.5 h-px bg-[var(--c-border)]" />
                      <button
                        type="button"
                        onClick={() => {
                          setWsMenuOpen(false);
                          onOpenInvite();
                        }}
                        className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--c-ink)] hover:bg-[var(--c-surface-soft)] transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-[#FACC15]" />
                        {activeWorkspace?.isPersonal ? 'Invite teammates…' : 'Manage & invite members'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWsMenuOpen(false);
                          setCreateOpen(true);
                        }}
                        className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--c-accent-text)] hover:bg-[var(--c-accent-soft)] transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        New team workspace
                      </button>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Center: Minimalist pill navigation */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-1 rounded-2xl bg-[var(--c-surface-soft)] p-1 border border-[var(--c-border)]"
          >
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
              const active = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`relative z-10 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active ? 'text-[var(--c-ink)]' : 'text-[var(--c-ink-muted)] hover:text-[var(--c-ink)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute inset-0 -z-10 rounded-xl bg-[var(--c-surface)] shadow-xs border border-[var(--c-border-strong)]"
                    />
                  )}
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#22C55E]' : ''}`} />
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Prominent Invite button, Live dot, ThemeToggle, Mute, Avatar, Logout */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={onOpenInvite}
              title="Invite teammates"
              aria-label="Invite teammates"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--c-sun-soft)] hover:brightness-95 border border-[var(--c-sun-border)] min-w-[40px] min-h-[40px] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[var(--c-sun-text)] transition-all whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Invite</span>
            </motion.button>

            <div
              title={`Real-time sync: ${streamStatus}`}
              className="hidden xl:inline-flex items-center gap-1.5 rounded-full bg-[var(--c-surface)] border border-[var(--c-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--c-ink-muted)]"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  streamStatus === 'connected'
                    ? 'bg-[#22C55E]'
                    : streamStatus === 'reconnecting' || streamStatus === 'connecting'
                      ? 'bg-[#FACC15] animate-pulse'
                      : 'bg-[var(--c-ink-soft)]'
                }`}
              />
              {streamStatus === 'connected' ? 'Live' : streamStatus === 'offline' ? 'Offline' : 'Syncing'}
            </div>

            <ThemeToggle className="min-w-[40px] min-h-[40px] flex items-center justify-center" />

            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? 'Sound on' : 'Sound muted'}
              aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="hidden sm:inline-flex min-w-[40px] min-h-[40px] items-center justify-center p-2 rounded-xl border border-[var(--c-border)] bg-[var(--c-surface)] hover:bg-[var(--c-surface-soft)] text-[var(--c-ink-muted)] transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-[#22C55E]" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <div
              title={user?.displayName ?? ''}
              className="hidden sm:flex w-9 h-9 rounded-full bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] text-[var(--c-accent-text)] text-xs font-bold items-center justify-center"
            >
              {getInitials(user?.displayName ?? '?')}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center p-2 rounded-xl border border-[var(--c-border)] bg-[var(--c-surface)] hover:bg-[var(--c-danger-soft)] hover:border-[var(--c-danger-border)] text-[var(--c-ink-muted)] hover:text-[var(--c-danger-text)] transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-8 pb-24 lg:pb-8 overflow-x-clip">
        {children}
      </main>

      {/* Native-feeling fixed bottom tab bar on mobile/tablet */}
      <nav
        aria-label="Mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--c-border-strong)] backdrop-blur-xl px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        style={{ backgroundColor: 'var(--c-header-bg)' }}
      >
        <div className="grid grid-cols-4 gap-1 max-w-md mx-auto">
          {NAV_ITEMS.map(({ to, mobileLabel, icon: Icon }) => {
            const active = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-xl px-2 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--c-accent-soft)] text-[var(--c-accent-text)] font-semibold'
                    : 'text-[var(--c-ink-muted)] hover:text-[var(--c-ink)]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#22C55E]' : ''}`} />
                <span>{mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <CreateWorkspaceModal open={createOpen} onClose={() => setCreateOpen(false)} />
      {activeWorkspace && (
        <ManageWorkspaceModal
          open={inviteOpen}
          onClose={onCloseInvite}
          workspace={activeWorkspace}
          members={members}
          existingTeamWorkspaces={teamWorkspaces}
        />
      )}
    </div>
  );
}
