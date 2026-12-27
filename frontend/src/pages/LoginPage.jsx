import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Container } from '../components/ui/Container.jsx';
import { ThemeToggle } from '../components/ui/ThemeToggle.jsx';
import { useAuth } from '../core/auth/AuthContext.jsx';
import '../features/landing/styles/landing.css';

export function LoginPage({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, login, expiredNotice, clearExpiredNotice } = useAuth();
  const [email, setEmail] = useState(location.state?.registeredEmail || '');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const registeredNotice = location.state?.registered
    ? 'Account created successfully. Please sign in with your credentials.'
    : '';
  const sessionNotice = location.state?.expiredNotice || expiredNotice || '';

  if (isAuthenticated) {
    return <Navigate to="/chat" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    clearExpiredNotice();
    setIsSubmitting(true);

    try {
      await login({ email, password });
      navigate('/chat', { replace: true });
    } catch (error) {
      setErrorMessage(error.message || 'Unable to sign in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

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
        <div className="auth-card">
          <BrandLogo size={38} />
          <h1 className="auth-card__title">Welcome back</h1>
          <p className="auth-card__subtitle">
            Sign in to access your PulseLine conversations and contacts.
          </p>

          {registeredNotice && !errorMessage && (
            <div className="auth-alert auth-alert--success" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{registeredNotice}</span>
            </div>
          )}

          {sessionNotice && !errorMessage && !registeredNotice && (
            <div className="auth-alert auth-alert--error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{sessionNotice}</span>
            </div>
          )}

          {errorMessage && (
            <div className="auth-alert auth-alert--error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={isSubmitting}
              style={{ width: '100%' }}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={17} className="spin" aria-hidden="true" />
                  Signing In…
                </>
              ) : (
                'Sign In'
              )}
            </Button>
          </form>

          <p className="auth-card__footer">
            New to PulseLine? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
