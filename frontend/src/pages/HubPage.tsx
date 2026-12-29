import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Flame, Snowflake, Sparkles, Users } from 'lucide-react';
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
}

export function HubPage({ workspace, members }: HubPageProps) {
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
        className="relative overflow-hidden rounded-[1.75rem] border border-[#E4EBE2] bg-white shadow-xs"
      >
        <img
          src="/images/cadence-banner.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-90 pointer-events-none select-none"
        />
        <div className="relative px-6 py-5 sm:px-8 sm:py-6 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#FCFCF9]/95 via-[#FCFCF9]/75 to-transparent">
          <div>
            <p className="text-xs font-medium text-[#15803D] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#EAB308]" />
              {workspace.isPersonal ? 'Personal sanctuary' : workspace.name}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#14261C]">
              {getGreeting()}, {firstName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-2xl bg-white/95 backdrop-blur-sm border border-[#FDE047] px-3.5 py-2 shadow-xs">
              <Flame className="w-4 h-4 text-[#EAB308]" />
              <span className="text-sm font-semibold tabular-nums text-[#14261C]">
                {user?.currentStreak ?? 0}d
              </span>
              <span className="text-xs text-[#7B8E80]">streak</span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white/95 backdrop-blur-sm border border-[#BBF7D0] px-3.5 py-2 shadow-xs">
              <Snowflake className="w-4 h-4 text-[#16A34A]" />
              <span className="text-sm font-semibold tabular-nums text-[#14261C]">
                {user?.streakFreezes ?? 0}/2
              </span>
              <span className="text-xs text-[#7B8E80]">freezes</span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Passive live team presence strip */}
      {!workspace.isPersonal && members.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl bg-white border border-[#E4EBE2] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-[#53685A]">
            <Users className="w-4 h-4 text-[#15803D]" />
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
                      ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#14532D]'
                      : 'bg-[#FAFAF6] border-[#E4EBE2] text-[#53685A]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-semibold flex items-center justify-center ${
                      running ? 'bg-[#15803D] text-white' : 'bg-[#FEF9C3] text-[#14261C]'
                    }`}
                  >
                    {getInitials(m.displayName)}
                  </span>
                  <span className="font-medium">{m.displayName.split(' ')[0]}</span>
                  {running && <span className="opacity-80 tabular-nums">· {minsLeft}m</span>}
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Side-by-side Primary Workday Hub */}
      <div className="grid xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 xl:sticky xl:top-24">
          <FocusTimerCard
            workspaceId={workspace.id}
            standupId={todayQuery.data?.standup?.id ?? null}
            todayPlan={livePlanItems.length > 0 ? livePlanItems : (todayQuery.data?.standup?.todayPlan ?? [])}
            defaultFocusSec={user?.defaultFocusSec ?? 1500}
            defaultBreakSec={user?.defaultBreakSec ?? 300}
          />
        </div>

        <div className="xl:col-span-7">
          {todayQuery.isLoading ? (
            <div className="cadence-card p-8 space-y-4 animate-pulse">
              <div className="h-5 w-40 rounded-lg bg-[#E7EFE5]" />
              <div className="h-24 w-full rounded-2xl bg-[#F3F7F2]" />
              <div className="h-12 w-full rounded-2xl bg-[#F3F7F2]" />
              <div className="h-12 w-full rounded-2xl bg-[#F3F7F2]" />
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
            <div className="cadence-card p-8 text-center text-sm text-[#53685A]">
              Unable to load today&apos;s standup. Please refresh.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
