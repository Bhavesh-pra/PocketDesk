/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Newsreader"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        obsidian: '#0A0B0E',
        graphite: '#13151B',
        'graphite-light': '#1B1E26',
        brass: {
          DEFAULT: '#E5A93C',
          hover: '#F0BA52',
          muted: '#B88324',
        },
        jade: {
          DEFAULT: '#2EC4B6',
          hover: '#45D4C6',
        },
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
