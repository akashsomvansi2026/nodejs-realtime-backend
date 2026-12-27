import { useCallback, useEffect, useRef, useState } from 'react';
import { emitWithAck } from '../../../core/socket/socketClient.js';
import { LOCATION_STATUS, SOCKET_EVENTS } from '../../../core/socket/socketEvents.js';
import {
  createUuid,
  getGeoErrorMessage,
  getNextLocationSequence,
} from '../../chat/utils/formatters.js';
import {
  shareCurrentLocation,
  startLiveLocation,
  stopLiveLocation,
  updateLiveLocationRest,
} from '../api/locationApi.js';

const MIN_SEND_INTERVAL_MS = 2800;

function getCurrentPositionPromise(options = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 10000,
      ...options,
    });
  });
}

function normalizeGeoPayload(sessionId, sequence, position) {
  const { latitude, longitude, accuracy, speed, heading } = position.coords;
  const payload = {
    sessionId,
    latitude: Number(latitude),
    longitude: Number(longitude),
    sequence: String(sequence),
    recordedAt: new Date(position.timestamp || Date.now()).toISOString(),
  };

  if (Number.isFinite(accuracy) && accuracy >= 0) {
    payload.accuracy = Number(accuracy);
  }
  if (Number.isFinite(speed) && speed >= 0) {
    payload.speed = Number(speed);
  }
  if (Number.isFinite(heading) && heading >= 0 && heading < 360) {
    payload.heading = Number(heading);
  }

  return payload;
}

export function useLiveLocation({
  currentUserId,
  liveSessions,
  upsertLiveSession,
  onMessageCreated,
}) {
  const [locationError, setLocationError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [watchingSessionId, setWatchingSessionId] = useState(null);

  const watchIdsRef = useRef(new Map());
  const sequencesRef = useRef(new Map());
  const lastSentAtRef = useRef(new Map());
  const expiryTimersRef = useRef(new Map());

  const clearWatcher = useCallback((sessionId) => {
    const watchId = watchIdsRef.current.get(sessionId);
    if (watchId !== undefined && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId);
    }
    watchIdsRef.current.delete(sessionId);

    const timerId = expiryTimersRef.current.get(sessionId);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
    }
    expiryTimersRef.current.delete(sessionId);

    setWatchingSessionId((prev) => (prev === sessionId ? null : prev));
  }, []);

  const stopAllWatchers = useCallback(() => {
    for (const sessionId of Array.from(watchIdsRef.current.keys())) {
      clearWatcher(sessionId);
    }
    for (const timerId of expiryTimersRef.current.values()) {
      window.clearTimeout(timerId);
    }
    expiryTimersRef.current.clear();
  }, [clearWatcher]);

  useEffect(() => {
    return () => {
      stopAllWatchers();
    };
  }, [stopAllWatchers]);

  // Stop watching if any watched session transitions away from ACTIVE
  useEffect(() => {
    for (const sessionId of Array.from(watchIdsRef.current.keys())) {
      const session = liveSessions[sessionId];
      if (session && session.status !== LOCATION_STATUS.ACTIVE) {
        clearWatcher(sessionId);
      }
    }
  }, [liveSessions, clearWatcher]);

  const sendPositionUpdate = useCallback(
    async (sessionId, position, force = false) => {
      const now = Date.now();
      const lastSent = lastSentAtRef.current.get(sessionId) || 0;
      if (!force && now - lastSent < MIN_SEND_INTERVAL_MS) {
        return;
      }

      const nextSeq = getNextLocationSequence(sequencesRef.current.get(sessionId) || '0');
      sequencesRef.current.set(sessionId, nextSeq);
      lastSentAtRef.current.set(sessionId, now);

      const fullPayload = normalizeGeoPayload(sessionId, nextSeq, position);

      try {
        const response = await emitWithAck(SOCKET_EVENTS.LOCATION.UPDATE, fullPayload, 10000);
        if (response?.data?.session) {
          upsertLiveSession(response.data.session);
          sequencesRef.current.set(sessionId, response.data.session.sequence || nextSeq);
        }
      } catch (socketError) {
        // If session is inactive or denied, stop watching
        if (
          socketError?.code === 'SESSION_INACTIVE' ||
          socketError?.code === 'LOCATION_ACCESS_DENIED' ||
          socketError?.code === 'SESSION_NOT_FOUND'
        ) {
          if (socketError?.data?.session) {
            upsertLiveSession(socketError.data.session);
          }
          clearWatcher(sessionId);
          return;
        }

        // Fall back to REST update endpoint if socket is temporarily disconnected
        if (socketError?.code === 'SOCKET_DISCONNECTED' || socketError?.code === 'ACK_TIMEOUT') {
          try {
            const { sessionId: _omit, ...restBody } = fullPayload;
            const data = await updateLiveLocationRest(sessionId, restBody);
            if (data?.session) {
              upsertLiveSession(data.session);
              sequencesRef.current.set(sessionId, data.session.sequence || nextSeq);
            }
          } catch (restError) {
            if (restError?.payload?.data?.session) {
              upsertLiveSession(restError.payload.data.session);
            }
            if (restError?.code === 'SESSION_INACTIVE' || restError?.status === 403) {
              clearWatcher(sessionId);
            }
          }
        }
      }
    },
    [clearWatcher, upsertLiveSession],
  );

  const startWatchingSession = useCallback(
    (session) => {
      if (!session?.id || session.status !== LOCATION_STATUS.ACTIVE) return;
      if (Number(session.ownerUserId) !== Number(currentUserId)) return;
      if (watchIdsRef.current.has(session.id)) return;
      if (!navigator.geolocation) {
        setLocationError('Geolocation is not supported by this browser.');
        return;
      }

      sequencesRef.current.set(session.id, session.sequence || '0');

      const expiresMs = new Date(session.expiresAt).getTime();
      const remainingMs = expiresMs - Date.now();
      if (remainingMs <= 0) {
        clearWatcher(session.id);
        return;
      }

      const expiryTimer = window.setTimeout(() => {
        clearWatcher(session.id);
        upsertLiveSession({
          ...session,
          status: LOCATION_STATUS.EXPIRED,
          endedAt: new Date().toISOString(),
          endReason: LOCATION_STATUS.EXPIRED,
        });
      }, remainingMs);
      expiryTimersRef.current.set(session.id, expiryTimer);

      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          setLocationError('');
          sendPositionUpdate(session.id, position, false);
        },
        (geoError) => {
          setLocationError(getGeoErrorMessage(geoError));
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 15000,
        },
      );

      watchIdsRef.current.set(session.id, watchId);
      setWatchingSessionId(session.id);
    },
    [clearWatcher, currentUserId, sendPositionUpdate, upsertLiveSession],
  );

  const handleShareCurrentLocation = useCallback(
    async (receiverId) => {
      setLocationError('');
      setIsBusy(true);
      try {
        const position = await getCurrentPositionPromise();
        const data = await shareCurrentLocation({
          receiverId,
          clientMessageId: createUuid(),
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
        });
        if (data?.message && onMessageCreated) {
          onMessageCreated(data.message);
        }
        return data;
      } catch (error) {
        const message =
          error?.code === 1 || error?.code === 2 || error?.code === 3
            ? getGeoErrorMessage(error)
            : error.message || 'Unable to share current location.';
        setLocationError(message);
        throw new Error(message);
      } finally {
        setIsBusy(false);
      }
    },
    [onMessageCreated],
  );

  const handleStartLiveLocation = useCallback(
    async (receiverId, durationSeconds) => {
      setLocationError('');
      setIsBusy(true);
      try {
        // Request browser permission explicitly before starting server session
        const initialPosition = await getCurrentPositionPromise();

        const data = await startLiveLocation({
          receiverId,
          clientMessageId: createUuid(),
          durationSeconds,
        });

        if (data?.message && onMessageCreated) {
          onMessageCreated(data.message);
        }

        if (data?.session) {
          upsertLiveSession(data.session);
          sequencesRef.current.set(data.session.id, data.session.sequence || '0');
          await sendPositionUpdate(data.session.id, initialPosition, true);
          startWatchingSession(data.session);
        }

        return data;
      } catch (error) {
        const message =
          error?.code === 1 || error?.code === 2 || error?.code === 3
            ? getGeoErrorMessage(error)
            : error.message || 'Unable to start live location sharing.';
        setLocationError(message);
        throw new Error(message);
      } finally {
        setIsBusy(false);
      }
    },
    [onMessageCreated, sendPositionUpdate, startWatchingSession, upsertLiveSession],
  );

  const handleStopLiveLocation = useCallback(
    async (sessionId) => {
      setLocationError('');
      setIsBusy(true);
      clearWatcher(sessionId);
      try {
        const data = await stopLiveLocation(sessionId);
        if (data?.session) {
          upsertLiveSession(data.session);
        }
        return data;
      } catch (error) {
        const message = error.message || 'Unable to stop live location sharing.';
        setLocationError(message);
        throw new Error(message);
      } finally {
        setIsBusy(false);
      }
    },
    [clearWatcher, upsertLiveSession],
  );

  return {
    locationError,
    clearLocationError: () => setLocationError(''),
    isBusy,
    watchingSessionId,
    shareCurrentLocation: handleShareCurrentLocation,
    startLiveLocation: handleStartLiveLocation,
    stopLiveLocation: handleStopLiveLocation,
    stopAllWatchers,
  };
}
