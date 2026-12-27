import {
  Ban,
  Database,
  KeyRound,
  Lock,
  MapPinOff,
  Radio,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Container } from '../../../components/ui/Container.jsx';

const SECURITY_ITEMS = [
  {
    icon: Lock,
    title: 'Secure password hashing',
    description: 'Passwords are hashed with Argon2id using strong memory and time cost settings.',
  },
  {
    icon: KeyRound,
    title: 'JWT access & refresh tokens',
    description: 'Short-lived access tokens paired with database-verified refresh session families.',
  },
  {
    icon: ShieldCheck,
    title: 'Protected API endpoints',
    description: 'Helmet security headers, Zod validation, and rate limiting guard every route.',
  },
  {
    icon: Radio,
    title: 'Authenticated WebSockets',
    description: 'Socket.IO handshakes verify JWT tokens, active user status, and session validity.',
  },
  {
    icon: Database,
    title: 'Parameterized PostgreSQL queries',
    description: 'All SQL operations use parameterized queries to prevent injection attacks.',
  },
  {
    icon: UserCheck,
    title: 'Contact-based authorization',
    description: 'Conversations and live location sessions enforce strict contact authorization rules.',
  },
  {
    icon: Ban,
    title: 'Block & unblock controls',
    description: 'Blocking immediately stops messaging and ends active live location sharing.',
  },
  {
    icon: MapPinOff,
    title: 'User-controlled live location',
    description: 'Sharing is always voluntary, time-limited, and revocable at any moment.',
  },
];

export function SecuritySection() {
  return (
    <section id="security" className="section">
      <Container>
        <div className="section__header">
          <span className="section__eyebrow section__eyebrow--cyan">
            Security &amp; Privacy
          </span>
          <h2 className="section__title">Engineered with verified backend safeguards</h2>
          <p className="section__subtitle">
            Every protection listed here reflects real middleware, database rules, and session
            verification implemented in the platform codebase.
          </p>
        </div>

        <div className="security-grid">
          {SECURITY_ITEMS.map((item, index) => {
            const Icon = item.icon;
            return (
              <motion.article
                key={item.title}
                className="security-card"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: index * 0.04 }}
              >
                <span className="security-card__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <h3 className="security-card__title">{item.title}</h3>
                <p className="security-card__desc">{item.description}</p>
              </motion.article>
            );
          })}
        </div>

        <div className="security-note" role="note">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>
            <strong>Transparency note:</strong> PulseLine secures data in transit with
            authenticated API and WebSocket sessions and protects stored credentials with
            Argon2id. End-to-end message encryption is not currently implemented.
          </span>
        </div>
      </Container>
    </section>
  );
}
