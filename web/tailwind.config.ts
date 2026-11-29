import type { Config } from 'tailwindcss';

export default {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: '#0f5132', light: '#198754', gold: '#c9a227' } },
      fontFamily: { serif: ['Georgia', 'Noto Serif Bengali', 'serif'] },
    },
  },
  plugins: [],
} satisfies Config;
