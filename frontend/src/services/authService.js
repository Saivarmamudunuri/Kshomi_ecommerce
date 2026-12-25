import { apiRequest, setAuthToken, setCsrfToken } from './api';

export async function getCsrfToken() {
  try {
    const data = await apiRequest('/api/auth/csrf-token', { skipAuthHandler: true });
    if (data?.csrfToken) {
      setCsrfToken(data.csrfToken);
    }
    return data?.csrfToken || null;
  } catch {
    return null;
  }
}

export async function loginUser({ email, password }) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    skipAuthHandler: true
  });
  if (data?.token) {
    setAuthToken(data.token);
  }
  return data;
}

export async function registerUser({ name, email, password }) {
  const data = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
    skipAuthHandler: true
  });
  if (data?.token) {
    setAuthToken(data.token);
  }
  return data;
}

export async function fetchCurrentUser() {
  return apiRequest('/api/auth/me', { skipAuthHandler: true });
}

export async function updateUserProfile(payload) {
  return apiRequest('/api/auth/profile', {
    method: 'PUT',
    body: payload
  });
}

export async function logoutUser() {
  try {
    await apiRequest('/api/auth/logout', {
      method: 'POST',
      skipAuthHandler: true
    });
  } catch {
    // Clear client session state even if server logout endpoint is unavailable
  } finally {
    setAuthToken(null);
  }
}

export async function fetchAdminAnalytics() {
  return apiRequest('/api/admin/analytics');
}

export async function fetchAdminUsers(search = '') {
  const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
  return apiRequest(`/api/admin/users${qs}`);
}

export async function fetchUserActivity(userId) {
  return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/activity`);
}

export async function updateUserRole(userId, role) {
  return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
    method: 'PATCH',
    body: { role }
  });
}

export async function startImpersonation({ targetUserId, reason, adminPassword, confirmed }) {
  return apiRequest('/api/admin/impersonate', {
    method: 'POST',
    body: { targetUserId, reason, adminPassword, confirmed }
  });
}

export async function exitImpersonation(exitReason = 'manual_exit') {
  return apiRequest('/api/admin/impersonate/exit', {
    method: 'POST',
    body: { exitReason }
  });
}

export async function fetchImpersonationAuditLogs() {
  return apiRequest('/api/admin/impersonate/audit-logs');
}
