/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef3ff',
          100: '#dbe6ff',
          200: '#bcd0ff',
          300: '#8fb1ff',
          400: '#5b87ff',
          500: '#3661f5',
          600: '#2347db',
          700: '#1c37b0',
          800: '#182e8a',
          900: '#122258',
          950: '#0a1435',
        },
        ink: {
          900: '#05070d',
          800: '#0b1020',
          700: '#111827',
        },
        gold: {
          300: '#f2d68a',
          400: '#e8c266',
          500: '#d4af37',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Sora', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px -12px rgba(10, 20, 53, 0.18)',
        card: '0 18px 45px -22px rgba(10, 20, 53, 0.35)',
        glow: '0 0 0 1px rgba(54, 97, 245, 0.18), 0 20px 60px -25px rgba(54, 97, 245, 0.55)',
      },
      backgroundImage: {
        'hero-mesh':
          'radial-gradient(900px 420px at 12% -10%, rgba(54,97,245,0.35), transparent 60%), radial-gradient(700px 400px at 92% 8%, rgba(212,175,55,0.22), transparent 62%), linear-gradient(135deg, #0a1435 0%, #122258 45%, #0b1020 100%)',
        'gold-sheen': 'linear-gradient(120deg, #f2d68a 0%, #d4af37 45%, #b8912b 100%)',
        'navy-sheen': 'linear-gradient(135deg, #2347db 0%, #122258 60%, #0a1435 100%)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-500px 0' },
          '100%': { backgroundPosition: '500px 0' },
        },
        float: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'marquee-x': {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.6s cubic-bezier(0.16, 1, 0.3, 1) both',
        shimmer: 'shimmer 1.6s linear infinite',
        float: 'float 6s ease-in-out infinite',
        'marquee-x': 'marquee-x 26s linear infinite',
      },
    },
  },
  plugins: [],
};
