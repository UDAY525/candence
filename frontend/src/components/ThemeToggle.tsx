import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useUiStore } from '../stores/uiStore';

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className = '' }: ThemeToggleProps) {
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';

  return (
    <motion.button
      whileTap={{ scale: 0.92 }}
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`p-2 rounded-xl border border-[var(--c-border)] bg-[var(--c-surface)] hover:bg-[var(--c-surface-soft)] text-[var(--c-ink-muted)] hover:text-[var(--c-ink)] transition-colors ${className}`}
    >
      <motion.span
        key={theme}
        initial={{ rotate: -25, opacity: 0 }}
        animate={{ rotate: 0, opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="flex items-center justify-center"
      >
        {isDark ? (
          <Sun className="w-4 h-4 text-[#FACC15]" />
        ) : (
          <Moon className="w-4 h-4 text-[#15803D]" />
        )}
      </motion.span>
    </motion.button>
  );
}
