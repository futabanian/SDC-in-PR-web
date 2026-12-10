/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // SDC#2 キービジュアルのパレット（明るい順）
        sdc: {
          1: '#99EBFF',
          2: '#4DDBFF',
          3: '#00CCFF',
          4: '#008FB3',
          5: '#005266',
          6: '#00141A',
          pink: '#FF99EB',
          paper: '#F0EFED',
          gold: '#F5A623',
        },
      },
      fontFamily: {
        // 見出し: 源暎ぬるゴシック EB のサブセット（src/index.css の @font-face）
        title: ['"SDC Title"', 'sans-serif'],
        // 本文: Rounded M+ 2m のサブセット
        body: ['"SDC Body"', 'sans-serif'],
        mono: ['"Roboto Mono"', 'ui-monospace', 'monospace'],
        label: ['"IBM Plex Mono"', '"SDC Body"', 'monospace'],
      },
    },
  },
  plugins: [],
};
