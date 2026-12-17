import { createContext, useContext, useState, useEffect } from 'react';

/**
 * THEME CONFIGURATION
 * Peacock teal surfaces with a marigold secondary accent.
 * The home page mirrors these values in HomePage.css.
 */

export const themes = {
    dark: {
        name: 'dark',
        // Backgrounds
        bgPrimary: '#07191d',
        bgSecondary: '#0b2126',
        bgTertiary: '#143740',
        bgCard: 'rgba(14, 40, 46, 0.85)',
        bgCardHover: 'rgba(20, 55, 64, 0.85)',
        bgInput: 'rgba(255, 255, 255, 0.05)',

        // Text
        textPrimary: '#eaf4f2',
        textSecondary: '#a9c0bf',
        textMuted: '#7f9a99',
        textInverse: '#07191d',

        // Borders
        border: 'rgba(190, 225, 222, 0.16)',
        borderHover: 'rgba(190, 225, 222, 0.3)',

        // Accents (solid colors only)
        accentPrimary: '#2bb3a9',
        accentSecondary: '#f5b041',

        // Status colors
        success: '#22c55e',
        successBg: 'rgba(34, 197, 94, 0.2)',
        warning: '#f59e0b',
        warningBg: 'rgba(245, 158, 11, 0.2)',
        error: '#ef4444',
        errorBg: 'rgba(239, 68, 68, 0.2)',
        info: '#2bb3a9',
        infoBg: 'rgba(43, 179, 169, 0.2)',

        // Shadows
        shadow: '0 4px 6px -1px rgba(0, 0, 0, 0.3)',
        shadowLg: '0 10px 15px -3px rgba(0, 0, 0, 0.4)',
        glow: '0 0 30px rgba(43, 179, 169, 0.25)',
    },

    light: {
        name: 'light',
        // Backgrounds
        bgPrimary: '#eef6f4',
        bgSecondary: '#e3efed',
        bgTertiary: '#ffffff',
        bgCard: '#ffffff',
        bgCardHover: '#f7fbfa',
        bgInput: '#f1f7f6',

        // Text
        textPrimary: '#0c2a2f',
        textSecondary: '#456061',
        textMuted: '#5f7978',
        textInverse: '#ffffff',

        // Borders
        border: '#cfe0de',
        borderHover: '#b2cac7',

        // Accents (solid colors only, darker for light mode)
        accentPrimary: '#0b7a78',
        accentSecondary: '#b36b00',

        // Status colors
        success: '#16a34a',
        successBg: 'rgba(22, 163, 74, 0.15)',
        warning: '#d97706',
        warningBg: 'rgba(217, 119, 6, 0.15)',
        error: '#dc2626',
        errorBg: 'rgba(220, 38, 38, 0.15)',
        info: '#0b7a78',
        infoBg: 'rgba(11, 122, 120, 0.14)',

        // Shadows
        shadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        shadowLg: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
        glow: '0 0 30px rgba(11, 122, 120, 0.18)',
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
