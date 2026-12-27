import { Ban, Navigation, Phone, ShieldOff, Square, X } from 'lucide-react';
import { LOCATION_STATUS } from '../../../core/socket/socketEvents.js';
import { formatTime, getInitials } from '../utils/formatters.js';

export function DetailsPanel({
  receiver,
  currentUserId,
  isBlocked,
  liveSessions,
  conversationId,
  onClose,
  onBlock,
  onUnblock,
  onStopLiveLocation,
}) {
  if (!receiver) return null;

  const activeSessions = Object.values(liveSessions || {}).filter(
    (s) =>
      s.status === LOCATION_STATUS.ACTIVE &&
      (!conversationId || s.conversationId === conversationId),
  );

  return (
    <aside className="pl-details" aria-label="Contact details">
      <div className="pl-details__header">
        <h3>Details</h3>
        <button type="button" className="pl-icon-btn" onClick={onClose} aria-label="Close details">
          <X size={18} />
        </button>
      </div>

      <div className="pl-details__profile">
        <div className="pl-avatar pl-avatar--lg">{getInitials(receiver.name)}</div>
        <h4>{receiver.name}</h4>
        <span className="pl-details__sub">User ID #{receiver.userId}</span>
        {receiver.phone && (
          <div className="pl-details__phone">
            <Phone size={14} /> {receiver.phone}
          </div>
        )}
      </div>

      <div className="pl-details__section">
        <h5>Live location sessions ({activeSessions.length})</h5>
        {activeSessions.length === 0 ? (
          <p className="pl-hint">No active live location sharing in this conversation.</p>
        ) : (
          activeSessions.map((session) => {
            const isOwner = Number(session.ownerUserId) === Number(currentUserId);
            return (
              <div key={session.id} className="pl-details__session">
                <div className="pl-details__session-top">
                  <Navigation size={14} className="pl-pulse-icon" />
                  <span>{isOwner ? 'You are sharing' : `${receiver.name} is sharing`}</span>
                </div>
                <p className="pl-hint">
                  Expires {formatTime(session.expiresAt)}
                  {session.position?.accuracy != null
                    ? ` · ±${Math.round(session.position.accuracy)}m`
                    : ''}
                </p>
                {isOwner && (
                  <button
                    type="button"
                    className="pl-loc-stop-btn"
                    onClick={() => onStopLiveLocation(session.id)}
                  >
                    <Square size={11} /> Stop sharing
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="pl-details__section">
        <h5>Safety &amp; Authorization</h5>
        <p className="pl-hint">
          Messaging and location sharing require mutual contact authorization and are enforced
          server-side.
        </p>
        <button
          type="button"
          className={`ui-btn ui-btn--sm ${isBlocked ? 'ui-btn--secondary' : 'pl-danger-btn'}`}
          style={{ width: '100%', marginTop: 10 }}
          onClick={() => (isBlocked ? onUnblock(receiver.userId) : onBlock(receiver.userId))}
        >
          {isBlocked ? (
            <>
              <ShieldOff size={15} /> Unblock user
            </>
          ) : (
            <>
              <Ban size={15} /> Block user
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
