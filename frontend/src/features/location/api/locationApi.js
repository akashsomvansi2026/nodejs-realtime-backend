import { apiRequest } from '../../../core/api/apiClient.js';

export async function shareCurrentLocation({
  receiverId,
  clientMessageId,
  latitude,
  longitude,
  accuracy = null,
}) {
  const body = {
    receiverId: Number(receiverId),
    clientMessageId,
    latitude: Number(latitude),
    longitude: Number(longitude),
    consent: true,
  };
  if (accuracy !== null && accuracy !== undefined && Number.isFinite(Number(accuracy))) {
    body.accuracy = Number(accuracy);
  }
  const payload = await apiRequest('/api/v1/locations/share', {
    method: 'POST',
    body,
  });
  return payload?.data || null;
}

export async function startLiveLocation({
  receiverId,
  clientMessageId,
  durationSeconds,
}) {
  const payload = await apiRequest('/api/v1/locations/live/start', {
    method: 'POST',
    body: {
      receiverId: Number(receiverId),
      clientMessageId,
      durationSeconds: Number(durationSeconds),
      consent: true,
    },
  });
  return payload?.data || null;
}

export async function fetchActiveLiveLocations({ page = 1, limit = 50 } = {}) {
  const payload = await apiRequest('/api/v1/locations/live/active', {
    method: 'GET',
    query: { page, limit },
  });
  return {
    sessions: Array.isArray(payload?.data) ? payload.data : [],
    pagination: payload?.pagination || { page, limit },
  };
}

export async function fetchLiveLocationSession(sessionId) {
  const payload = await apiRequest(`/api/v1/locations/live/${sessionId}`, {
    method: 'GET',
  });
  return payload?.data?.session || null;
}

export async function updateLiveLocationRest(sessionId, update) {
  const payload = await apiRequest(`/api/v1/locations/live/${sessionId}/update`, {
    method: 'POST',
    body: update,
  });
  return payload?.data || null;
}

export async function stopLiveLocation(sessionId) {
  const payload = await apiRequest(`/api/v1/locations/live/${sessionId}/stop`, {
    method: 'POST',
  });
  return payload?.data || null;
}
