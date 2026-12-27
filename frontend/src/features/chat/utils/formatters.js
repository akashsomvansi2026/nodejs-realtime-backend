export function createUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getInitials(name = '') {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatConversationTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) {
    return 'Yesterday';
  }

  const diffDays = (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays < 7) {
    return date.toLocaleDateString([], { weekday: 'short' });
  }

  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatDateDivider(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isToday) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return 'Yesterday';

  return date.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export function formatRemainingTime(expiresAtIso, nowMs = Date.now()) {
  if (!expiresAtIso) return '0:00';
  const expiresMs = new Date(expiresAtIso).getTime();
  if (!Number.isFinite(expiresMs)) return '0:00';
  const remainingSec = Math.max(0, Math.floor((expiresMs - nowMs) / 1000));
  const hours = Math.floor(remainingSec / 3600);
  const mins = Math.floor((remainingSec % 3600) / 60);
  const secs = remainingSec % 60;

  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatConversationPreview(conversation) {
  if (!conversation?.last_message && !conversation?.last_message_type) {
    return 'No messages yet';
  }
  if (conversation.last_message_type === 'LOCATION') {
    return '📍 Current location';
  }
  if (conversation.last_message_type === 'LIVE_LOCATION') {
    return '🛰️ Live location';
  }
  return conversation.last_message || 'No messages yet';
}

export function compareBigIntStrings(a, b) {
  try {
    const ba = BigInt(a ?? 0);
    const bb = BigInt(b ?? 0);
    if (ba < bb) return -1;
    if (ba > bb) return 1;
    return 0;
  } catch {
    return 0;
  }
}

export function sortConversations(list) {
  return [...list].sort((a, b) => {
    const seqCmp = compareBigIntStrings(b.last_message_sequence, a.last_message_sequence);
    if (seqCmp !== 0) return seqCmp;
    const ta = new Date(a.last_message_at || a.created_at || 0).getTime();
    const tb = new Date(b.last_message_at || b.created_at || 0).getTime();
    return tb - ta;
  });
}

export function sortMessagesChronologically(list) {
  return [...list].sort((a, b) => {
    const seqCmp = compareBigIntStrings(a.sequence, b.sequence);
    if (seqCmp !== 0 && a.sequence && b.sequence) return seqCmp;
    if (a.sequence && !b.sequence) return -1;
    if (!a.sequence && b.sequence) return 1;
    return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
  });
}

export function getNextLocationSequence(currentSequence) {
  try {
    return (BigInt(currentSequence || '0') + 1n).toString();
  } catch {
    return '1';
  }
}

export function getGeoErrorMessage(geoError) {
  if (!geoError) return 'Unable to get your current location.';
  if (geoError.code === 1) {
    return 'Location permission was denied. Please allow location access in your browser settings.';
  }
  if (geoError.code === 2) {
    return 'Location information is currently unavailable on this device.';
  }
  if (geoError.code === 3) {
    return 'Location request timed out. Please try again.';
  }
  return geoError.message || 'Unable to read GPS location.';
}
