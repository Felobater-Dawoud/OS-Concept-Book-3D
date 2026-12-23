/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        graphite: {
          950: '#050505',
          900: '#0A0A0A',
          850: '#101010',
          800: '#141414',
          750: '#1A1A1A',
          700: '#222222',
          600: '#2E2E2E',
        },
        ink: {
          primary: '#FAFAFA',
          secondary: '#A1A1AA',
          muted: '#71717A',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      keyframes: {
        shake: {
          '0%,100%': { transform: 'translateX(0)' },
          '20%,60%': { transform: 'translateX(-3px)' },
          '40%,80%': { transform: 'translateX(3px)' },
        },
      },
      animation: {
        shake: 'shake .36s ease-in-out',
      },
    },
  },
  plugins: [],
};
