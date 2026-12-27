import { MotionConfig } from 'framer-motion';
import { Navbar } from '../components/Navbar.jsx';
import { HeroSection } from '../components/HeroSection.jsx';
import { FeaturesSection } from '../components/FeaturesSection.jsx';
import { LocationSection } from '../components/LocationSection.jsx';
import { HowItWorks } from '../components/HowItWorks.jsx';
import { SecuritySection } from '../components/SecuritySection.jsx';
import { PlatformSection } from '../components/PlatformSection.jsx';
import { CTASection } from '../components/CTASection.jsx';
import { Footer } from '../components/Footer.jsx';
import '../styles/landing.css';

export function LandingPage({ theme, onToggleTheme }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="landing-page">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        <Navbar theme={theme} onToggleTheme={onToggleTheme} />

        <main id="main-content">
          <HeroSection />
          <FeaturesSection />
          <LocationSection />
          <HowItWorks />
          <SecuritySection />
          <PlatformSection />
          <CTASection />
        </main>

        <Footer />
      </div>
    </MotionConfig>
  );
}
