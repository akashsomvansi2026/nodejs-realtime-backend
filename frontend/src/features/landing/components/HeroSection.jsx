import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '../../../components/ui/Button.jsx';
import { Container } from '../../../components/ui/Container.jsx';
import { Heart, ShieldCheck, Users, MessageCircle } from 'lucide-react';
import { BrandLogo } from '../../../components/ui/BrandLogo.jsx';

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
            <span>Connect. Care. Protect.</span>
          </span>

          <h1 className="hero__title">
            Always close.{' '}
            <span className="gradient-text">Always cared for.</span>
          </h1>

          <p className="hero__description">
            Keep your loved ones close with private family circles, secure invitations, messaging and voluntary location sharing. Apne, hamesha saath.
          </p>

          <div className="hero__actions">
            <Button to="/register" variant="primary" size="lg">
              Create your family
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
              Private family circles
            </span>
            <span className="hero__meta-item">
              <CheckCircle2 size={15} aria-hidden="true" />
              User-controlled live location
            </span>
            <span className="hero__meta-item">
              <CheckCircle2 size={15} aria-hidden="true" />
              Secure invitations
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="kin-landing-preview" aria-label="Illustrative family dashboard">
            <div className="kin-preview-head"><BrandLogo size={32}/><span>Dashboard preview · Demo</span></div>
            <div className="kin-preview-family"><Heart size={34}/><div><h2>The Sharma family</h2><p>Private family circle</p></div><ShieldCheck size={26}/></div>
            <div className="kin-preview-stats"><div><Users size={20}/><strong>3</strong><span>Family members</span></div><div><MessageCircle size={20}/><strong>2</strong><span>Unread messages</span></div></div>
            <h3>Your loved ones</h3>
            {[
              ['A','Anita','Owner'],
              ['R','Raj','Member'],
              ['M','Meera','Member'],
            ].map(([initial,name,role])=><div className="kin-preview-member" key={name}><div>{initial}</div><span><strong>{name}</strong><small>{role} · Safety status unknown</small></span><ShieldCheck size={19}/></div>)}
            <p className="kin-preview-note">Your family circle is private. Location sharing is always voluntary.</p>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
