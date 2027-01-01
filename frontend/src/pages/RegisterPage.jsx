import { useState } from 'react';
import { Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Container } from '../components/ui/Container.jsx';
import { ThemeToggle } from '../components/ui/ThemeToggle.jsx';
import { useAuth } from '../core/auth/AuthContext.jsx';
import '../features/landing/styles/landing.css';

export function RegisterPage({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      await register({ name, email, phone, password });
      navigate('/login', {
        replace: true,
        state: { from: location.state?.from, registered: true, registeredEmail: email.trim().toLowerCase() },
      });
    } catch (error) {
      setErrorMessage(error.message || 'Unable to create account. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="subpage">
      <header className="navbar navbar--scrolled">
        <Container className="navbar__inner">
          <Link to="/" className="navbar__brand" aria-label="Back to Kinora home">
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
          <h1 className="auth-card__title">Create your account</h1>
          <p className="auth-card__subtitle">
            Start real-time messaging and contact-controlled live location sharing.
          </p>

          {errorMessage && (
            <div className="auth-alert auth-alert--error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="register-name">Full name</label>
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                placeholder="Your name"
                minLength={2}
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="register-email">Email address</label>
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="register-phone">Mobile number (optional)</label>
              <input
                id="register-phone"
                type="tel"
                autoComplete="tel"
                placeholder="+919876543210"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="register-password">Password (minimum 8 characters)</label>
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                placeholder="Create a strong password"
                minLength={8}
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
                  Creating Account…
                </>
              ) : (
                'Create Account'
              )}
            </Button>
          </form>

          <p className="auth-card__footer">
            Already have an account? <Link to="/login">Login</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
