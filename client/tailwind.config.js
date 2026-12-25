/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f4f1e8',
        'paper-deep': '#ebe7dc',
        'paper-line': '#d5d0c3',
        ink: '#252a25',
        muted: '#73746b',
        line: '#d8d4c9',
        forest: '#354a3c',
        'forest-line': '#bfccba',
        clay: '#a65e43',
        'clay-line': '#ddc2b8',
        'clay-dark': '#914a37',
      },
      fontFamily: {
        sans: ['Arial', 'Helvetica', 'sans-serif'],
        display: ['Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
