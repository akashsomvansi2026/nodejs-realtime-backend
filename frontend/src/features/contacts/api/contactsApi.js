import { apiRequest } from '../../../core/api/apiClient.js';

export async function fetchContacts({ page = 1, limit = 100 } = {}) {
  const payload = await apiRequest('/api/v1/contacts', {
    method: 'GET',
    query: { page, limit },
  });
  return {
    contacts: Array.isArray(payload?.data) ? payload.data : [],
    pagination: payload?.pagination || { page, limit },
  };
}

export async function addContact({ name, phone }) {
  const payload = await apiRequest('/api/v1/contacts', {
    method: 'POST',
    body: {
      name: name.trim(),
      phone: phone.trim(),
    },
  });
  return payload?.data || null;
}

export async function syncContacts(contacts) {
  const payload = await apiRequest('/api/v1/contacts/sync', {
    method: 'POST',
    body: { contacts },
  });
  return Array.isArray(payload?.data) ? payload.data : [];
}

export async function updateContact(contactId, { name }) {
  const payload = await apiRequest(`/api/v1/contacts/${contactId}`, {
    method: 'PATCH',
    body: { name: name.trim() },
  });
  return payload?.data || null;
}

export async function deleteContact(contactId) {
  return apiRequest(`/api/v1/contacts/${contactId}`, {
    method: 'DELETE',
  });
}

export async function fetchBlockedUsers({ page = 1, limit = 100 } = {}) {
  const payload = await apiRequest('/api/v1/contacts/blocked', {
    method: 'GET',
    query: { page, limit },
  });
  return {
    blockedUsers: Array.isArray(payload?.data) ? payload.data : [],
    pagination: payload?.pagination || { page, limit },
  };
}

export async function blockUser(userId) {
  return apiRequest('/api/v1/contacts/block', {
    method: 'POST',
    body: { userId: Number(userId) },
  });
}

export async function unblockUser(userId) {
  return apiRequest(`/api/v1/contacts/block/${Number(userId)}`, {
    method: 'DELETE',
  });
}
