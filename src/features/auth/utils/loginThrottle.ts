/**
 * Limitation côté client des tentatives de connexion répétées (défense UX en profondeur).
 * La limitation réelle reste appliquée par Supabase Auth et les Edge Functions.
 */

const STORAGE_KEY = 'studio-photostar-login-attempts';
const MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

interface AttemptRecord {
  count: number;
  lockedUntil: number | null;
  lastAttemptAt: number;
}

function readRecord(): AttemptRecord {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { count: 0, lockedUntil: null, lastAttemptAt: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<AttemptRecord>;
    return {
      count: typeof parsed.count === 'number' ? parsed.count : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : null,
      lastAttemptAt: typeof parsed.lastAttemptAt === 'number' ? parsed.lastAttemptAt : 0,
    };
  } catch {
    return { count: 0, lockedUntil: null, lastAttemptAt: 0 };
  }
}

function writeRecord(record: AttemptRecord): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Stockage indisponible (navigation privée stricte) : ignoré silencieusement
  }
}

export function getLoginThrottleState(): {
  isLocked: boolean;
  remainingSeconds: number;
  attemptsCount: number;
} {
  const record = readRecord();
  const now = Date.now();

  if (record.lockedUntil && record.lockedUntil > now) {
    return {
      isLocked: true,
      remainingSeconds: Math.ceil((record.lockedUntil - now) / 1000),
      attemptsCount: record.count,
    };
  }

  if (record.lockedUntil && record.lockedUntil <= now) {
    writeRecord({ count: 0, lockedUntil: null, lastAttemptAt: 0 });
    return { isLocked: false, remainingSeconds: 0, attemptsCount: 0 };
  }

  return {
    isLocked: false,
    remainingSeconds: 0,
    attemptsCount: record.count,
  };
}

export function recordFailedLoginAttempt(): {
  isLocked: boolean;
  remainingSeconds: number;
  attemptsRemaining: number;
} {
  const now = Date.now();
  const current = readRecord();
  const expiredWindow = now - current.lastAttemptAt > LOCKOUT_WINDOW_MS;
  const nextCount = expiredWindow ? 1 : current.count + 1;
  const shouldLock = nextCount >= MAX_ATTEMPTS;
  const lockedUntil = shouldLock ? now + LOCKOUT_WINDOW_MS : null;

  writeRecord({
    count: nextCount,
    lockedUntil,
    lastAttemptAt: now,
  });

  return {
    isLocked: shouldLock,
    remainingSeconds: shouldLock ? Math.ceil(LOCKOUT_WINDOW_MS / 1000) : 0,
    attemptsRemaining: Math.max(0, MAX_ATTEMPTS - nextCount),
  };
}

export function clearLoginAttempts(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignoré
  }
}

