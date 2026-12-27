import {
  Ban,
  BellRing,
  CheckCheck,
  KeyRound,
  MapPin,
  MessageSquare,
  Smartphone,
  Users,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Container } from '../../../components/ui/Container.jsx';

const FEATURES = [
  {
    icon: MessageSquare,
    title: 'Real-time messaging',
    description:
      'Instant conversations powered by Socket.IO with typing indicators and live online presence.',
    accent: 'emerald',
  },
  {
    icon: Users,
    title: 'Contact management',
    description:
      'Discover registered contacts, add mobile numbers, sync your list, and start conversations.',
    accent: 'cyan',
  },
  {
    icon: MapPin,
    title: 'Live location sharing',
    description:
      'Share your current pin or live location with selected contacts for 15 minutes, 1 hour, or 8 hours.',
    accent: 'emerald',
  },
  {
    icon: CheckCheck,
    title: 'Message receipts',
    description:
      'Know the state of every message with real-time sent, delivered, and read indicators.',
    accent: 'cyan',
  },
  {
    icon: BellRing,
    title: 'Unread synchronization',
    description:
      'Keep total and per-conversation unread badges accurately synchronized across connected devices.',
    accent: 'emerald',
  },
  {
    icon: KeyRound,
    title: 'Secure authentication',
    description:
      'Argon2id password hashing paired with JWT access and refresh token session verification.',
    accent: 'cyan',
  },
  {
    icon: Ban,
    title: 'Block and unblock',
    description:
      'Control who can message or see your live location with instant block and unblock management.',
    accent: 'emerald',
  },
  {
    icon: Smartphone,
    title: 'Cross-platform access',
    description:
      'Connect through the web application and Flutter mobile client using one unified API backend.',
    accent: 'cyan',
  },
];

export function FeaturesSection() {
  return (
    <section id="features" className="section section--alt">
      <Container>
        <div className="section__header">
          <span className="section__eyebrow">Platform Capabilities</span>
          <h2 className="section__title">Everything built for real-time connection</h2>
          <p className="section__subtitle">
            Every feature below is backed directly by our Node.js, Express, PostgreSQL, and
            Socket.IO API architecture.
          </p>
        </div>

        <div className="features-grid">
          {FEATURES.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.article
                key={feature.title}
                className={`feature-card ${feature.accent === 'cyan' ? 'feature-card--cyan' : ''}`}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: index * 0.04 }}
              >
                <span className="feature-card__icon" aria-hidden="true">
                  <Icon size={22} strokeWidth={2} />
                </span>
                <h3 className="feature-card__title">{feature.title}</h3>
                <p className="feature-card__desc">{feature.description}</p>
              </motion.article>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
