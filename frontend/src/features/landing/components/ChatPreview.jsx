import { useState } from 'react';
import {
  Check,
  CheckCheck,
  Lock,
  MapPin,
  MoreHorizontal,
  Navigation,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';

const DEMO_CONVERSATIONS = [
  {
    id: 'ananya',
    name: 'Ananya Verma',
    initials: 'AV',
    avatarClass: 'avatar--emerald',
    online: true,
    time: '19:42',
    unread: 0,
    preview: 'Sharing my live location for 1 hr',
    statusText: 'Online',
    messages: [
      {
        id: 'm1',
        direction: 'in',
        text: 'Hey! Are we still meeting near Indiranagar Metro at 8?',
        time: '19:39',
      },
      {
        id: 'm2',
        direction: 'out',
        text: 'Yes, wrapping up here. I will step out in 10 minutes.',
        time: '19:40',
        receipt: 'READ',
      },
      {
        id: 'm3',
        direction: 'in',
        type: 'live_location',
        locationTitle: 'Live Location · Demo Route',
        locationMeta: '48 min left · Updated just now',
        time: '19:42',
      },
      {
        id: 'm4',
        direction: 'out',
        text: 'Got it, see you on the route!',
        time: '19:42',
        receipt: 'DELIVERED',
      },
    ],
  },
  {
    id: 'rohan',
    name: 'Rohan Mehta',
    initials: 'RM',
    avatarClass: 'avatar--cyan',
    online: true,
    time: '19:28',
    unread: 2,
    preview: 'Sent you the updated schedule',
    statusText: 'Online',
    messages: [
      {
        id: 'r1',
        direction: 'in',
        text: 'Hey, did the Flutter build connect to Socket.IO smoothly?',
        time: '19:25',
      },
      {
        id: 'r2',
        direction: 'out',
        text: 'Yep, online status and unread badges synced instantly.',
        time: '19:26',
        receipt: 'READ',
      },
      {
        id: 'r3',
        direction: 'in',
        text: 'Sent you the updated schedule for tomorrow morning.',
        time: '19:28',
      },
    ],
  },
  {
    id: 'kavya',
    name: 'Kavya Nair',
    initials: 'KN',
    avatarClass: 'avatar--teal',
    online: false,
    time: '18:10',
    unread: 1,
    preview: 'Let me know once you reach home',
    statusText: 'Last seen today at 18:15',
    messages: [
      {
        id: 'k1',
        direction: 'in',
        text: 'Traffic looks light along the ring road right now.',
        time: '18:08',
      },
      {
        id: 'k2',
        direction: 'in',
        text: 'Let me know once you reach home safely!',
        time: '18:10',
      },
      {
        id: 'k3',
        direction: 'out',
        text: 'Will share my live location before leaving.',
        time: '18:11',
        receipt: 'SENT',
      },
    ],
  },
  {
    id: 'dev',
    name: 'Dev Patel',
    initials: 'DP',
    avatarClass: 'avatar--sky',
    online: true,
    time: '16:54',
    unread: 0,
    preview: 'Added your new contact number',
    statusText: 'Online',
    messages: [
      {
        id: 'd1',
        direction: 'in',
        text: 'Added your new contact number to my list.',
        time: '16:54',
      },
      {
        id: 'd2',
        direction: 'out',
        text: 'Awesome, we are all connected now.',
        time: '16:55',
        receipt: 'READ',
      },
    ],
  },
];

function ReceiptIcon({ status }) {
  if (status === 'READ') {
    return (
      <span className="receipt--read" title="Read" aria-label="Read">
        <CheckCheck size={14} strokeWidth={2.3} />
      </span>
    );
  }
  if (status === 'DELIVERED') {
    return (
      <span title="Delivered" aria-label="Delivered">
        <CheckCheck size={14} strokeWidth={2} />
      </span>
    );
  }
  return (
    <span title="Sent" aria-label="Sent">
      <Check size={13} strokeWidth={2} />
    </span>
  );
}

export function ChatPreview() {
  const [activeId, setActiveId] = useState(DEMO_CONVERSATIONS[0].id);
  const activeChat =
    DEMO_CONVERSATIONS.find((chat) => chat.id === activeId) ?? DEMO_CONVERSATIONS[0];

  return (
    <div className="preview-stage" aria-label="Interactive fictional chat application preview">
      <div className="preview-window">
        <div className="preview-window__bar">
          <div className="preview-window__dots" aria-hidden="true">
            <span className="preview-window__dot preview-window__dot--red" />
            <span className="preview-window__dot preview-window__dot--amber" />
            <span className="preview-window__dot preview-window__dot--green" />
          </div>
          <div className="preview-window__url">
            <Lock size={11} aria-hidden="true" />
            pulseline.app/chat
          </div>
          <span className="preview-window__tag">Demo Preview</span>
        </div>

        <div className="preview-layout">
          <aside className="chat-sidebar" aria-label="Demo conversation list">
            <div className="chat-sidebar__top">
              <div className="chat-sidebar__title-row">
                <span className="chat-sidebar__title">Conversations</span>
                <span className="chat-sidebar__sync">
                  <RefreshCw size={11} aria-hidden="true" />
                  Synced
                </span>
              </div>
              <div className="chat-search">
                <Search size={13} aria-hidden="true" />
                <span>Search contacts…</span>
              </div>
            </div>

            <div className="chat-list" role="tablist" aria-label="Sample chats">
              {DEMO_CONVERSATIONS.map((chat) => {
                const isActive = chat.id === activeChat.id;
                return (
                  <button
                    key={chat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`chat-item ${isActive ? 'chat-item--active' : ''}`}
                    onClick={() => setActiveId(chat.id)}
                  >
                    <span className={`avatar ${chat.avatarClass}`} aria-hidden="true">
                      {chat.initials}
                      <span
                        className={`avatar__status ${chat.online ? '' : 'avatar__status--away'}`}
                      />
                    </span>
                    <span className="chat-item__body">
                      <span className="chat-item__row">
                        <span className="chat-item__name">{chat.name}</span>
                        <span className="chat-item__time">{chat.time}</span>
                      </span>
                      <span className="chat-item__row">
                        <span className="chat-item__preview">{chat.preview}</span>
                        {chat.unread > 0 && (
                          <span className="unread-badge" aria-label={`${chat.unread} unread`}>
                            {chat.unread}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="chat-main" role="tabpanel">
            <div className="chat-main__header">
              <div className="chat-main__peer">
                <span className={`avatar ${activeChat.avatarClass}`} aria-hidden="true">
                  {activeChat.initials}
                  <span
                    className={`avatar__status ${activeChat.online ? '' : 'avatar__status--away'}`}
                  />
                </span>
                <div>
                  <div className="chat-main__name">{activeChat.name}</div>
                  <div className="chat-main__presence">{activeChat.statusText}</div>
                </div>
              </div>
              <div className="chat-main__actions" aria-hidden="true">
                <span className="chat-icon-pill">
                  <MapPin size={15} />
                </span>
                <span className="chat-icon-pill">
                  <ShieldCheck size={15} />
                </span>
                <span className="chat-icon-pill">
                  <MoreHorizontal size={15} />
                </span>
              </div>
            </div>

            <div className="chat-messages">
              <span className="chat-day-chip">Today · Fictional Demo Data</span>

              {activeChat.messages.map((msg) => (
                <div key={msg.id} className={`msg msg--${msg.direction}`}>
                  {msg.type === 'live_location' ? (
                    <div className="location-card">
                      <div className="location-card__map">
                        <svg viewBox="0 0 290 112" preserveAspectRatio="none" aria-hidden="true">
                          <path
                            d="M0 78 Q 68 58 124 64 T 290 36"
                            fill="none"
                            stroke="var(--map-road)"
                            strokeWidth="8"
                          />
                          <path
                            d="M65 0 L 145 112"
                            fill="none"
                            stroke="var(--map-road)"
                            strokeWidth="5"
                          />
                          <path
                            d="M42 78 Q 108 62 162 56"
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="3"
                            strokeDasharray="6 5"
                          />
                          <rect
                            x="198"
                            y="66"
                            width="68"
                            height="32"
                            rx="8"
                            fill="var(--map-park)"
                          />
                        </svg>
                        <span className="location-card__live-pill">
                          <span className="pulse-dot" />
                          LIVE
                        </span>
                        <span className="location-card__pin" aria-hidden="true">
                          <Navigation size={13} />
                        </span>
                      </div>
                      <div className="location-card__body">
                        <div>
                          <div className="location-card__title">{msg.locationTitle}</div>
                          <div className="location-card__meta">{msg.locationMeta}</div>
                        </div>
                        <span className="location-card__btn">View</span>
                      </div>
                    </div>
                  ) : (
                    <div className="msg__bubble">{msg.text}</div>
                  )}
                  <div className="msg__meta">
                    <span>{msg.time}</span>
                    {msg.direction === 'out' && <ReceiptIcon status={msg.receipt} />}
                  </div>
                </div>
              ))}
            </div>

            <div className="chat-composer" aria-hidden="true">
              <div className="chat-composer__input">Write a message…</div>
              <span className="chat-composer__send">
                <Send size={15} />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Floating mobile companion preview */}
      <div className="floating-mobile" aria-hidden="true">
        <div className="floating-mobile__screen">
          <div className="floating-mobile__notch" />
          <div className="floating-mobile__header">
            <span>PulseLine Mobile</span>
            <span className="unread-badge">3</span>
          </div>
          {DEMO_CONVERSATIONS.slice(0, 3).map((chat) => (
            <div key={chat.id} className="floating-mobile__item">
              <span
                className={`avatar ${chat.avatarClass}`}
                style={{ width: 28, height: 28, borderRadius: 9, fontSize: '0.68rem' }}
              >
                {chat.initials}
              </span>
              <div className="floating-mobile__item-info">
                <div className="floating-mobile__item-name">{chat.name}</div>
                <div className="floating-mobile__item-sub">{chat.preview}</div>
              </div>
              {chat.unread > 0 && <span className="unread-badge">{chat.unread}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
