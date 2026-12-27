import { apiRequest } from '../../../core/api/apiClient.js';

export async function fetchConversations({ page = 1, limit = 50 } = {}) {
  const payload = await apiRequest('/api/v1/chat/conversations', {
    method: 'GET',
    query: { page, limit },
  });
  return {
    conversations: Array.isArray(payload?.data) ? payload.data : [],
    pagination: payload?.pagination || { page, limit },
  };
}

export async function fetchUnreadCount() {
  const payload = await apiRequest('/api/v1/chat/conversations/unread-count', {
    method: 'GET',
  });
  return Number(payload?.data?.unreadCount || 0);
}

export async function fetchConversationMessages(conversationId, { page = 1, limit = 50 } = {}) {
  const payload = await apiRequest(`/api/v1/chat/conversations/${conversationId}/messages`, {
    method: 'GET',
    query: { page, limit },
  });
  return {
    messages: Array.isArray(payload?.data) ? payload.data : [],
    pagination: payload?.pagination || { page, limit },
  };
}

export async function markConversationRead(conversationId, messageId) {
  const payload = await apiRequest(`/api/v1/chat/conversations/${conversationId}/read`, {
    method: 'POST',
    body: { messageId },
  });
  return payload?.data || null;
}
