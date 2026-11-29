/** @type {import('tailwindcss').Config} */
// Design tokens: pen-blue ink on cool paper, with a highlighter-yellow accent.
export default {
  darkMode: 'class', // dark theme is on when <html> has class="dark"
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // These four read CSS variables (see index.css) so they change in dark mode
        paper: 'rgb(var(--paper) / <alpha-value>)', // page background
        ink: 'rgb(var(--ink) / <alpha-value>)', // normal text
        surface: 'rgb(var(--surface) / <alpha-value>)', // cards and form panels
        rule: 'rgb(var(--rule) / <alpha-value>)', // thin dividing lines
        night: '#121B33', // always-dark text, for use on bright yellow or white
        mark: '#FFD84D', // highlighter yellow: selection and current item
        // Replaces Tailwind's indigo so every existing indigo class becomes pen blue
        indigo: {
          50: '#EEF1FD',
          100: '#DCE3FB',
          200: '#B9C5F7',
          300: '#8FA1F0',
          400: '#5F78E4',
          500: '#3E58D8',
          600: '#2740C9',
          700: '#1F34A6',
          800: '#1B2B82',
          900: '#16225F',
        },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'], // headings and big numbers
        sans: ['"Public Sans"', 'system-ui', 'sans-serif'], // body, like a printed form
      },
    },
  },
  plugins: [],
};
