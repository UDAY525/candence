import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Bell, Moon, Save, Sun, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../api/client';
import { UserProfileSchema } from '../../schemas/api';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';
import { WORKDAY_BITS } from '../../lib/format';
import {
  ensureNotificationPermission,
  playFocusCompleteChime,
  playStandupSuccessChime,
  playStartChime,
} from '../../lib/sound';

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const soundEnabled = useUiStore((s) => s.soundEnabled);
  const soundVolume = useUiStore((s) => s.soundVolume);
  const browserAlertsEnabled = useUiStore((s) => s.browserAlertsEnabled);
  const setSoundEnabled = useUiStore((s) => s.setSoundEnabled);
  const setSoundVolume = useUiStore((s) => s.setSoundVolume);
  const setBrowserAlertsEnabled = useUiStore((s) => s.setBrowserAlertsEnabled);

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [timezone, setTimezone] = useState(user?.timezone ?? 'UTC');
  const [workDays, setWorkDays] = useState<number>(user?.workDays ?? 31);
  const [defaultFocusMin, setDefaultFocusMin] = useState<number>(
    Math.round((user?.defaultFocusSec ?? 1500) / 60),
  );
  const [defaultBreakMin, setDefaultBreakMin] = useState<number>(
    Math.round((user?.defaultBreakSec ?? 300) / 60),
  );

  const saveMutation = useMutation({
    mutationFn: () =>
      apiRequest('/api/v1/users/me/preferences', {
        method: 'PATCH',
        schema: UserProfileSchema,
        body: {
          displayName: displayName.trim(),
          timezone: timezone.trim(),
          workDays,
          defaultFocusSec: Math.min(7200, Math.max(300, defaultFocusMin * 60)),
          defaultBreakSec: Math.min(3600, Math.max(60, defaultBreakMin * 60)),
        },
      }),
    onSuccess: (updated) => {
      setUser(updated);
      toast.success('Preferences saved');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to save settings'),
  });

  const toggleWorkDay = (bit: number) => {
    setWorkDays((prev) => {
      const next = (prev & bit) !== 0 ? prev & ~bit : prev | bit;
      return next === 0 ? prev : next;
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const handleBrowserAlertsToggle = async () => {
    if (browserAlertsEnabled) {
      setBrowserAlertsEnabled(false);
      return;
    }
    const granted = await ensureNotificationPermission();
    if (granted) {
      setBrowserAlertsEnabled(true);
      toast.success('Desktop alerts enabled');
    } else {
      toast.error('Browser notification permission was denied');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--c-ink)]">Preferences</h1>
        <p className="text-sm text-[var(--c-ink-muted)] mt-0.5">
          Customize your theme, workday schedule, default focus rhythm, and calm audio chimes.
        </p>
      </div>

      {/* Appearance card */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="cadence-card p-5 sm:p-7 space-y-4"
      >
        <div className="text-base font-bold text-[var(--c-ink)]">Appearance</div>
        <div className="grid grid-cols-2 gap-3 max-w-sm">
          {[
            { id: 'dark' as const, label: 'Dark mode', sub: 'Default forest', icon: Moon },
            { id: 'light' as const, label: 'Light mode', sub: 'Sunlit cream', icon: Sun },
          ].map(({ id, label, sub, icon: Icon }) => {
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                className={`min-h-[56px] flex items-center gap-2.5 sm:gap-3 rounded-2xl border p-3 sm:p-3.5 text-left transition-all ${
                  active
                    ? 'bg-[var(--c-accent-soft)] border-[var(--c-accent-border)] text-[var(--c-ink)]'
                    : 'bg-[var(--c-surface-soft)] border-[var(--c-border)] text-[var(--c-ink-muted)] hover:border-[var(--c-border-strong)]'
                }`}
              >
                <div
                  className={`p-2 rounded-xl ${
                    active ? 'bg-[var(--c-accent)] text-white' : 'bg-[var(--c-surface)] text-[var(--c-ink-muted)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold">{label}</div>
                  <div className="text-[11px] text-[var(--c-ink-soft)]">{sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </motion.section>

      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.04 }}
        onSubmit={handleSubmit}
        className="cadence-card p-5 sm:p-8 space-y-6"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pref-name" className="block text-xs font-medium text-[var(--c-ink-muted)] mb-1.5">
              Display name
            </label>
            <input
              id="pref-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl cadence-input px-3.5 py-2.5 text-base sm:text-sm"
            />
          </div>
          <div>
            <label htmlFor="pref-tz" className="block text-xs font-medium text-[var(--c-ink-muted)] mb-1.5">
              IANA Timezone
            </label>
            <input
              id="pref-tz"
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="Asia/Kolkata"
              className="w-full min-h-[44px] rounded-xl cadence-input px-3.5 py-2.5 text-base sm:text-sm font-mono"
            />
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[var(--c-ink-muted)]">
            Scheduled workdays (off-days never break streaks)
          </span>
          <div className="grid grid-cols-7 gap-1.5 sm:flex sm:gap-2">
            {WORKDAY_BITS.map((d) => {
              const active = (workDays & d.bit) !== 0;
              return (
                <button
                  key={d.label}
                  type="button"
                  title={d.label}
                  onClick={() => toggleWorkDay(d.bit)}
                  className={`h-11 sm:w-11 sm:h-11 rounded-xl border text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[var(--c-accent)] border-[var(--c-accent)] text-white shadow-xs'
                      : 'bg-[var(--c-surface-soft)] border-[var(--c-border)] text-[var(--c-ink-soft)] hover:border-[var(--c-accent-border)]'
                  }`}
                >
                  {d.short}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pref-focus" className="block text-xs font-medium text-[var(--c-ink-muted)] mb-1.5">
              Default focus length (min)
            </label>
            <input
              id="pref-focus"
              type="number"
              min={5}
              max={120}
              value={defaultFocusMin}
              onChange={(e) => setDefaultFocusMin(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl cadence-input px-3.5 py-2.5 text-base sm:text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="pref-break" className="block text-xs font-medium text-[var(--c-ink-muted)] mb-1.5">
              Default break length (min)
            </label>
            <input
              id="pref-break"
              type="number"
              min={1}
              max={60}
              value={defaultBreakMin}
              onChange={(e) => setDefaultBreakMin(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl cadence-input px-3.5 py-2.5 text-base sm:text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-[var(--c-border)]">
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saveMutation.isPending ? 'Saving…' : 'Save preferences'}
          </button>
        </div>
      </motion.form>

      {/* Sound & Notification Preferences */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08 }}
        className="cadence-card p-5 sm:p-8 space-y-5"
      >
        <div className="flex items-center gap-2 text-base font-bold text-[var(--c-ink)]">
          <Volume2 className="w-4 h-4 text-[#22C55E]" />
          Sound &amp; gentle alerts
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-[var(--c-ink)]">Completion chimes</div>
            <div className="text-xs text-[var(--c-ink-soft)]">Warm synthesized marimba chime when a focus block ends.</div>
          </div>
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
              soundEnabled ? 'bg-[#22C55E]' : 'bg-[var(--c-border-strong)]'
            }`}
            aria-label="Toggle chimes"
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                soundEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-[var(--c-ink-muted)]">
            <span>Chime volume</span>
            <span className="font-mono tabular-nums">{Math.round(soundVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={0.6}
            step={0.01}
            value={soundVolume}
            onChange={(e) => setSoundVolume(Number(e.target.value))}
            className="w-full h-8 accent-[#22C55E]"
          />
          <div className="grid grid-cols-3 sm:flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => playStartChime(soundVolume)}
              className="min-h-[40px] rounded-xl bg-[var(--c-surface-soft)] hover:bg-[var(--c-accent-soft)] border border-[var(--c-border)] px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium text-[var(--c-ink)] transition-colors whitespace-nowrap"
            >
              Start
            </button>
            <button
              type="button"
              onClick={() => playFocusCompleteChime(soundVolume)}
              className="min-h-[40px] rounded-xl bg-[var(--c-accent-soft)] hover:brightness-110 border border-[var(--c-accent-border)] px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[var(--c-accent-text)] transition-all whitespace-nowrap"
            >
              Complete
            </button>
            <button
              type="button"
              onClick={() => playStandupSuccessChime(soundVolume)}
              className="min-h-[40px] rounded-xl bg-[var(--c-sun-soft)] hover:brightness-95 border border-[var(--c-sun-border)] px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[var(--c-sun-text)] transition-all whitespace-nowrap"
            >
              Standup
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--c-border)] flex items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <Bell className="w-4 h-4 text-[#FACC15] mt-0.5" />
            <div>
              <div className="text-sm font-medium text-[var(--c-ink)]">Browser notifications</div>
              <div className="text-xs text-[var(--c-ink-soft)]">Show a calm desktop banner when a timer completes in the background.</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleBrowserAlertsToggle}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
              browserAlertsEnabled ? 'bg-[#FACC15]' : 'bg-[var(--c-border-strong)]'
            }`}
            aria-label="Toggle browser notifications"
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                browserAlertsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </motion.section>
    </div>
  );
}
