import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Clock,
  Flame,
  ShieldCheck,
  Snowflake,
  Sun,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import {
  HeatmapResponseSchema,
  TimerHistoryPageSchema,
  WeeklyRecapSchema,
} from '../../schemas/api';
import { useUiStore } from '../../stores/uiStore';
import {
  formatHourWindow,
  formatMinutesCompact,
  formatShortDate,
  formatWeekdayShort,
} from '../../lib/format';

function heatColor(minutes: number, isDark: boolean): string {
  if (minutes <= 0) return isDark ? '#18251D' : '#EFF3EC';
  if (minutes < 25) return isDark ? '#1B4332' : '#DCFCE7';
  if (minutes < 60) return isDark ? '#2D6A4F' : '#86EFAC';
  if (minutes < 120) return isDark ? '#22C55E' : '#22C55E';
  return isDark ? '#4ADE80' : '#15803D';
}

export function AnalyticsPage() {
  const isDark = useUiStore((s) => s.theme) === 'dark';

  const heatmapQuery = useQuery({
    queryKey: ['analytics', 'heatmap'],
    queryFn: () =>
      apiRequest('/api/v1/analytics/heatmap?weeks=12', {
        schema: HeatmapResponseSchema,
      }),
    staleTime: 30_000,
  });

  const recapQuery = useQuery({
    queryKey: ['analytics', 'recap'],
    queryFn: () =>
      apiRequest('/api/v1/analytics/weekly-recap', {
        schema: WeeklyRecapSchema,
      }),
    staleTime: 30_000,
  });

  const historyQuery = useQuery({
    queryKey: ['timerHistory'],
    queryFn: () =>
      apiRequest('/api/v1/timers/history?size=10', {
        schema: TimerHistoryPageSchema,
      }),
    staleTime: 30_000,
  });

  const recap = recapQuery.data;
  const heatmap = heatmapQuery.data;

  const weeks: Array<NonNullable<typeof heatmap>['days']> = [];
  if (heatmap) {
    for (let i = 0; i < heatmap.days.length; i += 7) {
      weeks.push(heatmap.days.slice(i, i + 7));
    }
  }

  const chartData = (recap?.daily ?? []).map((d) => ({
    day: formatWeekdayShort(d.date),
    minutes: d.focusMinutes,
    standup: d.standupSubmitted,
  }));

  const streakDays = recap?.currentStreak ?? 0;
  const longestDays = recap?.longestStreak ?? 0;
  const sessionCount = recap?.totalCompletedSessions ?? 0;

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--c-ink)]">
          Rhythm &amp; analytics
        </h1>
        <p className="text-sm text-[var(--c-ink-muted)] mt-0.5">
          Workday-aware streaks, 12-week focus heatmap, and weekly digest.
        </p>
      </div>

      {/* Top KPI Grid (compact 2x2 on phones, 4-col on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            label: 'Workday streak',
            value: `${streakDays} ${streakDays === 1 ? 'day' : 'days'}`,
            sub: `Best: ${longestDays} ${longestDays === 1 ? 'day' : 'days'}`,
            icon: Flame,
            badge: 'bg-[var(--c-sun-soft)] text-[var(--c-sun-text)] border border-[var(--c-sun-border)]',
          },
          {
            label: 'Streak freezes',
            value: `${recap?.streakFreezes ?? 0} / 2`,
            sub: 'Earn 1 per 7 workdays',
            icon: Snowflake,
            badge: 'bg-[var(--c-accent-soft)] text-[var(--c-accent-text)] border border-[var(--c-accent-border)]',
          },
          {
            label: 'Weekly focus',
            value: `${recap?.totalFocusHours ?? 0}h`,
            sub: `${sessionCount} ${sessionCount === 1 ? 'session' : 'sessions'} logged`,
            icon: Clock,
            badge: 'bg-[var(--c-accent-soft)] text-[var(--c-accent-text)] border border-[var(--c-accent-border)]',
          },
          {
            label: 'Standup rate',
            value: `${recap?.standupConsistencyPct ?? 0}%`,
            sub: `${recap?.standupsSubmitted ?? 0}/${recap?.scheduledWorkDays ?? 5} workdays`,
            icon: CheckCircle2,
            badge: 'bg-[var(--c-sun-soft)] text-[var(--c-sun-text)] border border-[var(--c-sun-border)]',
          },
        ].map(({ label, value, sub, icon: Icon, badge }, idx) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: idx * 0.05 }}
            className="cadence-card cadence-card-hover min-w-0 p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] sm:text-xs font-medium text-[var(--c-ink-muted)] leading-snug">
                {label}
              </span>
              <div className={`p-1.5 sm:p-2 rounded-xl shrink-0 ${badge}`}>
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="mt-2.5 sm:mt-3 text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-[var(--c-ink)]">
              {value}
            </div>
            <div className="mt-1 text-[11px] sm:text-xs text-[var(--c-ink-soft)] truncate">{sub}</div>
          </motion.div>
        ))}
      </div>

      {/* Heatmap + Weekly Chart (min-w-0 fixes CSS Grid horizontal blow-out on mobile!) */}
      <div className="grid lg:grid-cols-12 gap-5 sm:gap-6">
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          className="min-w-0 lg:col-span-7 cadence-card p-5 sm:p-6 space-y-4 overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--c-ink)]">12-week focus heatmap</h2>
              <p className="text-xs text-[var(--c-ink-soft)]">Yellow dot indicates a submitted standup</p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--c-ink-soft)]">
              <span>Less</span>
              {[0, 15, 45, 90, 150].map((m) => (
                <span
                  key={m}
                  className="w-3 h-3 rounded-[4px]"
                  style={{ backgroundColor: heatColor(m, isDark) }}
                />
              ))}
              <span>More</span>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="inline-flex gap-1.5">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map((day) => (
                    <div
                      key={day.date}
                      title={`${formatShortDate(day.date)}: ${formatMinutesCompact(day.focusMinutes)} · ${day.completedSessions} sessions${day.standupSubmitted ? ' · Standup ✓' : ''}`}
                      className="relative w-6 h-6 sm:w-7 sm:h-7 rounded-md transition-transform hover:scale-110"
                      style={{ backgroundColor: heatColor(day.focusMinutes, isDark) }}
                    >
                      {day.standupSubmitted && (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#FDE047] ring-1 ring-black/25" />
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.12 }}
          className="min-w-0 lg:col-span-5 cadence-card p-5 sm:p-6 space-y-4 overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--c-ink)]">This week</h2>
            <span className="text-xs text-[var(--c-ink-soft)]">Focus minutes</span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? '#203026' : '#EDF2EC'}
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  interval={0}
                  tick={{ fontSize: 10, fill: isDark ? '#A6B8AC' : '#4B6153' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: isDark ? '#758C7D' : '#718578' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(34,197,94,0.08)' : '#F1F5EE' }}
                  contentStyle={{
                    background: isDark ? '#15211A' : '#FFFFFF',
                    border: `1px solid ${isDark ? '#2D4436' : '#E1E8DE'}`,
                    color: isDark ? '#EEF4F0' : '#112218',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="minutes" radius={[8, 8, 2, 2]}>
                  {chartData.map((entry, i) => (
                    <Cell
                      key={`cell-${i}`}
                      fill={
                        entry.standup
                          ? '#22C55E'
                          : entry.minutes > 0
                            ? '#FACC15'
                            : isDark
                              ? '#203026'
                              : '#E1E8DE'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[var(--c-ink-muted)]">
              <Sun className="w-4 h-4 text-[#FACC15]" />
              Peak focus window
            </span>
            <span className="font-semibold text-[var(--c-ink)]">
              {formatHourWindow(recap?.bestFocusHour ?? null)}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[var(--c-ink-muted)]">
              <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
              Blockers resolved
            </span>
            <span className="font-semibold tabular-nums text-[var(--c-ink)]">
              {recap?.blockersResolved ?? 0}
            </span>
          </div>
        </motion.section>
      </div>

      {/* Recent Focus Session Log */}
      <section className="cadence-card min-w-0 p-5 sm:p-6 space-y-4 overflow-hidden">
        <h2 className="text-base font-bold text-[var(--c-ink)]">Recent focus sessions</h2>
        {historyQuery.data && historyQuery.data.content.length > 0 ? (
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--c-border)] text-[var(--c-ink-soft)] uppercase tracking-wider text-[10px]">
                  <th className="pb-2.5 pr-4 font-semibold whitespace-nowrap">Session</th>
                  <th className="pb-2.5 pr-4 font-semibold whitespace-nowrap">Mode</th>
                  <th className="pb-2.5 pr-4 font-semibold whitespace-nowrap">Status</th>
                  <th className="pb-2.5 pr-4 font-semibold whitespace-nowrap">Logged</th>
                  <th className="pb-2.5 font-semibold whitespace-nowrap">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--c-border)]">
                {historyQuery.data.content.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--c-surface-soft)] transition-colors">
                    <td className="py-3 pr-4 font-medium text-[var(--c-ink)] whitespace-nowrap">{s.label}</td>
                    <td className="py-3 pr-4 text-[var(--c-ink-muted)] whitespace-nowrap">{s.mode.replace('_', ' ')}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                          s.status === 'COMPLETED' || s.status === 'AUTO_COMPLETED'
                            ? 'bg-[var(--c-accent-soft)] text-[var(--c-accent-text)]'
                            : s.status === 'CANCELLED'
                              ? 'bg-[var(--c-surface-soft)] text-[var(--c-ink-soft)]'
                              : 'bg-[var(--c-sun-soft)] text-[var(--c-sun-text)]'
                        }`}
                      >
                        {s.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-[var(--c-ink)] whitespace-nowrap">
                      {Math.round(s.accumulatedActiveSec / 60)}m
                    </td>
                    <td className="py-3 text-[var(--c-ink-soft)] whitespace-nowrap">{formatShortDate(s.localDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-[var(--c-ink-soft)]">
            Complete your first focus session in the Hub to see your log here.
          </p>
        )}
      </section>
    </div>
  );
}
