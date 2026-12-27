import { useState } from 'react';
import { AlertCircle, Loader2, MapPin, Navigation, ShieldCheck, X } from 'lucide-react';
import { LOCATION_DURATIONS } from '../../../core/socket/socketEvents.js';

const DURATION_OPTIONS = [
  { value: LOCATION_DURATIONS.FIFTEEN_MINUTES, label: '15 min' },
  { value: LOCATION_DURATIONS.ONE_HOUR, label: '1 hour' },
  { value: LOCATION_DURATIONS.EIGHT_HOURS, label: '8 hours' },
];

export function LocationShareModal({
  isOpen,
  receiverName,
  isBusy,
  error,
  onClose,
  onShareCurrent,
  onStartLive,
}) {
  const [mode, setMode] = useState('current');
  const [durationSeconds, setDurationSeconds] = useState(LOCATION_DURATIONS.ONE_HOUR);
  const [consented, setConsented] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!consented) return;
    try {
      if (mode === 'current') {
        await onShareCurrent();
      } else {
        await onStartLive(durationSeconds);
      }
      setConsented(false);
      onClose();
    } catch {
      // Error displayed by parent hook
    }
  };

  return (
    <div className="pl-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="loc-modal-title">
      <div className="pl-modal">
        <div className="pl-modal__header">
          <h3 id="loc-modal-title">Share location with {receiverName}</h3>
          <button type="button" className="pl-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="pl-modal__body">
          <div className="pl-segmented">
            <button
              type="button"
              className={mode === 'current' ? 'is-active' : ''}
              onClick={() => setMode('current')}
            >
              <MapPin size={15} /> Current location
            </button>
            <button
              type="button"
              className={mode === 'live' ? 'is-active' : ''}
              onClick={() => setMode('live')}
            >
              <Navigation size={15} /> Live location
            </button>
          </div>

          {mode === 'live' && (
            <div className="pl-field">
              <label>Sharing duration</label>
              <div className="pl-duration-row">
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`pl-duration-btn ${
                      durationSeconds === opt.value ? 'is-active' : ''
                    }`}
                    onClick={() => setDurationSeconds(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="pl-hint">
                Browser live location updates only while this tab remains open and active.
                Sharing stops automatically on expiry, manual stop, or logout.
              </p>
            </div>
          )}

          <label className="pl-consent">
            <input
              type="checkbox"
              checked={consented}
              onChange={(e) => setConsented(e.target.checked)}
              required
            />
            <span>
              <ShieldCheck size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> I
              consent to share my GPS coordinates with <strong>{receiverName}</strong>.
            </span>
          </label>

          {error && (
            <div className="pl-alert pl-alert--error" role="alert">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          <div className="pl-modal__footer">
            <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="ui-btn ui-btn--primary ui-btn--sm"
              disabled={!consented || isBusy}
            >
              {isBusy ? (
                <>
                  <Loader2 size={15} className="spin" /> Getting GPS…
                </>
              ) : mode === 'current' ? (
                'Share Current Pin'
              ) : (
                'Start Live Sharing'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
