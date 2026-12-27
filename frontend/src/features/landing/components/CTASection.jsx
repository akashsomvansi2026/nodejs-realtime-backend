import { ArrowRight, LogIn } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '../../../components/ui/Button.jsx';
import { Container } from '../../../components/ui/Container.jsx';

export function CTASection() {
  return (
    <section className="section">
      <Container>
        <motion.div
          className="cta-box"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.45 }}
        >
          <h2 className="cta-box__title">
            Your Conversations. Your Connections. Your Control.
          </h2>
          <p className="cta-box__subtitle">
            Create an account to start messaging with real-time delivery, unread sync, and
            voluntary live location sharing.
          </p>
          <div className="cta-box__actions">
            <Button to="/register" variant="primary" size="lg">
              Create Account
              <ArrowRight size={18} aria-hidden="true" />
            </Button>
            <Button to="/login" variant="secondary" size="lg">
              <LogIn size={17} aria-hidden="true" />
              Login
            </Button>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
