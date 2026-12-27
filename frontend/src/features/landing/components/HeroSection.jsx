import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '../../../components/ui/Button.jsx';
import { Container } from '../../../components/ui/Container.jsx';
import { ChatPreview } from './ChatPreview.jsx';

export function HeroSection() {
  return (
    <section id="home" className="hero">
      <div className="hero__backdrop" aria-hidden="true">
        <div className="hero__orb hero__orb--emerald" />
        <div className="hero__orb hero__orb--cyan" />
        <div className="hero__grid-bg" />
      </div>

      <Container className="hero__inner">
        <motion.div
          className="hero__copy"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="hero__badge">
            <span className="hero__badge-dot" aria-hidden="true" />
            <span>Powered by Socket.IO, PostgreSQL &amp; JWT</span>
          </span>

          <h1 className="hero__title">
            Stay Connected.{' '}
            <span className="gradient-text">Wherever Life Takes You.</span>
          </h1>

          <p className="hero__description">
            Experience real-time conversations, seamless contact management, and live
            location sharing across all your devices.
          </p>

          <div className="hero__actions">
            <Button to="/register" variant="primary" size="lg">
              Get Started Free
              <ArrowRight size={18} aria-hidden="true" />
            </Button>
            <Button href="#features" variant="secondary" size="lg">
              <Sparkles size={17} aria-hidden="true" />
              Explore Features
            </Button>
          </div>

          <div className="hero__meta">
            <span className="hero__meta-item">
              <CheckCircle2 size={15} aria-hidden="true" />
              Instant Socket.IO delivery
            </span>
            <span className="hero__meta-item">
              <CheckCircle2 size={15} aria-hidden="true" />
              User-controlled live location
            </span>
            <span className="hero__meta-item">
              <CheckCircle2 size={15} aria-hidden="true" />
              Web &amp; Flutter mobile ready
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <ChatPreview />
        </motion.div>
      </Container>
    </section>
  );
}
