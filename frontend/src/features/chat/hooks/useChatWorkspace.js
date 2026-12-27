import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  connectSocket,
  emitWithAck,
  subscribeSocketStatus,
} from '../../../core/socket/socketClient.js';
import { LOCATION_STATUS, SOCKET_EVENTS } from '../../../core/socket/socketEvents.js';
import {
  fetchConversationMessages,
  fetchConversations,
  fetchUnreadCount,
  markConversationRead,
} from '../api/chatApi.js';
import {
  addContact,
  blockUser,
  deleteContact,
  fetchBlockedUsers,
  fetchContacts,
  unblockUser,
  updateContact,
} from '../../contacts/api/contactsApi.js';
import {
  fetchActiveLiveLocations,
  fetchLiveLocationSession,
} from '../../location/api/locationApi.js';
import {
  compareBigIntStrings,
  createUuid,
  sortConversations,
  sortMessagesChronologically,
} from '../utils/formatters.js';

function mergeMessages(existingList, incomingMessages) {
  const byClientOrId = new Map();

  for (const msg of existingList) {
    const key = msg.clientMessageId || msg.id;
    byClientOrId.set(key, msg);
  }

  for (const msg of incomingMessages) {
    const key = msg.clientMessageId || msg.id;
    const prev = byClientOrId.get(key);
    if (!prev) {
      byClientOrId.set(key, msg);
    } else {
      // Prefer server-persisted message fields and newer receipt status
      byClientOrId.set(key, {
        ...prev,
        ...msg,
        deliveryState: 'sent',
        errorMessage: null,
      });
    }
  }

  return sortMessagesChronologically(Array.from(byClientOrId.values()));
}

export function useChatWorkspace(currentUser) {
  const currentUserId = currentUser?.id ? Number(currentUser.id) : null;

  const [socketStatus, setSocketStatus] = useState('disconnected');
  const [socketError, setSocketError] = useState('');

  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [conversationsError, setConversationsError] = useState('');

  const [totalUnread, setTotalUnread] = useState(0);

  const [activeConversationId, setActiveConversationId] = useState(null);
  const [pendingReceiver, setPendingReceiver] = useState(null); // { userId, name, phone, contactId? }

  const [messagesByConv, setMessagesByConv] = useState({});
  const [messagesPagination, setMessagesPagination] = useState({});
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState('');

  const [contacts, setContacts] = useState([]);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [contactsError, setContactsError] = useState('');

  const [blockedUsers, setBlockedUsers] = useState([]);
  const [blockedLoading, setBlockedLoading] = useState(false);

  const [liveSessions, setLiveSessions] = useState({});

  const activeConversationIdRef = useRef(activeConversationId);
  const hasConnectedOnceRef = useRef(false);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const upsertConversation = useCallback((incoming) => {
    if (!incoming?.id) return;
    setConversations((prev) => {
      const idx = prev.findIndex((c) => c.id === incoming.id);
      if (idx === -1) {
        return sortConversations([incoming, ...prev]);
      }
      const existing = prev[idx];
      const revCmp = compareBigIntStrings(incoming.revision, existing.revision);
      const seqCmp = compareBigIntStrings(
        incoming.last_message_sequence,
        existing.last_message_sequence,
      );
      if (revCmp < 0 && seqCmp <= 0) {
        return prev;
      }
      const next = [...prev];
      next[idx] = { ...existing, ...incoming };
      return sortConversations(next);
    });
  }, []);

  const upsertMessage = useCallback((incoming) => {
    if (!incoming?.conversationId) return;
    setMessagesByConv((prev) => {
      const existing = prev[incoming.conversationId] || [];
      return {
        ...prev,
        [incoming.conversationId]: mergeMessages(existing, [incoming]),
      };
    });

    // If this message belongs to the currently pending receiver, promote it to active conversation
    setPendingReceiver((pending) => {
      if (
        pending &&
        (Number(pending.userId) === Number(incoming.receiverId) ||
          Number(pending.userId) === Number(incoming.senderId))
      ) {
        setActiveConversationId(incoming.conversationId);
        return null;
      }
      return pending;
    });
  }, []);

  const upsertLiveSession = useCallback((session) => {
    if (!session?.id) return;
    setLiveSessions((prev) => {
      const existing = prev[session.id];
      if (existing) {
        const seqCmp = compareBigIntStrings(session.sequence, existing.sequence);
        if (
          existing.status !== LOCATION_STATUS.ACTIVE &&
          session.status === LOCATION_STATUS.ACTIVE
        ) {
          return prev;
        }
        if (
          seqCmp < 0 &&
          session.status === existing.status &&
          session.status === LOCATION_STATUS.ACTIVE
        ) {
          return prev;
        }
      }
      return {
        ...prev,
        [session.id]: { ...(existing || {}), ...session },
      };
    });
  }, []);

  const loadUnread = useCallback(async () => {
    try {
      const count = await fetchUnreadCount();
      setTotalUnread(count);
    } catch {
      // Non-blocking
    }
  }, []);

  const loadConversations = useCallback(async () => {
    setConversationsLoading(true);
    setConversationsError('');
    try {
      const { conversations: data } = await fetchConversations({ page: 1, limit: 100 });
      setConversations(sortConversations(data));
      loadUnread();
    } catch (error) {
      setConversationsError(error.message || 'Failed to load conversations.');
    } finally {
      setConversationsLoading(false);
    }
  }, [loadUnread]);

  const loadContacts = useCallback(async () => {
    setContactsLoading(true);
    setContactsError('');
    try {
      const { contacts: data } = await fetchContacts({ page: 1, limit: 100 });
      setContacts(data);
    } catch (error) {
      setContactsError(error.message || 'Failed to load contacts.');
    } finally {
      setContactsLoading(false);
    }
  }, []);

  const loadBlockedUsers = useCallback(async () => {
    setBlockedLoading(true);
    try {
      const { blockedUsers: data } = await fetchBlockedUsers({ page: 1, limit: 100 });
      setBlockedUsers(data);
    } catch {
      // Non-blocking
    } finally {
      setBlockedLoading(false);
    }
  }, []);

  const loadActiveLocations = useCallback(async () => {
    try {
      const { sessions } = await fetchActiveLiveLocations({ page: 1, limit: 50 });
      setLiveSessions((prev) => {
        const next = { ...prev };
        for (const session of sessions) {
          next[session.id] = session;
        }
        return next;
      });
    } catch {
      // Non-blocking
    }
  }, []);

  const acknowledgeConversationRead = useCallback(
    async (conversationId, messageId) => {
      if (!conversationId || !messageId) return;
      try {
        await emitWithAck(SOCKET_EVENTS.CHAT.CONVERSATION_READ, {
          conversationId,
          messageId,
        });
      } catch {
        // Fallback to REST read endpoint
        try {
          const data = await markConversationRead(conversationId, messageId);
          if (data?.conversation) {
            upsertConversation(data.conversation);
          }
          if (data?.message) {
            upsertMessage(data.message);
          }
          loadUnread();
        } catch {
          // Ignore receipt errors
        }
      }
    },
    [loadUnread, upsertConversation, upsertMessage],
  );

  const loadMessages = useCallback(
    async (conversationId, { page = 1, appendOlder = false } = {}) => {
      if (!conversationId) return;
      setMessagesLoading(true);
      setMessagesError('');
      try {
        const { messages } = await fetchConversationMessages(conversationId, {
          page,
          limit: 40,
        });

        setMessagesByConv((prev) => {
          const existing = appendOlder ? prev[conversationId] || [] : prev[conversationId] || [];
          return {
            ...prev,
            [conversationId]: mergeMessages(existing, messages),
          };
        });

        setMessagesPagination((prev) => ({
          ...prev,
          [conversationId]: {
            page,
            hasMore: messages.length >= 40,
          },
        }));

        // Fetch details for any live location messages missing session state
        const liveIds = messages
          .filter((m) => m.messageType === 'LIVE_LOCATION' && m.liveLocationSessionId)
          .map((m) => m.liveLocationSessionId);
        for (const sessionId of new Set(liveIds)) {
          fetchLiveLocationSession(sessionId)
            .then((session) => {
              if (session) upsertLiveSession(session);
            })
            .catch(() => {
              // Ended/inaccessible session
            });
        }

        // If viewing page 1 and there are unread incoming messages, mark latest as read
        if (page === 1 && activeConversationIdRef.current === conversationId) {
          const latestIncoming = messages.find(
            (m) => Number(m.senderId) !== Number(currentUserId),
          );
          if (latestIncoming && !latestIncoming.readAt) {
            acknowledgeConversationRead(conversationId, latestIncoming.id);
          }
        }
      } catch (error) {
        setMessagesError(error.message || 'Failed to load messages.');
      } finally {
        setMessagesLoading(false);
      }
    },
    [acknowledgeConversationRead, currentUserId, upsertLiveSession],
  );

  // Initial data fetch
  useEffect(() => {
    if (!currentUserId) return;
    loadConversations();
    loadContacts();
    loadBlockedUsers();
    loadActiveLocations();
  }, [currentUserId, loadConversations, loadContacts, loadBlockedUsers, loadActiveLocations]);

  // Socket.IO connection & real-time subscriptions
  useEffect(() => {
    if (!currentUserId) return undefined;

    const unsubscribeStatus = subscribeSocketStatus((status, errorMsg) => {
      setSocketStatus(status);
      setSocketError(errorMsg || '');

      if (status === 'connected') {
        if (hasConnectedOnceRef.current) {
          // Resynchronize after reconnect
          loadConversations();
          loadActiveLocations();
          if (activeConversationIdRef.current) {
            loadMessages(activeConversationIdRef.current, { page: 1 });
          }
        } else {
          hasConnectedOnceRef.current = true;
        }
      }
    });

    const socket = connectSocket();
    if (!socket) {
      return () => {
        unsubscribeStatus();
      };
    }

    const handleReceiveMessage = (message) => {
      upsertMessage(message);
      if (message?.conversationId === activeConversationIdRef.current) {
        acknowledgeConversationRead(message.conversationId, message.id);
      } else if (message?.conversationId && message?.id) {
        emitWithAck(SOCKET_EVENTS.CHAT.DELIVERED, {
          conversationId: message.conversationId,
          messageId: message.id,
        }).catch(() => {});
      }
      loadUnread();
    };

    const handleMessageStatus = (message) => {
      upsertMessage(message);
    };

    const handleConversationUpdated = (conversation) => {
      upsertConversation(conversation);
      loadUnread();
    };

    const handleConversationUnread = ({ conversationId, unreadCount, revision }) => {
      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === conversationId);
        if (idx === -1) return prev;
        const existing = prev[idx];
        if (compareBigIntStrings(revision, existing.revision) < 0) {
          return prev;
        }
        const next = [...prev];
        next[idx] = { ...existing, unreadCount, revision };
        return next;
      });
      loadUnread();
    };

    const handleLocationEvent = (session) => {
      upsertLiveSession(session);
    };

    socket.on(SOCKET_EVENTS.CHAT.RECEIVE, handleReceiveMessage);
    socket.on(SOCKET_EVENTS.CHAT.STATUS, handleMessageStatus);
    socket.on(SOCKET_EVENTS.CHAT.UPDATED, handleConversationUpdated);
    socket.on(SOCKET_EVENTS.CHAT.UNREAD, handleConversationUnread);
    socket.on(SOCKET_EVENTS.LOCATION.STARTED, handleLocationEvent);
    socket.on(SOCKET_EVENTS.LOCATION.UPDATED, handleLocationEvent);
    socket.on(SOCKET_EVENTS.LOCATION.STOPPED, handleLocationEvent);
    socket.on(SOCKET_EVENTS.LOCATION.EXPIRED, handleLocationEvent);

    return () => {
      unsubscribeStatus();
      socket.off(SOCKET_EVENTS.CHAT.RECEIVE, handleReceiveMessage);
      socket.off(SOCKET_EVENTS.CHAT.STATUS, handleMessageStatus);
      socket.off(SOCKET_EVENTS.CHAT.UPDATED, handleConversationUpdated);
      socket.off(SOCKET_EVENTS.CHAT.UNREAD, handleConversationUnread);
      socket.off(SOCKET_EVENTS.LOCATION.STARTED, handleLocationEvent);
      socket.off(SOCKET_EVENTS.LOCATION.UPDATED, handleLocationEvent);
      socket.off(SOCKET_EVENTS.LOCATION.STOPPED, handleLocationEvent);
      socket.off(SOCKET_EVENTS.LOCATION.EXPIRED, handleLocationEvent);
    };
  }, [
    currentUserId,
    acknowledgeConversationRead,
    loadActiveLocations,
    loadConversations,
    loadMessages,
    loadUnread,
    upsertConversation,
    upsertLiveSession,
    upsertMessage,
  ]);

  // Select an existing conversation
  const selectConversation = useCallback(
    (conversationId) => {
      setPendingReceiver(null);
      setActiveConversationId(conversationId);
      if (conversationId) {
        loadMessages(conversationId, { page: 1 });
      }
    },
    [loadMessages],
  );

  // Start or open a conversation with a contact
  const startChatWithContact = useCallback(
    (contact) => {
      if (!contact?.userId) return;
      const existing = conversations.find(
        (c) => Number(c.receiver_id) === Number(contact.userId),
      );
      if (existing) {
        selectConversation(existing.id);
        return;
      }
      setActiveConversationId(null);
      setPendingReceiver({
        userId: Number(contact.userId),
        name: contact.name,
        phone: contact.phone,
        contactId: contact.contactId,
        canChat: contact.canChat,
      });
    },
    [conversations, selectConversation],
  );

  const sendMessage = useCallback(
    async (text, retryTarget = null) => {
      const trimmed = String(text || '').trim();
      if (!trimmed) return;

      const activeConv = conversations.find((c) => c.id === activeConversationId);
      const receiverId =
        retryTarget?.receiverId ||
        activeConv?.receiver_id ||
        pendingReceiver?.userId;

      if (!receiverId) return;

      const clientMessageId = retryTarget?.clientMessageId || createUuid();
      const targetConvId = retryTarget?.conversationId || activeConversationId || `pending:${receiverId}`;

      const optimistic = {
        id: retryTarget?.id || clientMessageId,
        conversationId: targetConvId,
        senderId: currentUserId,
        receiverId: Number(receiverId),
        clientMessageId,
        message: trimmed,
        messageType: 'TEXT',
        createdAt: new Date().toISOString(),
        sequence: null,
        deliveredAt: null,
        readAt: null,
        status: 'SENDING',
        location: null,
        liveLocationSessionId: null,
        deliveryState: 'sending',
        errorMessage: null,
      };

      setMessagesByConv((prev) => ({
        ...prev,
        [targetConvId]: mergeMessages(prev[targetConvId] || [], [optimistic]),
      }));

      try {
        const response = await emitWithAck(SOCKET_EVENTS.CHAT.SEND, {
          receiverId: Number(receiverId),
          clientMessageId,
          message: trimmed,
        });

        const saved = response?.data;
        if (saved?.conversationId) {
          if (targetConvId.startsWith('pending:')) {
            setMessagesByConv((prev) => {
              const next = { ...prev };
              const pendingList = (next[targetConvId] || []).filter(
                (m) => m.clientMessageId !== clientMessageId,
              );
              if (pendingList.length) {
                next[targetConvId] = pendingList;
              } else {
                delete next[targetConvId];
              }
              next[saved.conversationId] = mergeMessages(next[saved.conversationId] || [], [saved]);
              return next;
            });
            setActiveConversationId(saved.conversationId);
            setPendingReceiver(null);
          } else {
            upsertMessage(saved);
          }
          loadConversations();
        }
      } catch (error) {
        setMessagesByConv((prev) => ({
          ...prev,
          [targetConvId]: (prev[targetConvId] || []).map((m) =>
            m.clientMessageId === clientMessageId
              ? {
                  ...m,
                  status: 'FAILED',
                  deliveryState: 'failed',
                  errorMessage: error.message || 'Failed to send message',
                }
              : m,
          ),
        }));
        throw error;
      }
    },
    [activeConversationId, conversations, currentUserId, loadConversations, pendingReceiver, upsertMessage],
  );

  const retryMessage = useCallback(
    async (msg) => {
      return sendMessage(msg.message, msg);
    },
    [sendMessage],
  );

  // Contact actions
  const handleAddContact = useCallback(
    async (payload) => {
      const created = await addContact(payload);
      await loadContacts();
      return created;
    },
    [loadContacts],
  );

  const handleUpdateContact = useCallback(
    async (contactId, payload) => {
      const updated = await updateContact(contactId, payload);
      await loadContacts();
      return updated;
    },
    [loadContacts],
  );

  const handleDeleteContact = useCallback(
    async (contactId) => {
      await deleteContact(contactId);
      await Promise.all([loadContacts(), loadActiveLocations()]);
    },
    [loadContacts, loadActiveLocations],
  );

  const handleBlockUser = useCallback(
    async (userId) => {
      await blockUser(userId);
      await Promise.all([loadBlockedUsers(), loadContacts(), loadActiveLocations()]);
    },
    [loadBlockedUsers, loadContacts, loadActiveLocations],
  );

  const handleUnblockUser = useCallback(
    async (userId) => {
      await unblockUser(userId);
      await Promise.all([loadBlockedUsers(), loadContacts()]);
    },
    [loadBlockedUsers, loadContacts],
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId],
  );

  const activeReceiver = useMemo(() => {
    if (activeConversation) {
      const matchingContact = contacts.find(
        (c) => Number(c.userId) === Number(activeConversation.receiver_id),
      );
      return {
        userId: Number(activeConversation.receiver_id),
        name: matchingContact?.name || activeConversation.receiver_name,
        phone: matchingContact?.phone || null,
        contactId: matchingContact?.contactId || null,
        canChat: matchingContact ? matchingContact.canChat : true,
      };
    }
    return pendingReceiver;
  }, [activeConversation, contacts, pendingReceiver]);

  const activeMessages = useMemo(() => {
    if (activeConversationId) {
      return messagesByConv[activeConversationId] || [];
    }
    if (pendingReceiver?.userId) {
      return messagesByConv[`pending:${pendingReceiver.userId}`] || [];
    }
    return [];
  }, [activeConversationId, messagesByConv, pendingReceiver]);

  const activePagination = activeConversationId
    ? messagesPagination[activeConversationId] || { page: 1, hasMore: false }
    : { page: 1, hasMore: false };

  const blockedUserIds = useMemo(
    () => new Set(blockedUsers.map((u) => Number(u.userId))),
    [blockedUsers],
  );

  return {
    socketStatus,
    socketError,
    conversations,
    conversationsLoading,
    conversationsError,
    totalUnread,
    activeConversationId,
    activeConversation,
    activeReceiver,
    activeMessages,
    activePagination,
    messagesLoading,
    messagesError,
    contacts,
    contactsLoading,
    contactsError,
    blockedUsers,
    blockedLoading,
    blockedUserIds,
    liveSessions,
    selectConversation,
    clearSelection: () => {
      setActiveConversationId(null);
      setPendingReceiver(null);
    },
    startChatWithContact,
    sendMessage,
    retryMessage,
    loadOlderMessages: () => {
      if (activeConversationId && activePagination.hasMore) {
        loadMessages(activeConversationId, {
          page: activePagination.page + 1,
          appendOlder: true,
        });
      }
    },
    reloadConversations: loadConversations,
    reloadContacts: loadContacts,
    reloadBlocked: loadBlockedUsers,
    addContact: handleAddContact,
    updateContact: handleUpdateContact,
    deleteContact: handleDeleteContact,
    blockUser: handleBlockUser,
    unblockUser: handleUnblockUser,
    upsertMessage,
    upsertLiveSession,
  };
}
