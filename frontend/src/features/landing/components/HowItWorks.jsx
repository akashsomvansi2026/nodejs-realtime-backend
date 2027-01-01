import { MapPin, MessageCircle, UserPlus, UserRoundCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { Container } from '../../../components/ui/Container.jsx';

const STEPS = [
  {
    step: '01',
    icon: UserRoundCheck,
    title: 'Create your account',
    description:
      'Register with your details and sign in securely using JWT access and refresh tokens.',
  },
  {
    step: '02',
    icon: UserPlus,
    title: 'Create or join a family',
    description:
      'Create a private circle or accept an invitation code from someone you trust.',
  },
  {
    step: '03',
    icon: MessageCircle,
    title: 'Start a real-time chat',
    description:
      'Exchange instant Socket.IO messages with delivery ticks, read receipts, and unread sync.',
  },
  {
    step: '04',
    icon: MapPin,
    title: 'Share location when needed',
    description:
      'Start a voluntary, time-limited live location session and stop it whenever you want.',
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="section section--alt">
      <Container>
        <div className="section__header">
          <span className="section__eyebrow">How It Works</span>
          <h2 className="section__title">Create your private family network</h2>
          <p className="section__subtitle">
            Simple onboarding designed around private family circles and personal control.
          </p>
        </div>

        <div className="steps-grid">
          {STEPS.map((item, index) => {
            const Icon = item.icon;
            return (
              <motion.article
                key={item.step}
                className="step-card"
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: index * 0.06 }}
              >
                <div className="step-card__top">
                  <span className="step-card__num">Step {item.step}</span>
                  <span className="step-card__icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                </div>
                <h3 className="step-card__title">{item.title}</h3>
                <p className="step-card__desc">{item.description}</p>
              </motion.article>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
