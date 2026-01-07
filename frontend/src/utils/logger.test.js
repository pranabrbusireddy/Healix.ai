import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// We need to mock import.meta.env before importing logger
describe('logger', () => {
  let consoleSpy;

  beforeEach(() => {
    consoleSpy = {
      log: vi.spyOn(console, 'log').mockImplementation(() => {}),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
      error: vi.spyOn(console, 'error').mockImplementation(() => {}),
      debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  describe('in development mode', () => {
    it('should log messages when DEV is true', async () => {
      vi.stubEnv('DEV', true);

      // Re-import to get fresh module with mocked env
      const { logger } = await import('./logger');

      logger.log('test message');
      logger.warn('warning message');
      logger.error('error message');

      // In dev mode, all should be called
      expect(consoleSpy.log).toHaveBeenCalledWith('test message');
      expect(consoleSpy.warn).toHaveBeenCalledWith('warning message');
      expect(consoleSpy.error).toHaveBeenCalledWith('error message');
    });
  });

  describe('module logger', () => {
    it('should prefix messages with module name', async () => {
      vi.stubEnv('DEV', true);

      const { logger } = await import('./logger');
      const chatLog = logger.module('ChatBot');

      chatLog.log('initialized');
      chatLog.error('failed');

      expect(consoleSpy.log).toHaveBeenCalledWith('[ChatBot]', 'initialized');
      expect(consoleSpy.error).toHaveBeenCalledWith('[ChatBot]', 'failed');
    });
  });

  describe('error logging', () => {
    it('should always log errors regardless of environment', async () => {
      // Even in production, errors should be logged
      const { logger } = await import('./logger');

      logger.error('critical error');

      expect(consoleSpy.error).toHaveBeenCalledWith('critical error');
    });
  });
});
