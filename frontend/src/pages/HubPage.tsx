import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Flame, Snowflake, Sparkles, UserPlus, Users } from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  TodayStandupSchema,
  type PlanItem,
  type WorkspaceMember,
  type WorkspaceSummary,
} from '../schemas/api';
import { useAuthStore } from '../stores/authStore';
import { getGreeting, getInitials } from '../lib/format';
import { FocusTimerCard } from '../features/timer/FocusTimerCard';
import { StandupCard } from '../features/standup/StandupCard';

interface HubPageProps {
  workspace: WorkspaceSummary;
  members: WorkspaceMember[];
  onOpenInvite: () => void;
}

export function HubPage({ workspace, members, onOpenInvite }: HubPageProps) {
  const user = useAuthStore((s) => s.user);
  const [livePlanItems, setLivePlanItems] = useState<PlanItem[]>([]);

  const todayQuery = useQuery({
    queryKey: ['todayStandup', workspace.id],
    queryFn: () =>
      apiRequest(`/api/v1/workspaces/${workspace.id}/standups/today`, {
        schema: TodayStandupSchema,
      }),
    staleTime: 15_000,
  });

  const firstName = user?.displayName.split(' ')[0] ?? 'there';
  const focusingMembers = members.filter((m) => m.focusPresence?.status === 'RUNNING');

  return (
    <div className="space-y-6">
      {/* Subtle botanical banner header */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-[1.75rem] border border-[var(--c-border)] bg-[var(--c-surface)] shadow-sm"
      >
        <img
          src="/images/cadence-banner.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-85 dark:opacity-22 pointer-events-none select-none"
        />
        <div
          className="relative px-6 py-5 sm:px-8 sm:py-6 flex flex-wrap items-center justify-between gap-4"
          style={{ background: 'var(--c-banner-scrim)' }}
        >
          <div>
            <p className="text-xs font-medium text-[var(--c-accent-text)] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
              {workspace.isPersonal ? 'Personal sanctuary' : workspace.name}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[var(--c-ink)]">
              {getGreeting()}, {firstName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-2xl bg-[var(--c-surface)]/90 backdrop-blur-sm border border-[var(--c-sun-border)] px-3.5 py-2">
              <Flame className="w-4 h-4 text-[#FACC15]" />
              <span className="text-sm font-semibold tabular-nums text-[var(--c-ink)]">
                {user?.currentStreak ?? 0}d
              </span>
              <span className="text-xs text-[var(--c-ink-soft)]">streak</span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-2xl bg-[var(--c-surface)]/90 backdrop-blur-sm border border-[var(--c-accent-border)] px-3.5 py-2">
              <Snowflake className="w-4 h-4 text-[#22C55E]" />
              <span className="text-sm font-semibold tabular-nums text-[var(--c-ink)]">
                {user?.streakFreezes ?? 0}/2
              </span>
              <span className="text-xs text-[var(--c-ink-soft)]">freezes</span>
            </div>

            <button
              type="button"
              onClick={onOpenInvite}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[var(--c-sun-soft)] hover:brightness-95 border border-[var(--c-sun-border)] min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[var(--c-sun-text)] transition-all whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Invite team
            </button>
          </div>
        </div>
      </motion.section>

      {/* Passive live team presence strip */}
      {!workspace.isPersonal && members.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl bg-[var(--c-surface)] border border-[var(--c-border)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--c-ink-muted)]">
            <Users className="w-4 h-4 text-[#22C55E]" />
            <span>
              {focusingMembers.length > 0
                ? `${focusingMembers.length} teammate${focusingMembers.length === 1 ? '' : 's'} currently in focus`
                : 'Team is available'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {members.map((m) => {
              const running = m.focusPresence?.status === 'RUNNING';
              const minsLeft = m.focusPresence
                ? Math.max(1, Math.ceil(m.focusPresence.remainingSeconds / 60))
                : 0;
              return (
                <div
                  key={m.userId}
                  className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs ${
                    running
                      ? 'bg-[var(--c-accent-soft)] border-[var(--c-accent-border)] text-[var(--c-accent-text)]'
                      : 'bg-[var(--c-surface-soft)] border-[var(--c-border)] text-[var(--c-ink-muted)]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                      running ? 'bg-[#16A34A] text-white' : 'bg-[var(--c-sun-soft)] text-[var(--c-sun-text)]'
                    }`}
                  >
                    {getInitials(m.displayName)}
                  </span>
                  <span className="font-medium text-[var(--c-ink)]">{m.displayName.split(' ')[0]}</span>
                  {running && <span className="opacity-85 tabular-nums">· {minsLeft}m</span>}
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Side-by-side Primary Workday Hub */}
      <div className="grid xl:grid-cols-12 gap-5 sm:gap-6 items-start">
        <div className="min-w-0 xl:col-span-5 xl:sticky xl:top-24">
          <FocusTimerCard
            workspaceId={workspace.id}
            standupId={todayQuery.data?.standup?.id ?? null}
            todayPlan={livePlanItems.length > 0 ? livePlanItems : (todayQuery.data?.standup?.todayPlan ?? [])}
            defaultFocusSec={user?.defaultFocusSec ?? 1500}
            defaultBreakSec={user?.defaultBreakSec ?? 300}
          />
        </div>

        <div className="min-w-0 xl:col-span-7">
          {todayQuery.isLoading ? (
            <div className="cadence-card p-8 space-y-4 animate-pulse">
              <div className="h-5 w-40 rounded-lg bg-[var(--c-surface-soft)]" />
              <div className="h-24 w-full rounded-2xl bg-[var(--c-surface-soft)]" />
              <div className="h-12 w-full rounded-2xl bg-[var(--c-surface-soft)]" />
              <div className="h-12 w-full rounded-2xl bg-[var(--c-surface-soft)]" />
            </div>
          ) : todayQuery.data ? (
            <StandupCard
              workspaceId={workspace.id}
              todayData={todayQuery.data}
              members={members}
              isTeamWorkspace={!workspace.isPersonal}
              onPlanChange={setLivePlanItems}
            />
          ) : (
            <div className="cadence-card p-8 text-center text-sm text-[var(--c-ink-muted)]">
              Unable to load today&apos;s standup. Please refresh.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
