import { publicRequest } from '../core/api/apiClient.js';
import {
  clearAuthSession,
  loadAuthSession,
  saveAuthSession,
} from '../core/auth/sessionManager.js';
import { disconnectSocket } from '../core/socket/socketClient.js';

export { clearAuthSession, loadAuthSession, saveAuthSession };

export async function loginUser({ email, password }) {
  const payload = await publicRequest('/api/v1/auth/login', {
    method: 'POST',
    body: {
      email: email.trim().toLowerCase(),
      password,
    },
  });

  const session = payload?.data;
  if (session?.accessToken && session?.refreshToken) {
    saveAuthSession(session);
  }
  return session;
}

export async function registerUser({ name, email, phone, password }) {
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
}

export async function logoutUser(refreshToken) {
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
}
