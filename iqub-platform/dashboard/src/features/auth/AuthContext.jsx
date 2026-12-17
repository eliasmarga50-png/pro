import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearAccessToken,
  setAccessToken,
  setOnUnauthorized,
} from '../../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [mfaVerified, setMfaVerified] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  const startAuthenticatedSession = useCallback(({ accessToken, user: nextUser }) => {
    setAccessToken(accessToken);
    setToken(accessToken || null);
    setUser(nextUser || null);
    setMfaVerified(Boolean(nextUser?.mfaVerified));
    setSessionExpired(false);
  }, []);

  const markMfaVerified = useCallback(() => {
    setMfaVerified(true);
    setUser((prev) => (prev ? { ...prev, mfaVerified: true } : prev));
  }, []);

  const logout = useCallback(({ expired = false } = {}) => {
    clearAccessToken();
    setToken(null);
    setUser(null);
    setMfaVerified(false);
    setSessionExpired(expired);
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => {
      logout({ expired: true });
    });
    return () => setOnUnauthorized(null);
  }, [logout]);

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isAuthorizedAdmin = Boolean(token && isSuperAdmin && mfaVerified);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        mfaVerified,
        sessionExpired,
        isSuperAdmin,
        isAuthorizedAdmin,
        startAuthenticatedSession,
        markMfaVerified,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
