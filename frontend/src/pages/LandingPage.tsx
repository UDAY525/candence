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
import { ThemeToggle } from '../components/ThemeToggle';
import { useUiStore } from '../stores/uiStore';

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

function sampleColor(level: number, isDark: boolean): string {
  if (level === 0) return isDark ? '#18251D' : '#EFF3EC';
  if (level === 1) return isDark ? '#1B4332' : '#DCFCE7';
  if (level === 2) return isDark ? '#2D6A4F' : '#86EFAC';
  if (level === 3) return '#22C55E';
  return isDark ? '#4ADE80' : '#15803D';
}

export function LandingPage() {
  const isDark = useUiStore((s) => s.theme) === 'dark';

  return (
    <div className="min-h-screen bg-[var(--c-bg)] text-[var(--c-ink)] overflow-x-clip">
      {/* Sticky glass header */}
      <header
        className="sticky top-0 z-30 backdrop-blur-xl border-b border-[var(--c-border)] transition-colors"
        style={{ backgroundColor: 'var(--c-header-bg)' }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link to="/" className="shrink-0 flex items-center min-h-[40px]">
            <CadenceLogo size={32} className="[&>span]:hidden min-[390px]:[&>span]:inline" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--c-ink-muted)]">
            <a href="#features" className="hover:text-[var(--c-ink)] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[var(--c-ink)] transition-colors">
              How it works
            </a>
            <a href="#solo-teams" className="hover:text-[var(--c-ink)] transition-colors">
              Solo &amp; Teams
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle className="min-w-[40px] min-h-[40px] flex items-center justify-center" />
            <Link
              to="/auth?mode=login"
              className="rounded-xl px-2.5 sm:px-3.5 py-2 min-h-[40px] inline-flex items-center text-xs sm:text-sm font-medium text-[var(--c-ink)] hover:bg-[var(--c-surface-soft)] transition-colors whitespace-nowrap"
            >
              Sign in
            </Link>
            <Link
              to="/auth?mode=register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white text-xs sm:text-sm font-semibold px-3 sm:px-4 py-2 min-h-[40px] shadow-sm shadow-[#16A34A]/25 transition-colors whitespace-nowrap"
            >
              Get started
              <ArrowRight className="w-3.5 h-3.5 hidden sm:inline" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="cadence-sun-glow border-b border-[var(--c-border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20 grid lg:grid-cols-12 gap-9 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0 lg:col-span-6 space-y-5 sm:space-y-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] px-3 py-1 text-[11px] sm:text-xs font-semibold text-[var(--c-sun-text)]">
              <span className="w-2 h-2 rounded-full bg-[#22C55E] shrink-0" />
              Free to use · Solo or Team Workspaces
            </span>

            <h1 className="text-[2.15rem] sm:text-5xl lg:text-[3.55rem] leading-[1.08] tracking-tight font-extrabold text-[var(--c-ink)]">
              Focus timers that{' '}
              <span
                className="font-normal italic text-[#22C55E]"
                style={{ fontFamily: 'var(--font-display)', fontSize: '1.14em' }}
              >
                quietly write
              </span>{' '}
              your daily standup.
            </h1>

            <p className="text-[0.95rem] sm:text-lg text-[var(--c-ink-muted)] leading-relaxed max-w-xl">
              Cadence brings a server-synced deep work timer, one-click auto-filled async standups, gentle team presence, and workday-aware streaks into one calm workspace.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white font-semibold text-sm px-6 py-3.5 min-h-[48px] shadow-lg shadow-[#16A34A]/25 transition-all hover:-translate-y-0.5 whitespace-nowrap"
              >
                Create free workspace
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--c-surface)] hover:bg-[var(--c-surface-soft)] border border-[var(--c-border-strong)] text-[var(--c-ink)] font-medium text-sm px-5 py-3.5 min-h-[48px] transition-colors whitespace-nowrap"
              >
                See how it works
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-[var(--c-ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" /> No credit card needed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" /> Instant personal workspace
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" /> Weekends never break streaks
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 22, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0 lg:col-span-6 relative"
          >
            <div className="cadence-art-frame rounded-[2.2rem] p-3.5">
              <img
                src="/images/cadence-hero.jpg"
                alt="Calm sunlit workspace with hourglass, notebook, and botanical leaves"
                loading="eager"
                className="w-full aspect-[4/3] object-cover rounded-[1.5rem] block"
              />
            </div>

            {/* Floating mini timer chip */}
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:flex items-center gap-3 absolute -bottom-5 -left-5 rounded-2xl bg-[var(--c-surface-elevated)] border border-[var(--c-border-strong)] px-4 py-3 shadow-2xl"
            >
              <div className="w-9 h-9 rounded-xl bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] text-[#22C55E] flex items-center justify-center">
                <Timer className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[var(--c-ink)] font-mono tabular-nums">
                  24:15 · Focusing
                </div>
                <div className="text-[11px] text-[var(--c-ink-soft)]">Synced across 3 tabs</div>
              </div>
            </motion.div>

            {/* Floating mini streak chip */}
            <motion.div
              animate={{ y: [0, 5, 0] }}
              transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:flex items-center gap-2.5 absolute -top-4 -right-4 rounded-2xl bg-[var(--c-surface-elevated)] border border-[var(--c-sun-border)] px-4 py-2.5 shadow-xl"
            >
              <Flame className="w-4 h-4 text-[#FACC15]" />
              <span className="text-xs font-semibold text-[var(--c-ink)]">14-day workday streak</span>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Core Feature Bento Grid */}
      <section id="features" className="max-w-6xl mx-auto px-5 sm:px-6 py-20 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--c-accent-text)]">
            <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
            Everything in one calm rhythm
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--c-ink)]">
            Built for focus, designed for async teams
          </h2>
          <p className="text-sm sm:text-base text-[var(--c-ink-muted)]">
            No noisy notifications or surveillance dashboards — just reliable timing, effortless check-ins, and clear progress.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: Timer,
              tone: 'bg-[var(--c-accent-soft)] text-[#22C55E] border border-[var(--c-accent-border)]',
              title: 'Server-authoritative timer',
              desc: 'Clock-offset countdowns stay accurate through laptop sleep, background tabs, and refreshes — synced instantly across every open tab via SSE.',
            },
            {
              icon: Sparkles,
              tone: 'bg-[var(--c-sun-soft)] text-[#FACC15] border border-[var(--c-sun-border)]',
              title: 'One-click auto-fill standups',
              desc: 'Attach focus blocks to tasks in Today’s Plan. At standup time, completed sessions and checked items populate your update automatically.',
            },
            {
              icon: Users,
              tone: 'bg-[var(--c-accent-soft)] text-[#22C55E] border border-[var(--c-accent-border)]',
              title: 'Gentle team presence',
              desc: 'See who is in a focus session and how many minutes remain so teammates know when to wait before tapping you on chat.',
            },
            {
              icon: ShieldAlert,
              tone: 'bg-[var(--c-sun-soft)] text-[#FACC15] border border-[var(--c-sun-border)]',
              title: 'Blocker resolution lifecycle',
              desc: 'Flag blockers with severity and optional teammate mentions. Unresolved items resurface automatically until acknowledged and resolved.',
            },
            {
              icon: Flame,
              tone: 'bg-[var(--c-accent-soft)] text-[#22C55E] border border-[var(--c-accent-border)]',
              title: 'Fair workday streaks',
              desc: 'Weekends and custom off-days never break streaks. Enjoy a 3:00 AM late-night grace window and earn up to 2 Streak Freezes.',
            },
            {
              icon: Volume2,
              tone: 'bg-[var(--c-sun-soft)] text-[#FACC15] border border-[var(--c-sun-border)]',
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
              <h3 className="text-base font-bold text-[var(--c-ink)]">{title}</h3>
              <p className="text-sm text-[var(--c-ink-muted)] leading-relaxed">{desc}</p>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Deep-Dive Visual Section 1: Zero-Memory Standups */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="cadence-card p-5 sm:p-10 grid lg:grid-cols-12 gap-7 lg:gap-12 items-center">
          <div className="min-w-0 lg:col-span-6 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] px-3 py-1 text-xs font-semibold text-[var(--c-sun-text)]">
              Zero-memory updates
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--c-ink)]">
              Stop trying to remember what you worked on yesterday
            </h2>
            <p className="text-sm sm:text-base text-[var(--c-ink-muted)] leading-relaxed">
              Every completed focus session and checked task is remembered for you. Click <strong>Auto-fill</strong> to draft yesterday&apos;s summary, click <strong>Carry over</strong> for unfinished tasks, add blockers, and submit in under 30 seconds.
            </p>
            <ul className="space-y-2 text-sm text-[var(--c-ink)] pt-1">
              {[
                'One-click Focus button on every planned task',
                'Late-night 00:00–02:59 AM grace window for yesterday',
                'Optional 1–5 daily energy check-in',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="min-w-0 lg:col-span-6 flex justify-center">
            <div className="w-full max-w-md rounded-3xl bg-[var(--c-surface-soft)] border border-[var(--c-border)] p-4 sm:p-5 space-y-4">
              <div className="cadence-art-frame rounded-2xl p-2">
                <img
                  src="/images/cadence-standup-empty.jpg"
                  alt="Minimalist overlapping async standup cards with green sprout and yellow sun"
                  loading="eager"
                  className="w-full rounded-xl block"
                />
              </div>
              <div className="rounded-2xl bg-[var(--c-surface)] border border-[var(--c-border)] p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] text-[var(--c-accent-text)] px-2.5 py-1 font-semibold whitespace-nowrap shrink-0">
                    <BellRing className="w-3 h-3" /> Auto-filled
                  </span>
                  <span className="text-[var(--c-ink-muted)] whitespace-nowrap">3 sessions · 125m</span>
                </div>
                <span className="text-[11px] font-semibold text-[#22C55E] whitespace-nowrap shrink-0">
                  Ready to post
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deep-Dive Visual Section 2: Analytics & Streaks */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="cadence-card p-5 sm:p-10 grid lg:grid-cols-12 gap-7 lg:gap-12 items-center">
          <div className="min-w-0 lg:col-span-6 order-2 lg:order-1">
            <div className="rounded-3xl bg-[var(--c-surface-soft)] border border-[var(--c-border)] p-4 sm:p-5 space-y-4 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--c-ink)]">12-week focus rhythm</span>
                <div className="inline-flex items-center gap-1.5 text-[11px] shrink-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] px-2 py-0.5 font-semibold text-[var(--c-sun-text)] whitespace-nowrap">
                    <Flame className="w-3 h-3" /> 14d
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] px-2 py-0.5 font-semibold text-[var(--c-accent-text)] whitespace-nowrap">
                    <Snowflake className="w-3 h-3" /> 2/2
                  </span>
                </div>
              </div>
              <div className="w-full overflow-x-auto pb-1">
                <div className="inline-flex gap-1 sm:gap-1.5 mx-auto">
                  {HEATMAP_SAMPLE.map((col, ci) => (
                    <div key={ci} className="flex flex-col gap-1 sm:gap-1.5 shrink-0">
                      {col.map((lvl, ri) => (
                        <div
                          key={ri}
                          className="relative w-5 h-5 sm:w-7 sm:h-7 rounded-[5px] sm:rounded-md"
                          style={{ backgroundColor: sampleColor(lvl, isDark) }}
                        >
                          {lvl >= 2 && (
                            <span className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 w-1.5 h-1.5 rounded-full bg-[#FDE047]" />
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                {[
                  { k: 'Focus hrs', v: '18.5h' },
                  { k: 'Consistency', v: '100%' },
                  { k: 'Best window', v: '10–11 AM' },
                ].map((stat) => (
                  <div key={stat.k} className="min-w-0 rounded-xl bg-[var(--c-surface)] border border-[var(--c-border)] px-1.5 py-2.5">
                    <div className="text-xs sm:text-sm font-bold tabular-nums text-[var(--c-ink)] whitespace-nowrap">{stat.v}</div>
                    <div className="text-[10px] text-[var(--c-ink-soft)] truncate">{stat.k}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6 order-1 lg:order-2 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] px-3 py-1 text-xs font-semibold text-[var(--c-accent-text)]">
              Fair habit loops
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--c-ink)]">
              Build consistency without burning out on weekends
            </h2>
            <p className="text-sm sm:text-base text-[var(--c-ink-muted)] leading-relaxed">
              Pick the days you actually work. Off-days bridge seamlessly so you never lose a streak to a Sunday rest day. Earn a Streak Freeze every 7 consecutive workdays for life&apos;s unexpected detours.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-medium text-[var(--c-ink-muted)]">
              <span className="rounded-full bg-[var(--c-surface-soft)] border border-[var(--c-border)] px-3 py-1">12-week heatmap</span>
              <span className="rounded-full bg-[var(--c-surface-soft)] border border-[var(--c-border)] px-3 py-1">Peak focus hour</span>
              <span className="rounded-full bg-[var(--c-surface-soft)] border border-[var(--c-border)] px-3 py-1">Weekly recap digest</span>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-5 sm:px-6 py-20 space-y-12">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--c-accent-text)]">
            How to get started
          </span>
          <h2 className="text-3xl font-bold tracking-tight text-[var(--c-ink)]">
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
              desc: 'Start a 25m Focus, 50m Deep, or custom timer linked to Today’s Plan. Every tab stays in live sync.',
            },
            {
              step: '03',
              title: 'Auto-fill & invite',
              desc: 'Hit Auto-fill to post your standup in one click, or hit Invite in the top bar to create a Team Workspace and share a link.',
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
              <span className="inline-flex items-center justify-center rounded-xl bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] px-2.5 py-1 text-xs font-mono font-semibold text-[var(--c-sun-text)]">
                Step {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold text-[var(--c-ink)]">{item.title}</h3>
              <p className="mt-2 text-sm text-[var(--c-ink-muted)] leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Solo vs Teams */}
      <section id="solo-teams" className="max-w-6xl mx-auto px-5 sm:px-6 pb-20">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="cadence-card p-7 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[var(--c-ink)]">
                <Layers className="w-4 h-4 text-[#FACC15]" />
                Solo Workspace
              </div>
              <span className="rounded-full bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] px-3 py-1 text-[11px] font-semibold text-[var(--c-sun-text)]">
                Included on signup
              </span>
            </div>
            <p className="text-sm text-[var(--c-ink-muted)]">
              Ideal for independent developers, students, and deep-work makers who want calm focus tracking and daily logs.
            </p>
            <ul className="space-y-2.5 text-sm text-[var(--c-ink)]">
              {[
                'Unlimited focus & break sessions',
                'Personal daily standup & task carry-over',
                'Workday-aware streaks, freezes & 12-week heatmap',
                'Dark & light modes, custom schedules & chimes',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#22C55E] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="cadence-card border-[var(--c-accent-border)] p-7 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[var(--c-ink)]">
                <Users className="w-4 h-4 text-[#22C55E]" />
                Team Workspace
              </div>
              <span className="rounded-full bg-[var(--c-accent-soft)] border border-[var(--c-accent-border)] px-3 py-1 text-[11px] font-semibold text-[var(--c-accent-text)]">
                One-click invite
              </span>
            </div>
            <p className="text-sm text-[var(--c-ink-muted)]">
              Create a team space in one click, share an expiring invite link, and align asynchronously across timezones.
            </p>
            <ul className="space-y-2.5 text-sm text-[var(--c-ink)]">
              {[
                'Everything in Solo Workspace',
                'Live passive “Focusing · 18m left” team presence bar',
                'Filterable standup feed with pending member indicators',
                'Blocker escalation & resolution notes with ownership roles',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#22C55E] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="max-w-6xl mx-auto px-5 sm:px-6 pb-20">
        <div className="relative overflow-hidden rounded-[2rem] border border-[var(--c-accent-border)] bg-[var(--c-surface)] shadow-md">
          <img
            src="/images/cadence-banner.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-right opacity-85 dark:opacity-22 pointer-events-none select-none"
          />
          <div
            className="relative px-7 py-12 sm:px-12 sm:py-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
            style={{ background: 'var(--c-banner-scrim)' }}
          >
            <div className="max-w-lg space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--c-ink)]">
                Ready for calmer focus days?
              </h2>
              <p className="text-sm sm:text-base text-[var(--c-ink-muted)]">
                Start free in seconds. Your personal workspace is created the moment you join.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto shrink-0">
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white font-semibold text-sm px-6 py-3.5 shadow-lg shadow-[#16A34A]/25 transition-colors whitespace-nowrap"
              >
                Start free now
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Minimal footer */}
      <footer className="border-t border-[var(--c-border)] bg-[var(--c-surface)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--c-ink-soft)]">
          <CadenceLogo size={26} />
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link to="/auth?mode=login" className="py-1.5 hover:text-[var(--c-ink)] transition-colors whitespace-nowrap">
              Sign in
            </Link>
            <Link to="/auth?mode=register" className="py-1.5 hover:text-[var(--c-ink)] transition-colors whitespace-nowrap">
              Create workspace
            </Link>
            <span className="whitespace-nowrap">Async standups &amp; focus rhythm</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
