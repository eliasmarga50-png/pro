import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { KYC_STATUSES } from '../../config/constants';
import { clearSession, restoreSession } from '../../services/authService';
import { setStoredSession } from '../../services/storageService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = restoreSession();
    return stored ? stored.user : null;
  });
  const [pendingPhone, setPendingPhone] = useState('');
  const [otpCooldownUntil, setOtpCooldownUntil] = useState(0);

  const completeLogin = useCallback((nextUser) => {
    setUser(nextUser);
    setStoredSession({ user: nextUser });
    setPendingPhone('');
    setOtpCooldownUntil(0);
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

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    setPendingPhone('');
    setOtpCooldownUntil(0);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      pendingPhone,
      setPendingPhone,
      otpCooldownUntil,
      setOtpCooldownUntil,
      completeLogin,
      updateKycStatus,
      logout,
    }),
    [user, pendingPhone, otpCooldownUntil, completeLogin, updateKycStatus, logout]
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
