import React, { createContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  loginUser,
  registerUser,
  logoutUser,
  fetchCurrentUser,
  updateUserProfile,
  getCsrfToken,
  startImpersonation as startImpersonationApi,
  exitImpersonation as exitImpersonationApi
} from '../services/authService';
import {
  registerUnauthorizedHandler,
  registerImpersonationExpiredHandler
} from '../services/api';
import { useToast } from '../components/Toast';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [impersonation, setImpersonation] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  const handleSessionExpired = useCallback(() => {
    setUser(null);
    setImpersonation(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await fetchCurrentUser();
      if (data?.success && data?.user) {
        setUser(data.user);
        setImpersonation(data.impersonation || null);
        if (data.impersonationExpired) {
          showToast('Impersonation session expired. Your administrator session has been restored.', 'info');
        }
        return data.user;
      }
      setUser(null);
      setImpersonation(null);
      return null;
    } catch {
      setUser(null);
      setImpersonation(null);
      return null;
    }
  }, [showToast]);

  const handleImpersonationExpired = useCallback(async () => {
    setImpersonation(null);
    await refreshUser();
    showToast('Impersonation session expired. Restored administrator session.', 'info');
  }, [refreshUser, showToast]);

  useEffect(() => {
    registerUnauthorizedHandler(handleSessionExpired);
    registerImpersonationExpiredHandler(handleImpersonationExpired);

    let mounted = true;
    async function initAuth() {
      await getCsrfToken();
      try {
        const data = await fetchCurrentUser();
        if (mounted && data?.success && data?.user) {
          setUser(data.user);
          setImpersonation(data.impersonation || null);
          if (data.impersonationExpired) {
            showToast('Impersonation session expired. Your administrator session has been restored.', 'info');
          }
        }
      } catch {
        if (mounted) {
          setUser(null);
          setImpersonation(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initAuth();
    return () => {
      mounted = false;
    };
  }, [handleSessionExpired, handleImpersonationExpired, showToast]);

  const login = useCallback(async (credentials) => {
    await getCsrfToken();
    const data = await loginUser(credentials);
    if (data?.user) {
      setUser(data.user);
      setImpersonation(null);
    }
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    await getCsrfToken();
    const data = await registerUser(payload);
    if (data?.user) {
      setUser(data.user);
      setImpersonation(null);
    }
    return data;
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
    setImpersonation(null);
    await getCsrfToken();
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const data = await updateUserProfile(payload);
    if (data?.user) {
      setUser(data.user);
    }
    return data;
  }, []);

  const startImpersonation = useCallback(async ({ targetUserId, reason, adminPassword, confirmed }) => {
    await getCsrfToken();
    const data = await startImpersonationApi({ targetUserId, reason, adminPassword, confirmed });
    if (data?.success) {
      setUser(data.user);
      setImpersonation(data.impersonation || null);
    }
    return data;
  }, []);

  const exitImpersonation = useCallback(async (exitReason = 'manual_exit') => {
    const data = await exitImpersonationApi(exitReason);
    if (data?.success) {
      setImpersonation(null);
      setUser(data.user || null);
    }
    return data;
  }, []);

  const value = useMemo(
    () => ({
      user,
      setUser,
      impersonation,
      isImpersonating: Boolean(impersonation?.isImpersonating),
      loading,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin' && !impersonation?.isImpersonating,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
      startImpersonation,
      exitImpersonation
    }),
    [
      user,
      impersonation,
      loading,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
      startImpersonation,
      exitImpersonation
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
