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
import { CreateWorkspaceModal, ManageWorkspaceModal } from '../features/workspace/WorkspaceModal';

interface AppShellProps {
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  members: WorkspaceMember[];
  streamStatus: StreamStatus;
  online: boolean;
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/', label: 'Hub', icon: LayoutDashboard },
  { to: '/feed', label: 'Team Feed', icon: Users },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const;

export function AppShell({
  workspaces,
  activeWorkspace,
  members,
  streamStatus,
  online,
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
  const [manageOpen, setManageOpen] = useState(false);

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
    <div className="min-h-screen flex flex-col bg-[#FAFAF6]">
      {/* Non-blocking offline banner (EC12) */}
      <AnimatePresence>
        {!online && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-[#FEF08A] border-b border-[#EAB308]/40 text-[#14261C] text-xs font-medium overflow-hidden"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-center gap-2">
              <WifiOff className="w-3.5 h-3.5 text-[#854D0E]" />
              <span>You&apos;re offline. Your timer continues counting accurately and will resync automatically.</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-[#FAFAF6]/85 backdrop-blur-md border-b border-[#E4EBE2]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand + Workspace Switcher */}
          <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1 md:flex-initial">
            <Link to="/" className="shrink-0">
              <CadenceLogo size={30} className="[&>span]:hidden sm:[&>span]:inline" />
            </Link>

            <div className="h-5 w-px bg-[#DCE5DA] hidden sm:block" />

            <div className="relative min-w-0 flex-1 sm:flex-initial">
              <button
                type="button"
                onClick={() => setWsMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-[#DCE5DA] bg-white hover:bg-[#F3F7F2] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium text-[#14261C] transition-colors max-w-full sm:max-w-[230px]"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    activeWorkspace?.isPersonal ? 'bg-[#FACC15]' : 'bg-[#16A34A]'
                  }`}
                />
                <span className="truncate">{activeWorkspace?.name ?? 'Workspace'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#7B8E80] shrink-0" />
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
                      className="absolute left-0 mt-2 w-64 z-30 rounded-2xl bg-white border border-[#E4EBE2] shadow-xl shadow-[#14532D]/10 p-1.5"
                    >
                      <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#7B8E80]">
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
                                ? 'bg-[#F0FDF4] text-[#14532D] font-semibold'
                                : 'text-[#14261C] hover:bg-[#F3F7F2]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  ws.isPersonal ? 'bg-[#FACC15]' : 'bg-[#16A34A]'
                                }`}
                              />
                              <span className="truncate">{ws.name}</span>
                            </span>
                            <span className="text-[10px] text-[#7B8E80] shrink-0">
                              {ws.isPersonal ? 'Solo' : `${ws.memberCount}`}
                            </span>
                          </button>
                        );
                      })}
                      <div className="my-1.5 h-px bg-[#EDF2EC]" />
                      {activeWorkspace && !activeWorkspace.isPersonal && (
                        <button
                          type="button"
                          onClick={() => {
                            setWsMenuOpen(false);
                            setManageOpen(true);
                          }}
                          className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs text-[#14261C] hover:bg-[#F3F7F2] transition-colors"
                        >
                          <Users className="w-3.5 h-3.5 text-[#15803D]" />
                          Manage &amp; invite members
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setWsMenuOpen(false);
                          setCreateOpen(true);
                        }}
                        className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#15803D] hover:bg-[#F0FDF4] transition-colors"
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
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1 rounded-2xl bg-[#F3F7F2] p-1 border border-[#E4EBE2]">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
              const active = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`relative z-10 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active ? 'text-[#14261C]' : 'text-[#53685A] hover:text-[#14261C]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute inset-0 -z-10 rounded-xl bg-white shadow-xs border border-[#E4EBE2]"
                    />
                  )}
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#15803D]' : ''}`} />
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Live dot, mute toggle, avatar & logout */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              title={`Real-time sync: ${streamStatus}`}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E4EBE2] px-2.5 py-1 text-[11px] font-medium text-[#53685A]"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  streamStatus === 'connected'
                    ? 'bg-[#16A34A]'
                    : streamStatus === 'reconnecting' || streamStatus === 'connecting'
                      ? 'bg-[#EAB308] animate-pulse'
                      : 'bg-[#9CB0A1]'
                }`}
              />
              {streamStatus === 'connected' ? 'Live' : streamStatus === 'offline' ? 'Offline' : 'Syncing'}
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? 'Sound on' : 'Sound muted'}
              aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="p-2 rounded-xl border border-[#E4EBE2] bg-white hover:bg-[#F3F7F2] text-[#53685A] transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-[#15803D]" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <div className="hidden sm:flex items-center gap-2 pl-1">
              <div
                title={user?.displayName ?? ''}
                className="w-8 h-8 rounded-full bg-[#DCFCE7] border border-[#86EFAC] text-[#14532D] text-xs font-semibold flex items-center justify-center"
              >
                {getInitials(user?.displayName ?? '?')}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="p-2 rounded-xl border border-[#E4EBE2] bg-white hover:bg-red-50 hover:border-red-200 text-[#53685A] hover:text-red-600 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile bottom strip navigation */}
        <nav aria-label="Mobile" className="md:hidden flex items-center justify-around border-t border-[#EDF2EC] bg-white px-2 py-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  active ? 'bg-[#DCFCE7] text-[#14532D]' : 'text-[#53685A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>

      <CreateWorkspaceModal open={createOpen} onClose={() => setCreateOpen(false)} />
      {activeWorkspace && (
        <ManageWorkspaceModal
          open={manageOpen}
          onClose={() => setManageOpen(false)}
          workspace={activeWorkspace}
          members={members}
        />
      )}
    </div>
  );
}
