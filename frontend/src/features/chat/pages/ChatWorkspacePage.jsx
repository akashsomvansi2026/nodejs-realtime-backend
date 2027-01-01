import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Info,
  Loader2,
  LogOut,
  MapPin,
  MessageSquare,
  Send,
  User,
  Users,
  WifiOff,
} from 'lucide-react';
import { BrandLogo } from '../../../components/ui/BrandLogo.jsx';
import { ThemeToggle } from '../../../components/ui/ThemeToggle.jsx';
import { useAuth } from '../../../core/auth/AuthContext.jsx';
import { ContactsPanel } from '../../contacts/components/ContactsPanel.jsx';
import { useLiveLocation } from '../../location/hooks/useLiveLocation.js';
import { ConversationList } from '../components/ConversationList.jsx';
import { DetailsPanel } from '../components/DetailsPanel.jsx';
import { LocationShareModal } from '../components/LocationShareModal.jsx';
import { MessageBubble } from '../components/MessageBubble.jsx';
import { ProfilePanel } from '../components/ProfilePanel.jsx';
import { useChatWorkspace } from '../hooks/useChatWorkspace.js';
import { formatDateDivider, getInitials } from '../utils/formatters.js';
import '../styles/chat.css';

export function ChatWorkspacePage({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const { user, logout, refreshProfile } = useAuth();

  const [navTab, setNavTab] = useState('chats'); // 'chats' | 'contacts' | 'profile'
  const [showDetails, setShowDetails] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [composerText, setComposerText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const messagesEndRef = useRef(null);

  const workspace = useChatWorkspace(user);

  const liveLocation = useLiveLocation({
    currentUserId: user?.id,
    liveSessions: workspace.liveSessions,
    upsertLiveSession: workspace.upsertLiveSession,
    onMessageCreated: (msg) => {
      workspace.upsertMessage(msg);
      workspace.reloadConversations();
    },
  });

  // Validate session & refresh profile on mount
  useEffect(() => {
    refreshProfile().catch(() => {
      // Handled by single-flight refresh / session expiry listener
    });
  }, [refreshProfile]);

  const hasOpenThread = Boolean(workspace.activeConversationId || workspace.activeReceiver);

  // Scroll to newest message when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [workspace.activeMessages.length, workspace.activeConversationId]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    liveLocation.stopAllWatchers();
    await logout();
    navigate('/login', { replace: true });
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = composerText.trim();
    if (!text || isSending) return;
    setComposerError('');
    setComposerText('');
    setIsSending(true);
    try {
      await workspace.sendMessage(text);
    } catch (error) {
      setComposerError(error.message || 'Message could not be sent.');
    } finally {
      setIsSending(false);
    }
  };

  const isReceiverBlocked =
    workspace.activeReceiver?.userId != null &&
    workspace.blockedUserIds.has(Number(workspace.activeReceiver.userId));

  const shellClass = [
    'pl-shell',
    hasOpenThread ? 'pl-shell--chat-open' : '',
    showDetails && workspace.activeReceiver ? 'pl-shell--with-details' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={shellClass}>
      {/* Left Navigation Rail */}
      <nav className="pl-rail" aria-label="Workspace navigation">
        <div className="pl-rail__top">
          <Link to="/dashboard" className="pl-rail__brand" aria-label="Kinora dashboard" title="Kinora dashboard">
            <BrandLogo size={34} showText={false} />
          </Link>

          <button
            type="button"
            className={`pl-rail__btn ${navTab === 'chats' ? 'is-active' : ''}`}
            onClick={() => setNavTab('chats')}
            aria-label="Chats"
            title="Chats"
          >
            <MessageSquare size={20} />
            {workspace.totalUnread > 0 && (
              <span className="pl-rail__badge">
                {workspace.totalUnread > 99 ? '99+' : workspace.totalUnread}
              </span>
            )}
          </button>

          <button
            type="button"
            className={`pl-rail__btn ${navTab === 'contacts' ? 'is-active' : ''}`}
            onClick={() => setNavTab('contacts')}
            aria-label="Contacts"
            title="Contacts"
          >
            <Users size={20} />
          </button>

          <button
            type="button"
            className={`pl-rail__btn ${navTab === 'profile' ? 'is-active' : ''}`}
            onClick={() => setNavTab('profile')}
            aria-label="Account"
            title="Account"
          >
            <User size={20} />
          </button>
        </div>

        <div className="pl-rail__bottom">
          <div
            className={`pl-rail__dot pl-rail__dot--${workspace.socketStatus}`}
            title={`Real-time status: ${workspace.socketStatus}`}
            aria-label={`Real-time status: ${workspace.socketStatus}`}
          />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button
            type="button"
            className="pl-rail__btn"
            onClick={handleLogout}
            disabled={isLoggingOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={19} />
          </button>
        </div>
      </nav>

      {/* Sidebar Panel */}
      <aside className="pl-sidebar">
        {navTab === 'chats' && (
          <ConversationList
            conversations={workspace.conversations}
            loading={workspace.conversationsLoading}
            error={workspace.conversationsError}
            activeConversationId={workspace.activeConversationId}
            contacts={workspace.contacts}
            onSelectConversation={(id) => {
              setComposerError('');
              workspace.selectConversation(id);
            }}
            onNewChat={() => setNavTab('contacts')}
            onRetry={workspace.reloadConversations}
          />
        )}

        {navTab === 'contacts' && (
          <ContactsPanel
            contacts={workspace.contacts}
            loading={workspace.contactsLoading}
            error={workspace.contactsError}
            blockedUsers={workspace.blockedUsers}
            blockedLoading={workspace.blockedLoading}
            blockedUserIds={workspace.blockedUserIds}
            onStartChat={(contact) => {
              workspace.startChatWithContact(contact);
              setNavTab('chats');
            }}
            onAddContact={workspace.addContact}
            onUpdateContact={workspace.updateContact}
            onDeleteContact={workspace.deleteContact}
            onBlockUser={workspace.blockUser}
            onUnblockUser={workspace.unblockUser}
            onReload={workspace.reloadContacts}
          />
        )}

        {navTab === 'profile' && (
          <ProfilePanel
            user={user}
            socketStatus={workspace.socketStatus}
            liveSessions={workspace.liveSessions}
            theme={theme}
            onToggleTheme={onToggleTheme}
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
          />
        )}
      </aside>

      {/* Main Conversation Area */}
      <main className="pl-chat">
        {workspace.socketStatus !== 'connected' && workspace.socketStatus !== 'disconnected' && (
          <div
            className={`pl-conn-banner ${
              workspace.socketStatus === 'error' ? 'pl-conn-banner--error' : ''
            }`}
            role="status"
          >
            {workspace.socketStatus === 'error' ? (
              <>
                <WifiOff size={14} />
                <span>{workspace.socketError || 'Disconnected from real-time server. Retrying…'}</span>
              </>
            ) : (
              <>
                <Loader2 size={14} className="spin" />
                <span>
                  {workspace.socketStatus === 'reconnecting'
                    ? 'Reconnecting to Kinora…'
                    : 'Connecting to Kinora…'}
                </span>
              </>
            )}
          </div>
        )}

        {!hasOpenThread ? (
          <div className="pl-empty-chat">
            <BrandLogo size={46} showText={false} />
            <h2>Kinora Messaging</h2>
            <p>
              Select a conversation or open your contacts to send encrypted-in-transit real-time
              messages and user-controlled live location updates.
            </p>
            <button
              type="button"
              className="ui-btn ui-btn--primary"
              onClick={() => setNavTab('contacts')}
            >
              <Users size={16} /> Browse Contacts
            </button>
          </div>
        ) : (
          <>
            <header className="pl-chat__header">
              <div className="pl-chat__header-left">
                <button
                  type="button"
                  className="pl-icon-btn pl-back-btn"
                  onClick={() => {
                    workspace.clearSelection();
                    setShowDetails(false);
                  }}
                  aria-label="Back to conversations"
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="pl-avatar pl-avatar--sm">
                  {getInitials(workspace.activeReceiver?.name)}
                </div>
                <div className="pl-chat__header-info">
                  <h3>{workspace.activeReceiver?.name || 'Conversation'}</h3>
                  <span>
                    {isReceiverBlocked
                      ? 'Blocked'
                      : workspace.socketStatus === 'connected'
                        ? 'Real-time connected'
                        : 'Connecting…'}
                  </span>
                </div>
              </div>

              <div className="pl-chat__header-actions">
                <button
                  type="button"
                  className="pl-icon-btn"
                  onClick={() => {
                    liveLocation.clearLocationError();
                    setShowLocationModal(true);
                  }}
                  disabled={isReceiverBlocked}
                  title="Share location"
                  aria-label="Share location"
                >
                  <MapPin size={18} />
                </button>
                <button
                  type="button"
                  className="pl-icon-btn"
                  onClick={() => setShowDetails((prev) => !prev)}
                  title="Conversation details"
                  aria-label="Conversation details"
                >
                  <Info size={18} />
                </button>
              </div>
            </header>

            <div className="pl-messages">
              {workspace.activePagination.hasMore && (
                <button
                  type="button"
                  className="pl-chip-btn pl-load-older"
                  onClick={workspace.loadOlderMessages}
                  disabled={workspace.messagesLoading}
                >
                  {workspace.messagesLoading ? 'Loading…' : 'Load earlier messages'}
                </button>
              )}

              {workspace.messagesLoading && workspace.activeMessages.length === 0 ? (
                <div className="pl-state">
                  <Loader2 size={22} className="spin" />
                  <span>Loading messages…</span>
                </div>
              ) : workspace.messagesError ? (
                <div className="pl-state pl-state--error">
                  <span>{workspace.messagesError}</span>
                </div>
              ) : workspace.activeMessages.length === 0 ? (
                <div className="pl-state">
                  <MessageSquare size={26} />
                  <span>No messages yet. Say hello!</span>
                </div>
              ) : (
                workspace.activeMessages.map((msg, idx) => {
                  const prev = workspace.activeMessages[idx - 1];
                  const dateLabel = formatDateDivider(msg.createdAt);
                  const prevDateLabel = prev ? formatDateDivider(prev.createdAt) : '';
                  const showDivider = dateLabel && dateLabel !== prevDateLabel;
                  const liveSession = msg.liveLocationSessionId
                    ? workspace.liveSessions[msg.liveLocationSessionId]
                    : null;

                  return (
                    <Fragment key={msg.clientMessageId || msg.id}>
                      {showDivider && <div className="pl-date-divider">{dateLabel}</div>}
                      <MessageBubble
                        message={msg}
                        isMine={Number(msg.senderId) === Number(user?.id)}
                        liveSession={liveSession}
                        currentUserId={user?.id}
                        theme={theme}
                        onRetry={workspace.retryMessage}
                        onStopLiveLocation={liveLocation.stopLiveLocation}
                      />
                    </Fragment>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {composerError && (
              <div className="pl-alert pl-alert--error" style={{ margin: '0 16px 8px' }}>
                <span>{composerError}</span>
              </div>
            )}

            <form className="pl-composer" onSubmit={handleSend}>
              <button
                type="button"
                className="pl-icon-btn"
                onClick={() => {
                  liveLocation.clearLocationError();
                  setShowLocationModal(true);
                }}
                disabled={isReceiverBlocked}
                title="Share current or live location"
                aria-label="Share current or live location"
              >
                <MapPin size={18} />
              </button>
              <input
                type="text"
                placeholder={
                  isReceiverBlocked
                    ? 'Unblock this user to send messages'
                    : 'Type a message…'
                }
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                disabled={isReceiverBlocked}
                maxLength={2000}
                aria-label="Message text"
              />
              <button
                type="submit"
                className="pl-send-btn"
                disabled={!composerText.trim() || isSending || isReceiverBlocked}
                aria-label="Send message"
              >
                {isSending ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
              </button>
            </form>
          </>
        )}
      </main>

      {/* Contact / Conversation Details Panel */}
      <AnimatePresence>
        {showDetails && workspace.activeReceiver && (
          <motion.div
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 18 }}
            transition={{ duration: 0.16 }}
            style={{ display: 'contents' }}
          >
            <DetailsPanel
              receiver={workspace.activeReceiver}
              currentUserId={user?.id}
              isBlocked={isReceiverBlocked}
              liveSessions={workspace.liveSessions}
              conversationId={workspace.activeConversationId}
              onClose={() => setShowDetails(false)}
              onBlock={workspace.blockUser}
              onUnblock={workspace.unblockUser}
              onStopLiveLocation={liveLocation.stopLiveLocation}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Location Sharing Consent Modal */}
      <LocationShareModal
        isOpen={showLocationModal}
        receiverName={workspace.activeReceiver?.name || 'this contact'}
        isBusy={liveLocation.isBusy}
        error={liveLocation.locationError}
        onClose={() => setShowLocationModal(false)}
        onShareCurrent={() => liveLocation.shareCurrentLocation(workspace.activeReceiver?.userId)}
        onStartLive={(duration) =>
          liveLocation.startLiveLocation(workspace.activeReceiver?.userId, duration)
        }
      />
    </div>
  );
}
