import { useEffect, useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, CheckCircle2, Flame, ShieldCheck, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError, apiRequest } from '../../api/client';
import {
  AuthResponseSchema,
  LoginFormSchema,
  RegisterFormSchema,
} from '../../schemas/api';
import { useAuthStore } from '../../stores/authStore';
import { detectTimezone } from '../../lib/format';
import { CadenceLogo } from '../../components/CadenceLogo';
import { ThemeToggle } from '../../components/ThemeToggle';

type Mode = 'login' | 'register';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialMode: Mode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const [mode, setMode] = useState<Mode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [timezone] = useState(() => detectTimezone());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const param = searchParams.get('mode');
    if (param === 'register' || param === 'login') {
      setMode(param);
    }
  }, [searchParams]);

  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from ?? '/';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    if (mode === 'login') {
      const parsed = LoginFormSchema.safeParse({ email, password });
      if (!parsed.success) {
        const errs: Record<string, string> = {};
        parsed.error.issues.forEach((i) => {
          const key = String(i.path[0] ?? 'form');
          errs[key] = i.message;
        });
        setFieldErrors(errs);
        return;
      }
      setSubmitting(true);
      try {
        const auth = await apiRequest('/api/v1/auth/login', {
          method: 'POST',
          skipAuth: true,
          body: parsed.data,
          schema: AuthResponseSchema,
        });
        setSession(auth.accessToken, auth.user, auth.personalWorkspaceId);
        toast.success(`Welcome back, ${auth.user.displayName.split(' ')[0] ?? auth.user.displayName}`);
        navigate(fromPath, { replace: true });
      } catch (err) {
        if (err instanceof ApiError && err.problem.fieldErrors) {
          setFieldErrors(err.problem.fieldErrors);
        }
        toast.error(err instanceof Error ? err.message : 'Unable to sign in');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const parsed = RegisterFormSchema.safeParse({ displayName, email, password, timezone });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        const key = String(i.path[0] ?? 'form');
        errs[key] = i.message;
      });
      setFieldErrors(errs);
      return;
    }
    setSubmitting(true);
    try {
      const auth = await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: parsed.data,
        schema: AuthResponseSchema,
      });
      setSession(auth.accessToken, auth.user, auth.personalWorkspaceId);
      toast.success('Workspace ready — welcome to Cadence!');
      navigate(fromPath, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.problem.fieldErrors) {
        setFieldErrors(err.problem.fieldErrors);
      }
      toast.error(err instanceof Error ? err.message : 'Could not create account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen cadence-sun-glow flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex items-center justify-between gap-2">
        <Link to="/" className="hover:opacity-90 transition-opacity shrink-0 min-h-[40px] inline-flex items-center">
          <CadenceLogo size={32} className="[&>span]:hidden min-[380px]:[&>span]:inline" />
        </Link>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--c-sun-soft)] hover:brightness-95 border border-[var(--c-sun-border)] px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[var(--c-sun-text)] transition-all whitespace-nowrap"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
            Explore features
          </Link>
          <ThemeToggle className="min-w-[40px] min-h-[40px] flex items-center justify-center" />
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pb-12 pt-2 sm:pt-4 flex items-center">
        <div className="w-full grid lg:grid-cols-12 gap-9 lg:gap-14 items-center">
          {/* Left editorial showcase (moves BELOW form on mobile so Sign In / Sign Up is above the fold!) */}
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0 order-2 lg:order-1 lg:col-span-6 space-y-6"
          >
            <h1 className="text-4xl sm:text-5xl leading-[1.06] tracking-tight text-[var(--c-ink)] font-bold">
              Deep work that{' '}
              <span
                className="font-normal italic text-[#22C55E]"
                style={{ fontFamily: 'var(--font-display)', fontSize: '1.14em' }}
              >
                writes
              </span>{' '}
              your standup.
            </h1>
            <p className="text-base text-[var(--c-ink-muted)] max-w-lg leading-relaxed">
              Pair a server-synced focus timer with zero-friction daily check-ins. Finish your sessions, auto-fill your standup in one click, and keep teammates gently in sync.
            </p>

            <div className="cadence-art-frame rounded-[2rem] p-3 max-w-xl">
              <img
                src="/images/cadence-hero.jpg"
                alt="Calm sunlit workspace with hourglass, notebook, and botanical leaves"
                loading="eager"
                className="w-full aspect-[4/3] object-cover rounded-[1.4rem] block"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-3 max-w-xl pt-1">
              {[
                { icon: Timer, label: 'Cross-tab sync', desc: 'Server-authoritative' },
                { icon: CheckCircle2, label: 'Auto-fill standups', desc: 'Zero blank pages' },
                { icon: Flame, label: 'Fair streaks', desc: 'Weekends bridged' },
              ].map(({ icon: Icon, label, desc }) => (
                <div
                  key={label}
                  className="rounded-2xl bg-[var(--c-surface)] border border-[var(--c-border)] px-3.5 py-3 flex items-start gap-2.5"
                >
                  <div className="mt-0.5 rounded-lg bg-[var(--c-accent-soft)] p-1.5 text-[#22C55E]">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[var(--c-ink)]">{label}</div>
                    <div className="text-[11px] text-[var(--c-ink-soft)]">{desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </motion.section>

          {/* Right auth card (appears FIRST on mobile!) */}
          <motion.section
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="min-w-0 order-1 lg:order-2 lg:col-span-6 flex justify-center lg:justify-end"
          >
            <div className="w-full max-w-md cadence-card p-5 sm:p-9">
              <div className="relative grid grid-cols-2 rounded-2xl bg-[var(--c-surface-soft)] border border-[var(--c-border)] p-1 mb-6 sm:mb-7">
                {(['login', 'register'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMode(tab);
                      setFieldErrors({});
                    }}
                    className={`relative z-10 min-h-[42px] py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap ${
                      mode === tab ? 'text-[var(--c-ink)]' : 'text-[var(--c-ink-muted)] hover:text-[var(--c-ink)]'
                    }`}
                  >
                    {mode === tab && (
                      <motion.span
                        layoutId="auth-tab-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                        className="absolute inset-0 -z-10 rounded-xl bg-[var(--c-surface)] shadow-xs border border-[var(--c-border-strong)]"
                      />
                    )}
                    {tab === 'login' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={mode}
                  initial={{ opacity: 0, x: mode === 'login' ? -8 : 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: mode === 'login' ? 8 : -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <h2 className="text-xl font-bold text-[var(--c-ink)]">
                    {mode === 'login' ? 'Welcome back' : 'Start your personal workspace'}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--c-ink-muted)] mb-6">
                    {mode === 'login'
                      ? 'Pick up your focus rhythm where you left off.'
                      : 'Solo from day one. Invite a team anytime.'}
                  </p>
                </motion.div>
              </AnimatePresence>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <AnimatePresence initial={false}>
                  {mode === 'register' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden"
                    >
                      <label htmlFor="auth-name" className="block text-xs font-medium text-[var(--c-ink-muted)] mb-1.5">
                        Display name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full min-h-[44px] rounded-xl cadence-input px-3.5 py-2.5 text-base sm:text-sm"
                      />
                      {fieldErrors['displayName'] && (
                        <p className="mt-1 text-xs text-[var(--c-danger-text)]">{fieldErrors['displayName']}</p>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium text-[var(--c-ink-muted)] mb-1.5">
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full min-h-[44px] rounded-xl cadence-input px-3.5 py-2.5 text-base sm:text-sm"
                  />
                  {fieldErrors['email'] && (
                    <p className="mt-1 text-xs text-[var(--c-danger-text)]">{fieldErrors['email']}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="auth-password" className="block text-xs font-medium text-[var(--c-ink-muted)] mb-1.5">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'login' ? 'Your password' : 'At least 8 characters'}
                    className="w-full min-h-[44px] rounded-xl cadence-input px-3.5 py-2.5 text-base sm:text-sm"
                  />
                  {fieldErrors['password'] && (
                    <p className="mt-1 text-xs text-[var(--c-danger-text)]">{fieldErrors['password']}</p>
                  )}
                </div>

                {mode === 'register' && (
                  <div className="flex items-center justify-between rounded-xl bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] px-3 py-2 text-xs text-[var(--c-sun-text)]">
                    <span>Detected timezone</span>
                    <span className="font-mono font-semibold">{timezone}</span>
                  </div>
                )}

                <motion.button
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.985 }}
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] mt-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white font-semibold text-sm py-3 px-4 shadow-lg shadow-[#16A34A]/25 transition-colors disabled:opacity-60"
                >
                  {submitting
                    ? mode === 'login'
                      ? 'Signing in…'
                      : 'Creating workspace…'
                    : mode === 'login'
                      ? 'Sign in to Cadence'
                      : 'Create free workspace'}
                  {!submitting && <ArrowRight className="w-4 h-4" />}
                </motion.button>
              </form>

              <div className="mt-6 pt-5 border-t border-[var(--c-border)] flex items-center gap-2 text-[11px] text-[var(--c-ink-soft)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                <span>In-memory JWT + HttpOnly refresh cookie rotation.</span>
              </div>
            </div>
          </motion.section>
        </div>
      </main>
    </div>
  );
}
