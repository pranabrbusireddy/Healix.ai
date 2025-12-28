import { createContext, useContext, useState, useEffect } from 'react';

/**
 * THEME CONFIGURATION
 * 
 * Light mode colors from user-provided palette:
 * - Polar Haze: #F5F7FD (backgrounds)
 * - Soft Winter: #FCFCF5 (cards)
 * - Arctic Veil: #FAFBFE (panels)
 * - Pale Custard: #FFFFF8 (highlights)
 * - Egg Shell: #FAFFFF (hover states)
 * - Blanc de Blanc: #F5F6F0 (borders)
 */

export const themes = {
    dark: {
        name: 'dark',
        // Backgrounds
        bgPrimary: '#000000',
        bgSecondary: '#09090b',
        bgTertiary: '#18181b',
        bgCard: 'rgba(24, 24, 27, 0.8)',
        bgCardHover: 'rgba(39, 39, 42, 0.8)',
        bgInput: 'rgba(255, 255, 255, 0.05)',

        // Text
        textPrimary: '#ffffff',
        textSecondary: '#a1a1aa',
        textMuted: '#71717a',
        textInverse: '#000000',

        // Borders
        border: 'rgba(255, 255, 255, 0.1)',
        borderHover: 'rgba(255, 255, 255, 0.2)',

        // Accents (solid colors only)
        accentPrimary: '#06b6d4', // cyan-500
        accentSecondary: '#14b8a6', // teal-500

        // Status colors
        success: '#22c55e',
        successBg: 'rgba(34, 197, 94, 0.2)',
        warning: '#f59e0b',
        warningBg: 'rgba(245, 158, 11, 0.2)',
        error: '#ef4444',
        errorBg: 'rgba(239, 68, 68, 0.2)',
        info: '#06b6d4',
        infoBg: 'rgba(6, 182, 212, 0.2)',

        // Shadows
        shadow: '0 4px 6px -1px rgba(0, 0, 0, 0.3)',
        shadowLg: '0 10px 15px -3px rgba(0, 0, 0, 0.4)',
        glow: '0 0 30px rgba(6, 182, 212, 0.3)',
    },

    light: {
        name: 'light',
        // Backgrounds - Using provided palette
        bgPrimary: '#FAFBFE',      // Arctic Veil
        bgSecondary: '#F5F7FD',    // Polar Haze
        bgTertiary: '#FFFFFF',
        bgCard: '#FCFCF5',         // Soft Winter
        bgCardHover: '#FFFFF8',    // Pale Custard
        bgInput: '#F5F6F0',        // Blanc de Blanc

        // Text
        textPrimary: '#18181b',
        textSecondary: '#52525b',
        textMuted: '#a1a1aa',
        textInverse: '#ffffff',

        // Borders
        border: '#e4e4e7',
        borderHover: '#d4d4d8',

        // Accents (solid colors only, darker for light mode)
        accentPrimary: '#0891b2', // cyan-600
        accentSecondary: '#0d9488', // teal-600

        // Status colors
        success: '#16a34a',
        successBg: 'rgba(22, 163, 74, 0.15)',
        warning: '#d97706',
        warningBg: 'rgba(217, 119, 6, 0.15)',
        error: '#dc2626',
        errorBg: 'rgba(220, 38, 38, 0.15)',
        info: '#0891b2',
        infoBg: 'rgba(8, 145, 178, 0.15)',

        // Shadows
        shadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        shadowLg: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
        glow: '0 0 30px rgba(8, 145, 178, 0.2)',
    }
};

const ThemeContext = createContext({
    theme: themes.dark,
    themeName: 'dark',
    toggleTheme: () => { },
    setTheme: () => { }
});

export function ThemeProvider({ children }) {
    const [themeName, setThemeName] = useState(() => {
        // Check localStorage or system preference
        const saved = localStorage.getItem('maya_theme');
        if (saved) return saved;

        // Check system preference
        if (window.matchMedia?.('(prefers-color-scheme: light)').matches) {
            return 'light';
        }
        return 'dark';
    });

    const theme = themes[themeName];

    useEffect(() => {
        localStorage.setItem('maya_theme', themeName);

        // Apply theme to document
        document.documentElement.setAttribute('data-theme', themeName);
        document.body.style.backgroundColor = theme.bgPrimary;
        document.body.style.color = theme.textPrimary;
    }, [themeName, theme]);

    const toggleTheme = () => {
        setThemeName(prev => prev === 'dark' ? 'light' : 'dark');
    };

    const setTheme = (name) => {
        if (themes[name]) {
            setThemeName(name);
        }
    };

    return (
        <ThemeContext.Provider value={{ theme, themeName, toggleTheme, setTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}

export default ThemeContext;
