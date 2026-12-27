import { Link } from 'react-router-dom';
import { ArrowLeft, Code2, ExternalLink } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Container } from '../components/ui/Container.jsx';
import { ThemeToggle } from '../components/ui/ThemeToggle.jsx';
import { APP_CONFIG } from '../config/env.js';
import '../features/landing/styles/landing.css';

const PAGE_COPY = {
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      'This page is a placeholder for the official PulseLine Privacy Policy.',
      'Before public launch, replace this notice with legal documentation covering data collection, retention, contact discovery, and voluntary live location sharing controls.',
    ],
  },
  terms: {
    title: 'Terms of Service',
    paragraphs: [
      'This page is a placeholder for the official PulseLine Terms of Service.',
      'Before public launch, replace this notice with your reviewed terms governing acceptable use, account responsibilities, and service availability.',
    ],
  },
  contact: {
    title: 'Contact',
    paragraphs: [
      'For questions, bug reports, or technical feedback about this project, please open an issue on the GitHub repository or inspect the interactive API documentation.',
    ],
  },
};

export function InfoPage({ pageKey, theme, onToggleTheme }) {
  const copy = PAGE_COPY[pageKey] ?? PAGE_COPY.contact;

  return (
    <div className="subpage">
      <header className="navbar navbar--scrolled">
        <Container className="navbar__inner">
          <Link to="/" className="navbar__brand" aria-label="Back to PulseLine home">
            <BrandLogo />
          </Link>
          <div className="navbar__actions" style={{ display: 'flex' }}>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <Button to="/" variant="ghost" size="sm">
              <ArrowLeft size={16} aria-hidden="true" />
              Home
            </Button>
          </div>
        </Container>
      </header>

      <main className="subpage__main">
        <article className="info-card">
          <h1 className="info-card__title">{copy.title}</h1>
          <div className="info-card__body">
            {copy.paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Button to="/" variant="secondary">
              <ArrowLeft size={16} aria-hidden="true" />
              Back to Home
            </Button>
            {pageKey === 'contact' && (
              <>
                <Button href={APP_CONFIG.githubUrl} target="_blank" rel="noreferrer" variant="primary">
                  <Code2 size={16} aria-hidden="true" />
                  GitHub Repository
                </Button>
                <Button href={APP_CONFIG.swaggerUrl} target="_blank" rel="noreferrer" variant="secondary">
                  API Docs
                  <ExternalLink size={15} aria-hidden="true" />
                </Button>
              </>
            )}
          </div>
        </article>
      </main>
    </div>
  );
}
