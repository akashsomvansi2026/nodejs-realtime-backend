import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  formatConversationPreview,
  formatConversationTime,
  getInitials,
} from '../utils/formatters.js';

export function ConversationList({
  conversations,
  loading,
  error,
  activeConversationId,
  contacts,
  onSelectConversation,
  onNewChat,
  onRetry,
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const contactNameByUserId = useMemo(() => {
    const map = new Map();
    for (const c of contacts || []) {
      if (c.userId != null) {
        map.set(Number(c.userId), c.name);
      }
    }
    return map;
  }, [contacts]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => {
      const displayName = (
        contactNameByUserId.get(Number(conv.receiver_id)) ||
        conv.receiver_name ||
        ''
      ).toLowerCase();
      const preview = formatConversationPreview(conv).toLowerCase();
      return displayName.includes(q) || preview.includes(q);
    });
  }, [conversations, searchQuery, contactNameByUserId]);

  return (
    <div className="pl-pane">
      <div className="pl-pane__header">
        <div>
          <h2 className="pl-pane__title">Chats</h2>
          <p className="pl-pane__subtitle">
            {conversations.length} conversation{conversations.length === 1 ? '' : 's'}
          </p>
        </div>
        <button
          type="button"
          className="pl-icon-btn"
          onClick={onNewChat}
          title="New conversation from contacts"
          aria-label="New conversation from contacts"
        >
          <MessageSquarePlus size={18} />
        </button>
      </div>

      <div className="pl-search">
        <Search size={15} aria-hidden="true" />
        <input
          type="search"
          placeholder="Search conversations…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Search conversations"
        />
      </div>

      <div className="pl-list">
        {loading && conversations.length === 0 ? (
          <div className="pl-state">
            <Loader2 size={20} className="spin" aria-hidden="true" />
            <span>Loading conversations…</span>
          </div>
        ) : error ? (
          <div className="pl-state pl-state--error">
            <AlertCircle size={20} aria-hidden="true" />
            <span>{error}</span>
            <button type="button" className="pl-chip-btn" onClick={onRetry}>
              <RefreshCw size={13} /> Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="pl-state">
            <MessageSquarePlus size={24} aria-hidden="true" />
            <span>
              {searchQuery
                ? 'No conversations match your search.'
                : 'No conversations yet. Start chatting with a saved contact.'}
            </span>
            {!searchQuery && (
              <button type="button" className="pl-chip-btn" onClick={onNewChat}>
                Open Contacts
              </button>
            )}
          </div>
        ) : (
          filtered.map((conv) => {
            const displayName =
              contactNameByUserId.get(Number(conv.receiver_id)) ||
              conv.receiver_name ||
              'Unknown user';
            const isActive = conv.id === activeConversationId;
            const unread = Number(conv.unreadCount || 0);

            return (
              <button
                key={conv.id}
                type="button"
                className={`pl-conv-item ${isActive ? 'pl-conv-item--active' : ''}`}
                onClick={() => onSelectConversation(conv.id)}
              >
                <div className="pl-avatar" aria-hidden="true">
                  {getInitials(displayName)}
                </div>
                <div className="pl-conv-item__body">
                  <div className="pl-conv-item__top">
                    <span className="pl-conv-item__name">{displayName}</span>
                    <span className="pl-conv-item__time">
                      {formatConversationTime(conv.last_message_at || conv.created_at)}
                    </span>
                  </div>
                  <div className="pl-conv-item__bottom">
                    <span className="pl-conv-item__preview">
                      {formatConversationPreview(conv)}
                    </span>
                    {unread > 0 && (
                      <span className="pl-badge" aria-label={`${unread} unread messages`}>
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
