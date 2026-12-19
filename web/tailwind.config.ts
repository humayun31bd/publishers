import type { Config } from 'tailwindcss';

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Colours come from CSS variables so admins can re-theme the site at /admin/site.
      colors: {
        brand: { DEFAULT: v('brand'), light: '#198754', gold: v('gold') },
        ink: v('ink'),
        gold: v('gold'),
        paper: v('paper'),
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', '"Noto Serif Bengali"', 'Georgia', 'serif'],
        sans: ['Inter', '"Hind Siliguri"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        luxe: '0 30px 60px -20px rgb(11 18 32 / .35), 0 0 0 1px rgb(201 162 39 / .12)',
      },
      letterSpacing: { luxe: '.32em' },
    },
  },
  plugins: [],
} satisfies Config;
