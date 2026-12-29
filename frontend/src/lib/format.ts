export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMinutesCompact(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0m';
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatHourWindow(hour: number | null): string {
  if (hour === null || hour < 0 || hour > 23) return 'Not yet set';
  const formatSingle = (h: number): string => {
    const normalized = h % 24;
    const suffix = normalized >= 12 ? 'PM' : 'AM';
    const h12 = normalized % 12 === 0 ? 12 : normalized % 12;
    return `${h12} ${suffix}`;
  };
  return `${formatSingle(hour)} – ${formatSingle(hour + 1)}`;
}

export function getGreeting(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return 'Quiet night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return (parts[0] ?? '?').slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatWeekdayShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short' });
}

export function subtractOneDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function todayLocalIso(): string {
  const dt = new Date();
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function formatTimeClock(isoInstant: string | null): string {
  if (!isoInstant) return '';
  try {
    return new Date(isoInstant).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const WORKDAY_BITS: ReadonlyArray<{ label: string; short: string; bit: number }> = [
  { label: 'Monday', short: 'M', bit: 1 },
  { label: 'Tuesday', short: 'T', bit: 2 },
  { label: 'Wednesday', short: 'W', bit: 4 },
  { label: 'Thursday', short: 'T', bit: 8 },
  { label: 'Friday', short: 'F', bit: 16 },
  { label: 'Saturday', short: 'S', bit: 32 },
  { label: 'Sunday', short: 'S', bit: 64 },
];
