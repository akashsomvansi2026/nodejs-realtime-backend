import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onSessionExpired, publicRequest, apiRequest } from '../api/apiClient.js';
import {
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
  subscribeSession,
  updateAuthUser,
} from './sessionManager.js';
import { disconnectSocket } from '../socket/socketClient.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => loadAuthSession());
  const [expiredNotice, setExpiredNotice] = useState('');

  useEffect(() => {
    const unsubscribeSession = subscribeSession((nextSession) => {
      setSession(nextSession);
    });

    const unsubscribeExpired = onSessionExpired((reason) => {
      disconnectSocket();
      setExpiredNotice(reason || 'Your session has expired. Please sign in again.');
    });

    return () => {
      unsubscribeSession();
      unsubscribeExpired();
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const payload = await publicRequest('/api/v1/auth/login', {
      method: 'POST',
      body: {
        email: email.trim().toLowerCase(),
        password,
      },
    });
    const nextSession = payload?.data;
    if (nextSession?.accessToken && nextSession?.refreshToken) {
      saveAuthSession(nextSession);
      setExpiredNotice('');
    }
    return nextSession;
  }, []);

  const register = useCallback(async ({ name, email, phone, password }) => {
    const body = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
    };
    if (phone && phone.trim()) {
      body.phone = phone.trim();
    }
    const payload = await publicRequest('/api/v1/auth/register', {
      method: 'POST',
      body,
    });
    return payload?.data;
  }, []);

  const refreshProfile = useCallback(async () => {
    const payload = await apiRequest('/api/v1/auth/me', { method: 'GET' });
    if (payload?.data) {
      updateAuthUser(payload.data);
    }
    return payload?.data;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = loadAuthSession()?.refreshToken;
    disconnectSocket();

    if (refreshToken) {
      try {
        await publicRequest('/api/v1/auth/logout', {
          method: 'POST',
          body: { refreshToken },
        });
      } catch {
        // Always clear local session even if server logout fails
      }
    }

    clearAuthSession();
  }, []);

  const clearExpiredNotice = useCallback(() => {
    setExpiredNotice('');
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user || null,
      isAuthenticated: Boolean(session?.accessToken && session?.user),
      expiredNotice,
      clearExpiredNotice,
      login,
      register,
      logout,
      refreshProfile,
    }),
    [session, expiredNotice, clearExpiredNotice, login, register, logout, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
