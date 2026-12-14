import { createSignal } from 'solid-js';

// Color themes with primary, gradient, and glow values
export const ACCENT_COLORS = {
  blue: {
    id: 'blue',
    name: 'Royal Blue',
    primary: '#2563eb',
    gradient: 'from-blue-600 to-indigo-600',
    ring: 'ring-blue-500',
    badge: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
    previewHex: '#2563eb'
  },
  indigo: {
    id: 'indigo',
    name: 'Electric Indigo',
    primary: '#4f46e5',
    gradient: 'from-indigo-600 to-violet-600',
    ring: 'ring-indigo-500',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
    previewHex: '#4f46e5'
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Green',
    primary: '#059669',
    gradient: 'from-emerald-600 to-teal-600',
    ring: 'ring-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    previewHex: '#059669'
  },
  violet: {
    id: 'violet',
    name: 'Royal Violet',
    primary: '#7c3aed',
    gradient: 'from-violet-600 to-purple-600',
    ring: 'ring-violet-500',
    badge: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800',
    previewHex: '#7c3aed'
  },
  rose: {
    id: 'rose',
    name: 'Crimson Rose',
    primary: '#e11d48',
    gradient: 'from-rose-600 to-pink-600',
    ring: 'ring-rose-500',
    badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    previewHex: '#e11d48'
  },
  amber: {
    id: 'amber',
    name: 'Golden Amber',
    primary: '#d97706',
    gradient: 'from-amber-500 to-orange-600',
    ring: 'ring-amber-500',
    badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    previewHex: '#d97706'
  }
};

const initialMode = typeof window !== 'undefined'
  ? (localStorage.getItem('adminThemeMode') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  : 'light';

const initialAccent = typeof window !== 'undefined'
  ? (localStorage.getItem('adminAccentColor') || 'blue')
  : 'blue';

export const [themeMode, setThemeModeSignal] = createSignal(initialMode);
export const [accentColor, setAccentColorSignal] = createSignal(initialAccent);

// Apply classes & attributes to document element
const applyDomTheme = (mode, accent) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const selected = ACCENT_COLORS[accent] || ACCENT_COLORS.blue;
  root.style.setProperty('--theme-primary', selected.primary);
};

// Initialize immediately on load
if (typeof window !== 'undefined') {
  applyDomTheme(initialMode, initialAccent);
}

export const toggleThemeMode = () => {
  const next = themeMode() === 'dark' ? 'light' : 'dark';
  setThemeModeSignal(next);
  if (typeof window !== 'undefined') {
    localStorage.setItem('adminThemeMode', next);
    applyDomTheme(next, accentColor());
  }
  return next;
};

export const setAccentColor = (colorId) => {
  if (!ACCENT_COLORS[colorId]) return;
  setAccentColorSignal(colorId);
  if (typeof window !== 'undefined') {
    localStorage.setItem('adminAccentColor', colorId);
    applyDomTheme(themeMode(), colorId);
  }
};
