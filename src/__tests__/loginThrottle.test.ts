import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearLoginAttempts,
  getLoginThrottleState,
  recordFailedLoginAttempt,
} from '@/features/auth/utils/loginThrottle';

function createStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

describe('Login Throttle (protection UX anti-bruteforce)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-24T10:00:00Z'));
    vi.stubGlobal('window', { localStorage: createStorageMock() });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('bloque temporairement après 5 échecs consécutifs', () => {
    for (let i = 1; i <= 4; i += 1) {
      const state = recordFailedLoginAttempt();
      expect(state.isLocked).toBe(false);
      expect(state.attemptsRemaining).toBe(5 - i);
    }

    const fifth = recordFailedLoginAttempt();
    expect(fifth.isLocked).toBe(true);
    expect(fifth.attemptsRemaining).toBe(0);

    const status = getLoginThrottleState();
    expect(status.isLocked).toBe(true);
    expect(status.remainingSeconds).toBe(15 * 60);
  });

  it('déverrouille automatiquement après expiration de la fenêtre de 15 min', () => {
    for (let i = 0; i < 5; i += 1) recordFailedLoginAttempt();
    expect(getLoginThrottleState().isLocked).toBe(true);

    vi.advanceTimersByTime(15 * 60 * 1000 + 1000);
    const unlocked = getLoginThrottleState();
    expect(unlocked.isLocked).toBe(false);
    expect(unlocked.attemptsCount).toBe(0);
  });

  it('réinitialise le compteur après connexion réussie', () => {
    recordFailedLoginAttempt();
    recordFailedLoginAttempt();
    clearLoginAttempts();
    expect(getLoginThrottleState().attemptsCount).toBe(0);
    expect(getLoginThrottleState().isLocked).toBe(false);
  });
});

