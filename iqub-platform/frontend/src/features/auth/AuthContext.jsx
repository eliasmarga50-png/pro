import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { KYC_STATUSES } from '../../config/constants';
import {
  clearSession,
  getAccessToken,
  logoutSession,
  refreshSession,
  restoreSession,
} from '../../services/authService';
import { setStoredSession } from '../../services/storageService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = restoreSession();
    return stored ? stored.user : null;
  });
  const [pendingPhone, setPendingPhone] = useState('');
  const [pendingFullName, setPendingFullName] = useState('');
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [otpCooldownUntil, setOtpCooldownUntil] = useState(0);
  const [sessionExpired, setSessionExpired] = useState(false);

  // Silently refresh the in-memory JWT access token on reload when a user profile exists.
  useEffect(() => {
    let active = true;
    const stored = restoreSession();
    if (!stored || !stored.user || getAccessToken()) {
      return undefined;
    }

    refreshSession()
      .then((result) => {
        if (active && result && result.user) {
          setUser(result.user);
          setSessionExpired(false);
        }
      })
      .catch((err) => {
        if (active && err && err.status === 401) {
          clearSession();
          setUser(null);
          setSessionExpired(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const beginOtpFlow = useCallback(({ phoneNumber, mode = 'login', fullName = '' }) => {
    setPendingPhone(phoneNumber);
    setAuthMode(mode);
    setPendingFullName(mode === 'register' ? String(fullName || '').trim() : '');
    setSessionExpired(false);
  }, []);

  const completeLogin = useCallback((nextUser) => {
    setUser(nextUser);
    setStoredSession({ user: nextUser });
    setPendingPhone('');
    setPendingFullName('');
    setAuthMode('login');
    setOtpCooldownUntil(0);
    setSessionExpired(false);
  }, []);

  const updateKycStatus = useCallback((kycStatus, extras = {}) => {
    setUser((prev) => {
      if (!prev) {
        return prev;
      }
      const updated = {
        ...prev,
        kycStatus: kycStatus || prev.kycStatus || KYC_STATUSES.NONE,
        ...extras,
      };
      setStoredSession({ user: updated });
      return updated;
    });
  }, []);

  const logout = useCallback(async () => {
    await logoutSession();
    setUser(null);
    setPendingPhone('');
    setPendingFullName('');
    setAuthMode('login');
    setOtpCooldownUntil(0);
    setSessionExpired(false);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      pendingPhone,
      setPendingPhone,
      pendingFullName,
      authMode,
      sessionExpired,
      beginOtpFlow,
      otpCooldownUntil,
      setOtpCooldownUntil,
      completeLogin,
      updateKycStatus,
      logout,
    }),
    [
      user,
      pendingPhone,
      pendingFullName,
      authMode,
      sessionExpired,
      beginOtpFlow,
      otpCooldownUntil,
      completeLogin,
      updateKycStatus,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
