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
import {
  formatHourWindow,
  formatMinutesCompact,
  formatShortDate,
  formatWeekdayShort,
} from '../../lib/format';

function heatColor(minutes: number): string {
  if (minutes <= 0) return '#F1F5EF';
  if (minutes < 25) return '#DCFCE7';
  if (minutes < 60) return '#86EFAC';
  if (minutes < 120) return '#22C55E';
  return '#15803D';
}

export function AnalyticsPage() {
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

  // Group 84 days into 12 vertical week columns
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#14261C]">
          Rhythm &amp; analytics
        </h1>
        <p className="text-sm text-[#53685A] mt-0.5">
          Workday-aware streaks, 12-week focus heatmap, and weekly digest.
        </p>
      </div>

      {/* Top KPI Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Workday streak',
            value: `${recap?.currentStreak ?? 0} days`,
            sub: `Best: ${recap?.longestStreak ?? 0} days`,
            icon: Flame,
            badge: 'bg-[#FEF9C3] text-[#CA8A04]',
          },
          {
            label: 'Streak freezes',
            value: `${recap?.streakFreezes ?? 0} / 2`,
            sub: 'Earn 1 per 7 workdays',
            icon: Snowflake,
            badge: 'bg-[#DCFCE7] text-[#15803D]',
          },
          {
            label: 'Weekly focus',
            value: `${recap?.totalFocusHours ?? 0}h`,
            sub: `${recap?.totalCompletedSessions ?? 0} sessions completed`,
            icon: Clock,
            badge: 'bg-[#DCFCE7] text-[#15803D]',
          },
          {
            label: 'Standup consistency',
            value: `${recap?.standupConsistencyPct ?? 0}%`,
            sub: `${recap?.standupsSubmitted ?? 0}/${recap?.scheduledWorkDays ?? 5} workdays`,
            icon: CheckCircle2,
            badge: 'bg-[#FEF9C3] text-[#CA8A04]',
          },
        ].map(({ label, value, sub, icon: Icon, badge }, idx) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: idx * 0.05 }}
            className="cadence-card cadence-card-hover p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#53685A]">{label}</span>
              <div className={`p-2 rounded-xl ${badge}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-semibold tracking-tight tabular-nums text-[#14261C]">
              {value}
            </div>
            <div className="mt-1 text-xs text-[#7B8E80]">{sub}</div>
          </motion.div>
        ))}
      </div>

      {/* Heatmap + Weekly Chart */}
      <div className="grid lg:grid-cols-12 gap-6">
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          className="lg:col-span-7 cadence-card p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#14261C]">12-week focus heatmap</h2>
              <p className="text-xs text-[#7B8E80]">Yellow dot indicates a submitted standup</p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[#7B8E80]">
              <span>Less</span>
              {[0, 15, 45, 90, 150].map((m) => (
                <span
                  key={m}
                  className="w-3 h-3 rounded-[4px]"
                  style={{ backgroundColor: heatColor(m) }}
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
                      style={{ backgroundColor: heatColor(day.focusMinutes) }}
                    >
                      {day.standupSubmitted && (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#FDE047] ring-1 ring-[#14261C]/20" />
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
          className="lg:col-span-5 cadence-card p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#14261C]">This week</h2>
            <span className="text-xs text-[#7B8E80]">Focus minutes</span>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDF2EC" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#53685A' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#7B8E80' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F3F7F2' }}
                  contentStyle={{
                    background: '#FFFFFF',
                    border: '1px solid #E4EBE2',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="minutes" radius={[8, 8, 2, 2]}>
                  {chartData.map((entry, i) => (
                    <Cell
                      key={`cell-${i}`}
                      fill={entry.standup ? '#15803D' : entry.minutes > 0 ? '#FACC15' : '#E4EBE2'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-[#FEFCE8] border border-[#FEF08A] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#53685A]">
              <Sun className="w-4 h-4 text-[#CA8A04]" />
              Peak focus window
            </span>
            <span className="font-semibold text-[#14261C]">
              {formatHourWindow(recap?.bestFocusHour ?? null)}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#53685A]">
              <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
              Blockers resolved
            </span>
            <span className="font-semibold tabular-nums text-[#14261C]">
              {recap?.blockersResolved ?? 0}
            </span>
          </div>
        </motion.section>
      </div>

      {/* Recent Focus Session Log */}
      <section className="cadence-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#14261C]">Recent focus sessions</h2>
        {historyQuery.data && historyQuery.data.content.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#EDF2EC] text-[#7B8E80] uppercase tracking-wider text-[10px]">
                  <th className="pb-2.5 font-semibold">Session</th>
                  <th className="pb-2.5 font-semibold">Mode</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold">Logged</th>
                  <th className="pb-2.5 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F7F2]">
                {historyQuery.data.content.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAFAF6] transition-colors">
                    <td className="py-3 font-medium text-[#14261C]">{s.label}</td>
                    <td className="py-3 text-[#53685A]">{s.mode.replace('_', ' ')}</td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          s.status === 'COMPLETED' || s.status === 'AUTO_COMPLETED'
                            ? 'bg-[#DCFCE7] text-[#14532D]'
                            : s.status === 'CANCELLED'
                              ? 'bg-stone-100 text-stone-600'
                              : 'bg-[#FEF9C3] text-[#854D0E]'
                        }`}
                      >
                        {s.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 font-mono tabular-nums text-[#14261C]">
                      {Math.round(s.accumulatedActiveSec / 60)}m
                    </td>
                    <td className="py-3 text-[#7B8E80]">{formatShortDate(s.localDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-[#7B8E80]">
            Complete your first focus session in the Hub to see your log here.
          </p>
        )}
      </section>
    </div>
  );
}
