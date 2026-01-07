/**
 * Simple logger utility that only logs in development mode.
 * In production, logs are suppressed to improve performance.
 */

const isDev = import.meta.env.DEV;

export const logger = {
  log: (...args) => {
    if (isDev) console.log(...args);
  },
  warn: (...args) => {
    if (isDev) console.warn(...args);
  },
  error: (...args) => {
    // Always log errors, even in production
    console.error(...args);
  },
  debug: (...args) => {
    if (isDev) console.debug(...args);
  },
  // Tagged logging for specific modules
  module: (name) => ({
    log: (...args) => {
      if (isDev) console.log(`[${name}]`, ...args);
    },
    warn: (...args) => {
      if (isDev) console.warn(`[${name}]`, ...args);
    },
    error: (...args) => {
      console.error(`[${name}]`, ...args);
    },
  }),
};

export default logger;
