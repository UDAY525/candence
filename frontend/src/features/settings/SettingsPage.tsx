import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Bell, Save, Volume2 } from 'lucide-react';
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
      return next === 0 ? prev : next; // keep at least 1 workday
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
        <h1 className="text-2xl font-semibold tracking-tight text-[#14261C]">Preferences</h1>
        <p className="text-sm text-[#53685A] mt-0.5">
          Tune your workday schedule, default focus rhythm, and calm audio chimes.
        </p>
      </div>

      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={handleSubmit}
        className="cadence-card p-6 sm:p-8 space-y-6"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pref-name" className="block text-xs font-medium text-[#53685A] mb-1.5">
              Display name
            </label>
            <input
              id="pref-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5DA] bg-[#FAFAF6] px-3.5 py-2.5 text-sm text-[#14261C] focus:outline-none focus:border-[#16A34A] focus:ring-4 focus:ring-[#DCFCE7]"
            />
          </div>
          <div>
            <label htmlFor="pref-tz" className="block text-xs font-medium text-[#53685A] mb-1.5">
              IANA Timezone
            </label>
            <input
              id="pref-tz"
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="Asia/Kolkata"
              className="w-full rounded-xl border border-[#DCE5DA] bg-[#FAFAF6] px-3.5 py-2.5 text-sm font-mono text-[#14261C] focus:outline-none focus:border-[#16A34A] focus:ring-4 focus:ring-[#DCFCE7]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#53685A]">
            Scheduled workdays (off-days never break streaks)
          </span>
          <div className="flex flex-wrap gap-2">
            {WORKDAY_BITS.map((d) => {
              const active = (workDays & d.bit) !== 0;
              return (
                <button
                  key={d.label}
                  type="button"
                  title={d.label}
                  onClick={() => toggleWorkDay(d.bit)}
                  className={`w-10 h-10 rounded-xl border text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#15803D] border-[#15803D] text-white shadow-xs'
                      : 'bg-[#FAFAF6] border-[#DCE5DA] text-[#7B8E80] hover:border-[#86EFAC]'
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
            <label htmlFor="pref-focus" className="block text-xs font-medium text-[#53685A] mb-1.5">
              Default focus length (min)
            </label>
            <input
              id="pref-focus"
              type="number"
              min={5}
              max={120}
              value={defaultFocusMin}
              onChange={(e) => setDefaultFocusMin(Number(e.target.value))}
              className="w-full rounded-xl border border-[#DCE5DA] bg-[#FAFAF6] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#14261C] focus:outline-none focus:border-[#16A34A]"
            />
          </div>
          <div>
            <label htmlFor="pref-break" className="block text-xs font-medium text-[#53685A] mb-1.5">
              Default break length (min)
            </label>
            <input
              id="pref-break"
              type="number"
              min={1}
              max={60}
              value={defaultBreakMin}
              onChange={(e) => setDefaultBreakMin(Number(e.target.value))}
              className="w-full rounded-xl border border-[#DCE5DA] bg-[#FAFAF6] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#14261C] focus:outline-none focus:border-[#16A34A]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-[#EDF2EC]">
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] hover:bg-[#166534] px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60"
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
        transition={{ delay: 0.05 }}
        className="cadence-card p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-center gap-2 text-base font-semibold text-[#14261C]">
          <Volume2 className="w-4 h-4 text-[#15803D]" />
          Sound &amp; gentle alerts
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-[#14261C]">Completion chimes</div>
            <div className="text-xs text-[#7B8E80]">Warm synthesized marimba chime when a focus block ends.</div>
          </div>
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`w-12 h-7 rounded-full p-1 transition-colors ${
              soundEnabled ? 'bg-[#16A34A]' : 'bg-[#DCE5DA]'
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
          <div className="flex justify-between text-xs text-[#53685A]">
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
            className="w-full accent-[#15803D]"
          />
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => playStartChime(soundVolume)}
              className="rounded-xl bg-[#F3F7F2] hover:bg-[#DCFCE7] px-3 py-1.5 text-xs font-medium text-[#14261C] transition-colors"
            >
              Preview start
            </button>
            <button
              type="button"
              onClick={() => playFocusCompleteChime(soundVolume)}
              className="rounded-xl bg-[#DCFCE7] hover:bg-[#BBF7D0] px-3 py-1.5 text-xs font-medium text-[#14532D] transition-colors"
            >
              Preview complete
            </button>
            <button
              type="button"
              onClick={() => playStandupSuccessChime(soundVolume)}
              className="rounded-xl bg-[#FEF9C3] hover:bg-[#FEF08A] px-3 py-1.5 text-xs font-medium text-[#14261C] transition-colors"
            >
              Preview standup
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EDF2EC] flex items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <Bell className="w-4 h-4 text-[#CA8A04] mt-0.5" />
            <div>
              <div className="text-sm font-medium text-[#14261C]">Browser notifications</div>
              <div className="text-xs text-[#7B8E80]">Show a calm desktop banner when a timer completes in the background.</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleBrowserAlertsToggle}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
              browserAlertsEnabled ? 'bg-[#FACC15]' : 'bg-[#DCE5DA]'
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
