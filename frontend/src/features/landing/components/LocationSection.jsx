import { useState } from 'react';
import {
  Clock,
  Info,
  Navigation,
  Play,
  ShieldCheck,
  Square,
  Timer,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Container } from '../../../components/ui/Container.jsx';

const DURATIONS = [
  { id: '15m', label: '15 min', remaining: '14:42 remaining' },
  { id: '1h', label: '1 hour', remaining: '52:18 remaining' },
  { id: '8h', label: '8 hours', remaining: '7:41:05 remaining' },
];

export function LocationSection() {
  const [selectedDuration, setSelectedDuration] = useState(DURATIONS[1]);
  const [isSharing, setIsSharing] = useState(true);

  return (
    <section id="live-location" className="section">
      <Container>
        <div className="location-showcase">
          <div>
            <span className="section__eyebrow section__eyebrow--cyan">
              Live Location Showcase
            </span>
            <h2 className="section__title">
              Share where you are — only when you choose
            </h2>
            <p className="section__subtitle">
              Start a time-limited live location session directly inside a conversation.
              Authorized recipients see fresh updates until the timer expires or you stop
              sharing.
            </p>

            <ul className="location-points">
              <li className="location-point">
                <span className="location-point__icon" aria-hidden="true">
                  <Timer size={16} />
                </span>
                <div>
                  <div className="location-point__title">Flexible sharing durations</div>
                  <div className="location-point__desc">
                    Choose 15 minutes, 1 hour, or 8 hours — sessions automatically expire
                    when time runs out.
                  </div>
                </div>
              </li>
              <li className="location-point">
                <span className="location-point__icon" aria-hidden="true">
                  <ShieldCheck size={16} />
                </span>
                <div>
                  <div className="location-point__title">Authorized recipients only</div>
                  <div className="location-point__desc">
                    Location sessions are strictly scoped to the conversation contact and
                    revoke immediately if blocked or removed.
                  </div>
                </div>
              </li>
              <li className="location-point">
                <span className="location-point__icon" aria-hidden="true">
                  <Clock size={16} />
                </span>
                <div>
                  <div className="location-point__title">Stop sharing anytime</div>
                  <div className="location-point__desc">
                    End an active session in one tap. Updates stop immediately and all
                    connected clients are notified.
                  </div>
                </div>
              </li>
            </ul>

            <div className="location-disclaimer" role="note">
              <Info size={16} aria-hidden="true" />
              <span>
                Public preview uses fictional coordinates (12.9716° N, 77.5946° E) and
                illustrative data. This page never requests your browser location permission.
              </span>
            </div>
          </div>

          <motion.div
            className="map-demo"
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
          >
            <div className="map-demo__canvas">
              <svg
                className="map-demo__svg"
                viewBox="0 0 600 360"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <rect x="40" y="34" width="145" height="90" rx="18" fill="var(--map-park)" />
                <rect x="425" y="218" width="135" height="104" rx="22" fill="var(--map-park)" />
                <path
                  d="M0 286 Q 150 240 285 270 T 600 220 L 600 360 L 0 360 Z"
                  fill="var(--map-water)"
                />
                <path
                  d="M0 190 Q 155 155 295 170 T 600 132"
                  fill="none"
                  stroke="var(--map-road)"
                  strokeWidth="12"
                />
                <path
                  d="M170 0 L 295 360"
                  fill="none"
                  stroke="var(--map-road)"
                  strokeWidth="8"
                />
                <path
                  d="M415 0 L 350 360"
                  fill="none"
                  stroke="var(--map-road)"
                  strokeWidth="7"
                />
                <path
                  d="M135 230 Q 225 182 312 166"
                  fill="none"
                  stroke={isSharing ? '#10b981' : '#64748b'}
                  strokeWidth="4"
                  strokeDasharray="9 7"
                />
              </svg>

              <div className="map-demo__hud-top">
                <span
                  className={`map-chip ${isSharing ? 'map-chip--live' : 'map-chip--stopped'}`}
                >
                  {isSharing && <span className="pulse-dot" aria-hidden="true" />}
                  {isSharing ? 'LIVE SHARING ACTIVE' : 'SHARING STOPPED'}
                </span>
                <span className="map-chip">
                  <Clock size={12} aria-hidden="true" />
                  {isSharing ? 'Updated 4 sec ago' : 'Session ended'}
                </span>
              </div>

              <div className="map-marker">
                <span
                  className={`map-marker__pulse ${isSharing ? '' : 'map-marker__pulse--paused'}`}
                  aria-hidden="true"
                >
                  <Navigation size={19} />
                </span>
                <span className="map-marker__label">
                  {isSharing ? 'Ananya (Demo Pin)' : 'Sharing paused'}
                </span>
              </div>

              <div className="map-coords">12.9716° N, 77.5946° E · Fictional</div>
            </div>

            <div className="map-demo__panel">
              <div className="map-demo__stats">
                <div>
                  <div className="map-stat__label">Duration</div>
                  <div className="map-stat__value">{selectedDuration.label}</div>
                </div>
                <div>
                  <div className="map-stat__label">Status</div>
                  <div className="map-stat__value">
                    {isSharing ? selectedDuration.remaining : 'Stopped by user'}
                  </div>
                </div>
              </div>

              <div className="map-demo__controls">
                {DURATIONS.map((duration) => (
                  <button
                    key={duration.id}
                    type="button"
                    className={`duration-btn ${
                      selectedDuration.id === duration.id ? 'duration-btn--active' : ''
                    }`}
                    onClick={() => setSelectedDuration(duration)}
                  >
                    {duration.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`stop-sharing-btn ${isSharing ? '' : 'stop-sharing-btn--resume'}`}
                  onClick={() => setIsSharing((active) => !active)}
                >
                  {isSharing ? (
                    <>
                      <Square size={13} fill="currentColor" aria-hidden="true" />
                      Stop Sharing
                    </>
                  ) : (
                    <>
                      <Play size={13} fill="currentColor" aria-hidden="true" />
                      Resume Demo
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
