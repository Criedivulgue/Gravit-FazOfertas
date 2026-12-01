import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#E1306C',
          yellow: '#FCAF45',
          red: '#FD1D1D',
          purple: '#833AB4',
        },
        surface: {
          light: '#FAFAFA',
          card: '#FFFFFF',
          dark: '#09090B',
        },
        borderSubtle: {
          light: '#DBDBDB',
          dark: '#262626',
        },
      },
      backgroundImage: {
        'instagram-gradient':
          'linear-gradient(45deg, #FCAF45, #FD1D1D, #E1306C, #833AB4)',
      },
      fontFamily: {
        sans: ['var(--font-jakarta)', 'var(--font-inter)', 'sans-serif'],
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
