/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                primary: {
                    DEFAULT: '#F97316', // Orange-500
                    hover: '#EA580C',   // Orange-600
                },
                dark: {
                    bg: '#1c1917',      // Warm grey/dark stone (Stone-900)
                    surface: '#292524', // Warm grey surface (Stone-800)
                    card: '#2f2b28',    // (Custom warm dark)
                },
                warm: {
                    veil: '#FFFAF5',    // Warm cream (Orange-50 ish)
                    haze: '#FFF7ED',    // Orange-50
                    winter: '#FFEDD5',  // Orange-100
                    dust: '#FED7AA',    // Orange-200
                },
                accent: {
                    success: '#10B981', // Emerald-500
                    error: '#EF4444',   // Red-500
                    warning: '#F59E0B', // Amber-500
                }
            },
            fontFamily: {
                sans: [
                    '-apple-system',
                    'BlinkMacSystemFont',
                    'SF Pro Display',
                    'SF Pro Text',
                    'Segoe UI',
                    'Roboto',
                    'Helvetica Neue',
                    'Arial',
                    'sans-serif'
                ],
                display: ['Lexend', 'sans-serif'],
            },
            boxShadow: {
                'glow': '0 0 20px rgba(249, 115, 22, 0.15)', // Orange glow
                'glow-hover': '0 0 30px rgba(249, 115, 22, 0.3)',
            },
            animation: {
                'fade-in': 'fadeIn 0.5s ease-out forwards',
                'fade-in-up': 'fadeInUp 0.6s ease-out forwards',
                'slide-in-right': 'slideInRight 0.5s ease-out forwards',
                'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'float': 'float 6s ease-in-out infinite',
                'shimmer': 'shimmer 2s linear infinite',
                'scale-in': 'scaleIn 0.2s ease-out forwards',
            },
            keyframes: {
                fadeIn: {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' },
                },
                fadeInUp: {
                    '0%': { opacity: '0', transform: 'translateY(20px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                slideInRight: {
                    '0%': { opacity: '0', transform: 'translateX(-20px)' },
                    '100%': { opacity: '1', transform: 'translateX(0)' },
                },
                float: {
                    '0%, 100%': { transform: 'translateY(0)' },
                    '50%': { transform: 'translateY(-10px)' },
                },
                shimmer: {
                    '0%': { backgroundPosition: '-200% 0' },
                    '100%': { backgroundPosition: '200% 0' },
                },
                scaleIn: {
                    '0%': { transform: 'scale(0.95)', opacity: '0' },
                    '100%': { transform: 'scale(1)', opacity: '1' },
                }
            },
        },
    },
    plugins: [],
}
