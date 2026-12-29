import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  Flame,
  Layers,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Timer,
  Users,
  Volume2,
} from 'lucide-react';
import { CadenceLogo } from '../components/CadenceLogo';

const HEATMAP_SAMPLE: number[][] = [
  [0, 1, 2, 3, 2, 0, 0],
  [2, 3, 4, 2, 3, 1, 0],
  [1, 2, 3, 4, 4, 0, 0],
  [3, 4, 3, 2, 3, 0, 1],
  [2, 2, 4, 4, 2, 0, 0],
  [3, 3, 2, 3, 4, 1, 0],
  [1, 4, 4, 3, 2, 0, 0],
  [4, 3, 3, 4, 3, 0, 0],
  [2, 3, 4, 4, 4, 0, 0],
  [3, 4, 3, 3, 2, 0, 0],
];

function sampleColor(level: number): string {
  if (level === 0) return '#F1F5EF';
  if (level === 1) return '#DCFCE7';
  if (level === 2) return '#86EFAC';
  if (level === 3) return '#22C55E';
  return '#15803D';
}

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF6] text-[#14261C] overflow-x-clip">
      {/* Sticky glass header */}
      <header className="sticky top-0 z-30 bg-[#FAFAF6]/85 backdrop-blur-md border-b border-[#E4EBE2]">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <CadenceLogo size={34} />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#53685A]">
            <a href="#features" className="hover:text-[#14261C] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#14261C] transition-colors">
              How it works
            </a>
            <a href="#solo-teams" className="hover:text-[#14261C] transition-colors">
              Solo &amp; Teams
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/auth?mode=login"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-[#14261C] hover:bg-[#F3F7F2] transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/auth?mode=register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold px-4 py-2 shadow-sm shadow-[#15803D]/20 transition-colors"
            >
              Get started
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="cadence-sun-glow border-b border-[#E4EBE2]">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-14 sm:py-20 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 space-y-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-[#FEF9C3] border border-[#FDE047] px-3.5 py-1 text-xs font-medium text-[#14261C]">
              <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
              Free to use · Solo or Team Workspaces
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] leading-[1.06] tracking-tight font-semibold text-[#14261C]">
              Focus timers that{' '}
              <span
                className="font-normal italic text-[#15803D]"
                style={{ fontFamily: 'var(--font-display)', fontSize: '1.15em' }}
              >
                quietly write
              </span>{' '}
              your daily standup.
            </h1>

            <p className="text-base sm:text-lg text-[#53685A] leading-relaxed max-w-xl">
              Cadence brings a server-synced deep work timer, one-click auto-filled async standups, gentle team presence, and workday-aware streaks into one calm workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white font-semibold text-sm px-6 py-3.5 shadow-lg shadow-[#15803D]/20 transition-all hover:-translate-y-0.5"
              >
                Create free workspace
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-2xl bg-white hover:bg-[#F3F7F2] border border-[#DCE5DA] text-[#14261C] font-medium text-sm px-5 py-3.5 transition-colors"
              >
                See how it works
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-[#53685A]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#16A34A]" /> No credit card needed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#16A34A]" /> Instant personal workspace
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#16A34A]" /> Weekends never break streaks
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 22, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 relative"
          >
            <div className="relative rounded-[2.2rem] bg-white border border-[#E4EBE2] p-3.5 shadow-2xl shadow-[#14532D]/10">
              <img
                src="/images/cadence-hero.jpg"
                alt="Calm sunlit workspace with hourglass, notebook, and botanical leaves"
                className="w-full aspect-[4/3] object-cover rounded-[1.5rem]"
              />
            </div>

            {/* Floating mini timer chip */}
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:flex items-center gap-3 absolute -bottom-5 -left-5 rounded-2xl bg-white border border-[#E4EBE2] px-4 py-3 shadow-xl shadow-[#14532D]/10"
            >
              <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
                <Timer className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#14261C] font-mono tabular-nums">
                  24:15 · Focusing
                </div>
                <div className="text-[11px] text-[#7B8E80]">Synced across 3 tabs</div>
              </div>
            </motion.div>

            {/* Floating mini streak chip */}
            <motion.div
              animate={{ y: [0, 5, 0] }}
              transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:flex items-center gap-2.5 absolute -top-4 -right-4 rounded-2xl bg-[#FEFCE8] border border-[#FDE047] px-4 py-2.5 shadow-lg shadow-[#EAB308]/15"
            >
              <Flame className="w-4 h-4 text-[#CA8A04]" />
              <span className="text-xs font-semibold text-[#14261C]">14-day workday streak</span>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Core Feature Bento Grid */}
      <section id="features" className="max-w-6xl mx-auto px-5 sm:px-6 py-20 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#15803D]">
            <Sparkles className="w-3.5 h-3.5 text-[#EAB308]" />
            Everything in one calm rhythm
          </span>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#14261C]">
            Built for focus, designed for async teams
          </h2>
          <p className="text-sm sm:text-base text-[#53685A]">
            No noisy notifications or surveillance dashboards — just reliable timing, effortless check-ins, and clear progress.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: Timer,
              tone: 'bg-[#DCFCE7] text-[#15803D]',
              title: 'Server-authoritative timer',
              desc: 'Clock-offset countdowns stay accurate through laptop sleep, background tabs, and refreshes — synced instantly across every open tab via SSE.',
            },
            {
              icon: Sparkles,
              tone: 'bg-[#FEF9C3] text-[#CA8A04]',
              title: 'One-click auto-fill standups',
              desc: 'Attach focus blocks to tasks in Today’s Plan. At standup time, completed sessions and checked items populate your update automatically.',
            },
            {
              icon: Users,
              tone: 'bg-[#DCFCE7] text-[#15803D]',
              title: 'Gentle team presence',
              desc: 'See who is in a focus session and how many minutes remain so teammates know when to wait before tapping you on chat.',
            },
            {
              icon: ShieldAlert,
              tone: 'bg-[#FEF9C3] text-[#CA8A04]',
              title: 'Blocker resolution lifecycle',
              desc: 'Flag blockers with severity and optional teammate mentions. Unresolved items resurface automatically until acknowledged and resolved.',
            },
            {
              icon: Flame,
              tone: 'bg-[#DCFCE7] text-[#15803D]',
              title: 'Fair workday streaks',
              desc: 'Weekends and custom off-days never break streaks. Enjoy a 3:00 AM late-night grace window and earn up to 2 Streak Freezes.',
            },
            {
              icon: Volume2,
              tone: 'bg-[#FEF9C3] text-[#CA8A04]',
              title: 'Calm audio chimes & alerts',
              desc: 'Warm synthesized marimba chimes signal starts, completed blocks, and submitted standups — with mute, volume control, and desktop alerts.',
            },
          ].map(({ icon: Icon, tone, title, desc }, idx) => (
            <motion.article
              key={title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.4, delay: idx * 0.04 }}
              className="cadence-card cadence-card-hover p-6 space-y-3"
            >
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${tone}`}>
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-[#14261C]">{title}</h3>
              <p className="text-sm text-[#53685A] leading-relaxed">{desc}</p>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Deep-Dive Visual Section 1: Zero-Memory Standups */}
      <section className="max-w-6xl mx-auto px-5 sm:px-6 py-10">
        <div className="cadence-card p-6 sm:p-10 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF9C3] border border-[#FDE047] px-3 py-1 text-xs font-medium text-[#14261C]">
              Zero-memory updates
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#14261C]">
              Stop trying to remember what you worked on yesterday
            </h2>
            <p className="text-sm sm:text-base text-[#53685A] leading-relaxed">
              Every completed focus session and checked task is remembered for you. Click <strong>Auto-fill</strong> to draft yesterday&apos;s summary, click <strong>Carry over</strong> for unfinished tasks, add blockers, and submit in under 30 seconds.
            </p>
            <ul className="space-y-2 text-sm text-[#14261C] pt-1">
              {[
                'One-click Focus button on every planned task',
                'Late-night 00:00–02:59 AM grace window for yesterday',
                'Optional 1–5 daily energy check-in',
              ].map((line) => (
                <li key={line} className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            <div className="w-full max-w-md rounded-3xl bg-[#FAFAF6] border border-[#E4EBE2] p-5 space-y-4">
              <img
                src="/images/cadence-standup-empty.jpg"
                alt="Minimalist overlapping async standup cards with green sprout and yellow sun"
                className="w-full rounded-2xl border border-[#EDF2EC] bg-white"
              />
              <div className="rounded-2xl bg-white border border-[#E4EBE2] p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] text-[#14532D] px-2.5 py-1 font-semibold">
                    <BellRing className="w-3 h-3" /> Auto-filled
                  </span>
                  <span className="text-[#53685A]">3 sessions · 125m</span>
                </div>
                <span className="text-[11px] font-semibold text-[#15803D]">Ready to post</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deep-Dive Visual Section 2: Analytics & Streaks */}
      <section className="max-w-6xl mx-auto px-5 sm:px-6 py-10">
        <div className="cadence-card p-6 sm:p-10 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="rounded-3xl bg-[#FAFAF6] border border-[#E4EBE2] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#14261C]">12-week focus rhythm</span>
                <div className="inline-flex items-center gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF9C3] px-2.5 py-0.5 font-semibold text-[#854D0E]">
                    <Flame className="w-3 h-3" /> 14d
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-semibold text-[#14532D]">
                    <Snowflake className="w-3 h-3" /> 2/2
                  </span>
                </div>
              </div>
              <div className="flex gap-1.5 overflow-hidden justify-center py-2">
                {HEATMAP_SAMPLE.map((col, ci) => (
                  <div key={ci} className="flex flex-col gap-1.5">
                    {col.map((lvl, ri) => (
                      <div
                        key={ri}
                        className="relative w-6 h-6 sm:w-7 sm:h-7 rounded-md"
                        style={{ backgroundColor: sampleColor(lvl) }}
                      >
                        {lvl >= 2 && (
                          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#FDE047]" />
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                {[
                  { k: 'Focus hrs', v: '18.5h' },
                  { k: 'Consistency', v: '100%' },
                  { k: 'Best window', v: '10–11 AM' },
                ].map((stat) => (
                  <div key={stat.k} className="rounded-xl bg-white border border-[#E4EBE2] py-2.5">
                    <div className="text-sm font-semibold tabular-nums text-[#14261C]">{stat.v}</div>
                    <div className="text-[10px] text-[#7B8E80]">{stat.k}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] border border-[#86EFAC] px-3 py-1 text-xs font-medium text-[#14532D]">
              Fair habit loops
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#14261C]">
              Build consistency without burning out on weekends
            </h2>
            <p className="text-sm sm:text-base text-[#53685A] leading-relaxed">
              Pick the days you actually work. Off-days bridge seamlessly so you never lose a streak to a Sunday rest day. Earn a Streak Freeze every 7 consecutive workdays for life&apos;s unexpected detours.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-medium text-[#53685A]">
              <span className="rounded-full bg-[#F3F7F2] border border-[#E4EBE2] px-3 py-1">12-week heatmap</span>
              <span className="rounded-full bg-[#F3F7F2] border border-[#E4EBE2] px-3 py-1">Peak focus hour</span>
              <span className="rounded-full bg-[#F3F7F2] border border-[#E4EBE2] px-3 py-1">Weekly recap digest</span>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-5 sm:px-6 py-20 space-y-12">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
            How to get started
          </span>
          <h2 className="text-3xl font-semibold tracking-tight text-[#14261C]">
            Up and flowing in under a minute
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              title: 'Create your account',
              desc: 'Sign up with email and password. Cadence detects your timezone and instantly provisions your Personal Workspace.',
            },
            {
              step: '02',
              title: 'Focus & link tasks',
              desc: 'Start a 25m Pomodoro, 50m Deep Work, or custom timer linked to Today’s Plan. Every tab stays in live sync.',
            },
            {
              step: '03',
              title: 'Auto-fill & share',
              desc: 'Hit Auto-fill to post your standup in one click, or create a Team Workspace and invite teammates with a secure link.',
            },
          ].map((item, idx) => (
            <motion.div
              key={item.step}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.38, delay: idx * 0.06 }}
              className="cadence-card p-6 relative"
            >
              <span className="inline-flex items-center justify-center rounded-xl bg-[#FEF9C3] border border-[#FDE047] px-2.5 py-1 text-xs font-mono font-semibold text-[#14261C]">
                Step {item.step}
              </span>
              <h3 className="mt-4 text-lg font-semibold text-[#14261C]">{item.title}</h3>
              <p className="mt-2 text-sm text-[#53685A] leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Solo vs Teams */}
      <section id="solo-teams" className="max-w-6xl mx-auto px-5 sm:px-6 pb-20">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="cadence-card p-7 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#14261C]">
                <Layers className="w-4 h-4 text-[#CA8A04]" />
                Solo Workspace
              </div>
              <span className="rounded-full bg-[#FEF9C3] px-3 py-1 text-[11px] font-semibold text-[#854D0E]">
                Included on signup
              </span>
            </div>
            <p className="text-sm text-[#53685A]">
              Ideal for independent developers, students, and deep-work makers who want calm focus tracking and daily logs.
            </p>
            <ul className="space-y-2.5 text-sm text-[#14261C]">
              {[
                'Unlimited focus & break sessions',
                'Personal daily standup & task carry-over',
                'Workday-aware streaks, freezes & 12-week heatmap',
                'Custom schedules, chimes & browser alerts',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="cadence-card border-[#86EFAC] bg-gradient-to-br from-white via-[#F0FDF4]/60 to-[#FEFCE8]/40 p-7 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#14261C]">
                <Users className="w-4 h-4 text-[#15803D]" />
                Team Workspace
              </div>
              <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-[11px] font-semibold text-[#14532D]">
                Invite via link
              </span>
            </div>
            <p className="text-sm text-[#53685A]">
              Create a team space in one click, share an expiring invite link, and align asynchronously across timezones.
            </p>
            <ul className="space-y-2.5 text-sm text-[#14261C]">
              {[
                'Everything in Solo Workspace',
                'Live passive “Focusing · 18m left” team presence bar',
                'Filterable standup feed with pending member indicators',
                'Blocker escalation & resolution notes with ownership roles',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="max-w-6xl mx-auto px-5 sm:px-6 pb-20">
        <div className="relative overflow-hidden rounded-[2rem] border border-[#BBF7D0] bg-white shadow-sm">
          <img
            src="/images/cadence-banner.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-right opacity-90 pointer-events-none select-none"
          />
          <div className="relative px-7 py-12 sm:px-12 sm:py-14 bg-gradient-to-r from-[#FCFCF9]/95 via-[#FCFCF9]/80 to-transparent flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="max-w-lg space-y-2">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#14261C]">
                Ready for calmer focus days?
              </h2>
              <p className="text-sm sm:text-base text-[#53685A]">
                Start free in seconds. Your personal workspace is created the moment you join.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white font-semibold text-sm px-6 py-3.5 shadow-md shadow-[#15803D]/20 transition-colors"
              >
                Start free now
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Minimal footer */}
      <footer className="border-t border-[#E4EBE2] bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#7B8E80]">
          <CadenceLogo size={26} />
          <div className="flex items-center gap-5">
            <Link to="/auth?mode=login" className="hover:text-[#14261C] transition-colors">
              Sign in
            </Link>
            <Link to="/auth?mode=register" className="hover:text-[#14261C] transition-colors">
              Create workspace
            </Link>
            <span>Async standups &amp; focus rhythm</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
