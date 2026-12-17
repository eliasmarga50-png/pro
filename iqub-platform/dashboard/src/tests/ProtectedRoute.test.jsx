import { useEffect, useState } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider, useAuth } from '../features/auth/AuthContext';
import ProtectedRoute from '../routes/ProtectedRoute';

function TestHarness({ session = null, initialPath = '/' }) {
  const { token, startAuthenticatedSession } = useAuth();
  const [ready, setReady] = useState(!session);

  useEffect(() => {
    if (session && !token) {
      startAuthenticatedSession(session);
      setReady(true);
    }
  }, [session, token, startAuthenticatedSession]);

  if (!ready) return null;

  return (
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/mfa" element={<div>MFA Page</div>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<div>Protected Admin Content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

function renderGuard({ session = null, initialPath = '/' } = {}) {
  return render(
    <AuthProvider>
      <TestHarness session={session} initialPath={initialPath} />
    </AuthProvider>
  );
}

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to /login', () => {
    renderGuard();
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('denies access when user role is not SUPER_ADMIN', async () => {
    renderGuard({
      session: {
        accessToken: 'mock-token',
        user: { id: 'u1', fullName: 'Member User', role: 'MEMBER', mfaVerified: true },
      },
    });
    expect(await screen.findByText('Access Denied')).toBeInTheDocument();
    expect(
      screen.getByText(/SUPER_ADMIN privileges are required/i)
    ).toBeInTheDocument();
  });

  it('redirects SUPER_ADMIN without MFA verification to /mfa', async () => {
    renderGuard({
      session: {
        accessToken: 'mock-token',
        user: { id: 'u2', fullName: 'Admin User', role: 'SUPER_ADMIN', mfaVerified: false },
      },
    });
    expect(await screen.findByText('MFA Page')).toBeInTheDocument();
  });

  it('renders protected content for SUPER_ADMIN with verified MFA', async () => {
    renderGuard({
      session: {
        accessToken: 'mock-token',
        user: { id: 'u3', fullName: 'Super Admin', role: 'SUPER_ADMIN', mfaVerified: true },
      },
    });
    expect(await screen.findByText('Protected Admin Content')).toBeInTheDocument();
  });
});
