const LOCALE_STORAGE_KEY = 'iqub_fe_locale';
const SESSION_STORAGE_KEY = 'iqub_fe_session';

/**
 * Stores only non-sensitive UI preferences (never tokens, PII, or secrets).
 */
export function getStoredLocale() {
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredLocale(locale) {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage quota / privacy mode errors cleanly.
  }
}

/**
 * Stores only non-sensitive user profile metadata for page-reload continuity.
 * Short-lived JWT access tokens stay in memory only, paired with the backend's
 * 7-day httpOnly refresh cookie (System Design Section 8.1).
 * Never persists raw access/refresh tokens or KYC document data.
 */
export function getStoredSession() {
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.user) {
      return null;
    }
    return {
      user: sanitizeUserProfile(parsed.user),
    };
  } catch {
    return null;
  }
}

function sanitizeUserProfile(user) {
  if (!user || typeof user !== 'object') {
    return null;
  }

  return {
    id: user.id || null,
    fullName: user.fullName || '',
    phoneMasked: user.phoneMasked || '',
    platformRole: user.platformRole || 'USER',
    groupRole: user.groupRole || 'MEMBER',
    kycStatus: user.kycStatus || 'NONE',
    kycRejectionReason: user.kycRejectionReason || '',
  };
}

export function setStoredSession(session) {
  try {
    if (!session || !session.user) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    const safeSession = { user: sanitizeUserProfile(session.user) };
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(safeSession));
  } catch {
    // Ignore storage quota / privacy mode errors cleanly.
  }
}

export function clearStoredSession() {
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly.
  }
}
