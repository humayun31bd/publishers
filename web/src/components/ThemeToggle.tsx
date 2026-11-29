'use client';
import { useEffect, useState } from 'react';

type Mode = 'light' | 'dark' | 'system';
const KEY = 'argg-theme';

export function applyTheme(mode: Mode) {
  const dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

/** Inline script for <head>: applies the saved theme before first paint (no flash). */
export const themeInitScript = `(function(){try{var m=localStorage.getItem('${KEY}')||'system';var d=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark')}catch(e){}})()`;

/** Cycles light → dark → system. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [mode, setMode] = useState<Mode>('system');
  useEffect(() => {
    const m = (localStorage.getItem(KEY) as Mode) || 'system';
    setMode(m);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => { if ((localStorage.getItem(KEY) || 'system') === 'system') applyTheme('system'); };
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const next = () => {
    const n: Mode = mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light';
    localStorage.setItem(KEY, n); setMode(n); applyTheme(n);
  };
  const icon = mode === 'light' ? '☀️' : mode === 'dark' ? '🌙' : '🖥️';
  return (
    <button type="button" onClick={next} title={`Theme: ${mode} (click to change)`} aria-label={`Theme: ${mode}`} className={`rounded-lg px-2 py-1 text-base hover:bg-black/5 dark:hover:bg-white/10 ${className}`}>
      {icon}
    </button>
  );
}
