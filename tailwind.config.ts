import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#1B1F3B', 2: '#26307A' },
        ivory: '#FBF8F1',
        brand: { blue: '#26307A', saffron: '#B45309', orange: '#C2621A', green: '#2F7D4F', red: '#B3261E', amber: '#B7791F', gold: '#8A6A2F' },
        bg: '#F6F1E6',
        card: '#FFFDF8',
        line: '#E7E1D2',
        muted: { DEFAULT: '#6B6878', foreground: '#6B6878' },
      },
      borderRadius: { card: '16px' },
      fontFamily: { sans: ['var(--font-inter)', 'system-ui', 'sans-serif'], display: ['var(--font-fraunces)', 'Georgia', 'serif'] },
      fontSize: { title: ['24px', { lineHeight: '30px', fontWeight: '600' }] },
      keyframes: {
        'pop-in': { '0%': { opacity: '0', transform: 'scale(.96) translateY(6px)' }, '100%': { opacity: '1', transform: 'scale(1) translateY(0)' } },
        'pulse-ring': { '0%': { boxShadow: '0 0 0 0 rgba(180,83,9,.45)' }, '100%': { boxShadow: '0 0 0 14px rgba(180,83,9,0)' } },
        'slide-in-right': { '0%': { transform: 'translateX(100%)' }, '100%': { transform: 'translateX(0)' } },
      },
      animation: {
        'pop-in': 'pop-in .28s cubic-bezier(.2,.8,.2,1)',
        'pulse-ring': 'pulse-ring 1.4s ease-out infinite',
        'slide-in-right': 'slide-in-right .25s ease-out',
      },
    },
  },
  plugins: [animate],
};
export default config;
