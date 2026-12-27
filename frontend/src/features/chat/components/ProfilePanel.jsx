import { LogOut, Mail, Phone, Shield, Wifi, WifiOff } from 'lucide-react';
import { ThemeToggle } from '../../../components/ui/ThemeToggle.jsx';
import { LOCATION_STATUS } from '../../../core/socket/socketEvents.js';
import { getInitials } from '../utils/formatters.js';

export function ProfilePanel({
  user,
  socketStatus,
  liveSessions,
  theme,
  onToggleTheme,
  onLogout,
  isLoggingOut,
}) {
  const activeCount = Object.values(liveSessions || {}).filter(
    (s) => s.status === LOCATION_STATUS.ACTIVE,
  ).length;

  return (
    <div className="pl-pane">
      <div className="pl-pane__header">
        <div>
          <h2 className="pl-pane__title">Account</h2>
          <p className="pl-pane__subtitle">Profile &amp; session controls</p>
        </div>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      <div className="pl-profile-body">
        <div className="pl-details__profile">
          <div className="pl-avatar pl-avatar--lg">{getInitials(user?.name)}</div>
          <h4>{user?.name}</h4>
          <span className="pl-details__sub">ID #{user?.id}</span>
        </div>

        <div className="pl-profile-card">
          <div className="pl-profile-row">
            <Mail size={15} />
            <span>{user?.email}</span>
          </div>
          {user?.phone && (
            <div className="pl-profile-row">
              <Phone size={15} />
              <span>{user.phone}</span>
            </div>
          )}
          <div className="pl-profile-row">
            {socketStatus === 'connected' ? <Wifi size={15} /> : <WifiOff size={15} />}
            <span>Socket: {socketStatus}</span>
          </div>
          <div className="pl-profile-row">
            <Shield size={15} />
            <span>Active live locations: {activeCount}</span>
          </div>
        </div>

        <p className="pl-hint">
          Session uses rotating refresh tokens with single-flight locking. Signing out revokes
          your session family, disconnects Socket.IO, and stops any active live location shares.
        </p>

        <button
          type="button"
          className="ui-btn pl-danger-btn"
          style={{ width: '100%' }}
          onClick={onLogout}
          disabled={isLoggingOut}
        >
          <LogOut size={16} />
          {isLoggingOut ? 'Signing out…' : 'Sign Out'}
        </button>
      </div>
    </div>
  );
}
