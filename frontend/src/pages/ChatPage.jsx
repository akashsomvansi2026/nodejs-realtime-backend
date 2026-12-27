import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CheckCircle2, LogOut, MessageSquare } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Container } from '../components/ui/Container.jsx';
import { ThemeToggle } from '../components/ui/ThemeToggle.jsx';
import { loadAuthSession, logoutUser } from '../services/authApi.js';
import '../features/landing/styles/landing.css';

export function ChatPage({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const [session] = useState(() => loadAuthSession());
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logoutUser(session.refreshToken);
    navigate('/login', { replace: true });
  };

  return (
    <div className="subpage">
      <header className="navbar navbar--scrolled">
        <Container className="navbar__inner">
          <Link to="/" className="navbar__brand" aria-label="PulseLine home">
            <BrandLogo />
          </Link>
          <div className="navbar__actions" style={{ display: 'flex' }}>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              <LogOut size={15} aria-hidden="true" />
              {isLoggingOut ? 'Signing out…' : 'Logout'}
            </Button>
          </div>
        </Container>
      </header>

      <main className="subpage__main">
        <article className="info-card">
          <div className="auth-alert auth-alert--success" role="status" style={{ marginBottom: 20 }}>
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>Signed in via POST /api/v1/auth/login</span>
          </div>

          <h1 className="info-card__title">
            Welcome, {session.user.name}
          </h1>
          <div className="info-card__body">
            <p>
              <strong>Email:</strong> {session.user.email}
            </p>
            {session.user.phone && (
              <p>
                <strong>Phone:</strong> {session.user.phone}
              </p>
            )}
            <p>
              Your JWT access and refresh token session is active. This route is ready to
              host the full real-time Socket.IO chat workspace.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Button to="/" variant="secondary">
              <MessageSquare size={16} aria-hidden="true" />
              Back to Landing Page
            </Button>
            <Button type="button" variant="primary" onClick={handleLogout} disabled={isLoggingOut}>
              <LogOut size={16} aria-hidden="true" />
              Sign Out
            </Button>
          </div>
        </article>
      </main>
    </div>
  );
}
