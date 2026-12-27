import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  RotateCcw,
  Square,
} from 'lucide-react';
import { LOCATION_STATUS } from '../../../core/socket/socketEvents.js';
import { LocationMap } from '../../location/components/LocationMap.jsx';
import { formatRemainingTime, formatTime } from '../utils/formatters.js';

function StatusIcon({ status, deliveryState }) {
  if (deliveryState === 'sending' || status === 'SENDING') {
    return <Clock size={13} className="pl-msg__status-icon" aria-label="Sending" />;
  }
  if (deliveryState === 'failed' || status === 'FAILED') {
    return <AlertCircle size={13} className="pl-msg__status-icon pl-msg__status-icon--error" aria-label="Failed" />;
  }
  if (status === 'READ') {
    return <CheckCheck size={14} className="pl-msg__status-icon pl-msg__status-icon--read" aria-label="Read" />;
  }
  if (status === 'DELIVERED') {
    return <CheckCheck size={14} className="pl-msg__status-icon" aria-label="Delivered" />;
  }
  return <Check size={14} className="pl-msg__status-icon" aria-label="Sent" />;
}

export function MessageBubble({
  message,
  isMine,
  liveSession,
  currentUserId,
  theme,
  onRetry,
  onStopLiveLocation,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isLiveMessage = message.messageType === 'LIVE_LOCATION';
  const isStaticLocation = message.messageType === 'LOCATION';
  const isSessionActive =
    isLiveMessage &&
    liveSession?.status === LOCATION_STATUS.ACTIVE &&
    new Date(liveSession.expiresAt).getTime() > nowMs;

  useEffect(() => {
    if (!isLiveMessage || liveSession?.status !== LOCATION_STATUS.ACTIVE) return undefined;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLiveMessage, liveSession?.status]);

  const isSessionOwner =
    isLiveMessage && Number(liveSession?.ownerUserId || message.senderId) === Number(currentUserId);

  const staticCoords = message.location;
  const liveCoords = liveSession?.position || null;

  const statusLabel = (() => {
    if (!liveSession) return 'Loading session…';
    if (isSessionActive) return `Live · ${formatRemainingTime(liveSession.expiresAt, nowMs)} left`;
    if (liveSession.status === LOCATION_STATUS.ACTIVE) return 'Expired';
    if (liveSession.status === LOCATION_STATUS.STOPPED) return 'Stopped';
    if (liveSession.status === LOCATION_STATUS.EXPIRED) return 'Expired';
    return String(liveSession.status || 'Ended').replace(/_/g, ' ');
  })();

  const openMapsHref = (lat, lng) =>
    `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;

  return (
    <div className={`pl-msg-row ${isMine ? 'pl-msg-row--mine' : 'pl-msg-row--theirs'}`}>
      <div
        className={`pl-msg ${isMine ? 'pl-msg--mine' : 'pl-msg--theirs'} ${
          message.deliveryState === 'failed' ? 'pl-msg--failed' : ''
        }`}
      >
        {isStaticLocation ? (
          <div className="pl-loc-card">
            <div className="pl-loc-card__header">
              <MapPin size={15} />
              <span>Shared current location</span>
            </div>
            {staticCoords && (
              <LocationMap
                latitude={staticCoords.latitude}
                longitude={staticCoords.longitude}
                accuracy={staticCoords.accuracy}
                height={180}
                label="Shared location"
                theme={theme}
              />
            )}
            <div className="pl-loc-card__footer">
              <span>
                {staticCoords?.accuracy != null
                  ? `Accuracy ~${Math.round(staticCoords.accuracy)}m`
                  : 'Static pin'}
              </span>
              {staticCoords && (
                <a
                  href={openMapsHref(staticCoords.latitude, staticCoords.longitude)}
                  target="_blank"
                  rel="noreferrer"
                  className="pl-loc-card__link"
                >
                  Open map <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>
        ) : isLiveMessage ? (
          <div className="pl-loc-card pl-loc-card--live">
            <div className="pl-loc-card__header">
              <Navigation size={15} className={isSessionActive ? 'pl-pulse-icon' : ''} />
              <span>Live location</span>
              <span
                className={`pl-loc-pill ${isSessionActive ? 'pl-loc-pill--active' : ''}`}
              >
                {statusLabel}
              </span>
            </div>

            {liveCoords ? (
              <LocationMap
                latitude={liveCoords.latitude}
                longitude={liveCoords.longitude}
                accuracy={liveCoords.accuracy}
                height={190}
                label={isSessionActive ? 'Live location' : 'Last known location'}
                isLive={isSessionActive}
                theme={theme}
              />
            ) : (
              <div className="pl-map-placeholder" style={{ height: 110 }}>
                <span>
                  {isSessionActive
                    ? 'Waiting for first GPS fix…'
                    : 'No GPS coordinates recorded.'}
                </span>
              </div>
            )}

            <div className="pl-loc-card__footer">
              <span>
                {liveCoords?.accuracy != null
                  ? `±${Math.round(liveCoords.accuracy)}m · `
                  : ''}
                {liveSession?.lastUpdatedAt
                  ? `Updated ${formatTime(liveSession.lastUpdatedAt)}`
                  : 'Awaiting update'}
              </span>
              <div className="pl-loc-card__actions">
                {liveCoords && (
                  <a
                    href={openMapsHref(liveCoords.latitude, liveCoords.longitude)}
                    target="_blank"
                    rel="noreferrer"
                    className="pl-loc-card__link"
                  >
                    Map <ExternalLink size={12} />
                  </a>
                )}
                {isSessionActive && isSessionOwner && (
                  <button
                    type="button"
                    className="pl-loc-stop-btn"
                    onClick={() => onStopLiveLocation(liveSession.id)}
                  >
                    <Square size={11} /> Stop
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="pl-msg__text">{message.message}</p>
        )}

        <div className="pl-msg__meta">
          <span>{formatTime(message.createdAt)}</span>
          {isMine && (
            <StatusIcon status={message.status} deliveryState={message.deliveryState} />
          )}
        </div>

        {message.deliveryState === 'failed' && (
          <div className="pl-msg__error">
            <span>{message.errorMessage || 'Not sent'}</span>
            <button type="button" onClick={() => onRetry(message)}>
              <RotateCcw size={12} /> Retry
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
