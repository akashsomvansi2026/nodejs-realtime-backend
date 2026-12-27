import {
  CheckCheck,
  Globe,
  MapPin,
  Monitor,
  Server,
  Smartphone,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Container } from '../../../components/ui/Container.jsx';

export function PlatformSection() {
  return (
    <section id="platforms" className="section section--alt">
      <Container>
        <div className="section__header">
          <span className="section__eyebrow">Cross-Platform Access</span>
          <h2 className="section__title">One account across desktop web and mobile</h2>
          <p className="section__subtitle">
            Both the React web client and Flutter mobile app connect to the same Node.js,
            Socket.IO, and PostgreSQL backend so your messages, receipts, and unread badges
            stay aligned everywhere.
          </p>
        </div>

        <div className="platform-showcase">
          <motion.div
            className="platform-desktop"
            initial={{ opacity: 0, x: -18 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45 }}
          >
            <div className="platform-desktop__bar">
              <div className="preview-window__dots" aria-hidden="true">
                <span className="preview-window__dot preview-window__dot--red" />
                <span className="preview-window__dot preview-window__dot--amber" />
                <span className="preview-window__dot preview-window__dot--green" />
              </div>
              <span>Desktop Web Client · React + Vite</span>
              <Monitor size={14} aria-hidden="true" />
            </div>

            <div className="platform-desktop__body">
              <div className="platform-mini-list">
                <div className="platform-mini-row platform-mini-row--active">
                  <span>Ananya Verma</span>
                  <span className="unread-badge" style={{ width: 8, minWidth: 8, height: 8, padding: 0 }} />
                </div>
                <div className="platform-mini-row">
                  <span>Rohan Mehta</span>
                  <span className="unread-badge">2</span>
                </div>
                <div className="platform-mini-row">
                  <span>Kavya Nair</span>
                  <span className="unread-badge">1</span>
                </div>
                <div className="platform-mini-row">
                  <span>Dev Patel</span>
                  <CheckCheck size={13} className="receipt--read" aria-hidden="true" />
                </div>
              </div>

              <div className="platform-mini-thread">
                <div className="msg msg--in" style={{ maxWidth: '88%' }}>
                  <div className="msg__bubble">
                    Sharing live updates from the mobile app right now.
                  </div>
                </div>
                <div className="msg msg--out" style={{ maxWidth: '88%' }}>
                  <div className="msg__bubble">
                    Received immediately on desktop web!
                  </div>
                  <div className="msg__meta">
                    <span>19:42</span>
                    <CheckCheck size={13} className="receipt--read" aria-hidden="true" />
                  </div>
                </div>
                <div
                  className="location-card__body"
                  style={{
                    borderRadius: 12,
                    border: '1px solid var(--accent-emerald-border)',
                    background: 'var(--accent-emerald-soft)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', fontWeight: 600 }}>
                    <MapPin size={15} style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
                    Live session active · 1 hr
                  </span>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            className="platform-phone"
            initial={{ opacity: 0, x: 18 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, delay: 0.08 }}
          >
            <div className="platform-phone__screen">
              <div className="platform-phone__pill" aria-hidden="true" />
              <div className="platform-phone__head">
                <span>PulseLine · Flutter</span>
                <Smartphone size={14} style={{ color: 'var(--accent-cyan)' }} aria-hidden="true" />
              </div>

              <div className="platform-mini-row platform-mini-row--active">
                <span>Ananya Verma</span>
                <MapPin size={13} style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
              </div>
              <div className="platform-mini-row">
                <span>Rohan Mehta</span>
                <span className="unread-badge">2</span>
              </div>
              <div className="platform-mini-row">
                <span>Kavya Nair</span>
                <span className="unread-badge">1</span>
              </div>

              <div
                style={{
                  marginTop: 6,
                  padding: 10,
                  borderRadius: 12,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.74rem',
                  color: 'var(--text-muted)',
                  textAlign: 'center',
                }}
              >
                Real-time sync via Socket.IO
              </div>
            </div>
          </motion.div>
        </div>

        <div className="platform-badges">
          <span className="platform-badge">
            <Globe size={16} aria-hidden="true" />
            Web Application (React + Vite)
          </span>
          <span className="platform-badge">
            <Smartphone size={16} aria-hidden="true" />
            Mobile Application (Flutter — in active development)
          </span>
          <span className="platform-badge">
            <Server size={16} aria-hidden="true" />
            REST API &amp; Swagger Docs (/swagger)
          </span>
        </div>
      </Container>
    </section>
  );
}
