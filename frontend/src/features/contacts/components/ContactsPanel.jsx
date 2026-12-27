import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  Edit2,
  Loader2,
  MessageSquare,
  Search,
  ShieldOff,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { getInitials } from '../../chat/utils/formatters.js';

export function ContactsPanel({
  contacts,
  loading,
  error,
  blockedUsers,
  blockedLoading,
  blockedUserIds,
  onStartChat,
  onAddContact,
  onUpdateContact,
  onDeleteContact,
  onBlockUser,
  onUnblockUser,
  onReload,
}) {
  const [subTab, setSubTab] = useState('contacts'); // 'contacts' | 'blocked'
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [formBusy, setFormBusy] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q),
    );
  }, [contacts, search]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormBusy(true);
    try {
      await onAddContact({ name: newName, phone: newPhone });
      setNewName('');
      setNewPhone('');
      setShowAddForm(false);
    } catch (err) {
      setFormError(err.message || 'Unable to add contact.');
    } finally {
      setFormBusy(false);
    }
  };

  const handleSaveEdit = async (contactId) => {
    if (!editingName.trim()) return;
    setFormError('');
    try {
      await onUpdateContact(contactId, { name: editingName.trim() });
      setEditingId(null);
      setEditingName('');
    } catch (err) {
      setFormError(err.message || 'Unable to update contact.');
    }
  };

  return (
    <div className="pl-pane">
      <div className="pl-pane__header">
        <div>
          <h2 className="pl-pane__title">Contacts</h2>
          <p className="pl-pane__subtitle">
            {contacts.length} saved · {blockedUsers.length} blocked
          </p>
        </div>
        <button
          type="button"
          className="pl-icon-btn"
          onClick={() => {
            setSubTab('contacts');
            setShowAddForm((prev) => !prev);
            setFormError('');
          }}
          title="Add contact"
          aria-label="Add contact"
        >
          {showAddForm ? <X size={18} /> : <UserPlus size={18} />}
        </button>
      </div>

      <div className="pl-subtabs">
        <button
          type="button"
          className={subTab === 'contacts' ? 'is-active' : ''}
          onClick={() => setSubTab('contacts')}
        >
          Saved ({contacts.length})
        </button>
        <button
          type="button"
          className={subTab === 'blocked' ? 'is-active' : ''}
          onClick={() => setSubTab('blocked')}
        >
          Blocked ({blockedUsers.length})
        </button>
      </div>

      {showAddForm && subTab === 'contacts' && (
        <form className="pl-inline-form" onSubmit={handleAdd}>
          <input
            type="text"
            placeholder="Contact name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <input
            type="tel"
            placeholder="+919876543210"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            required
          />
          {formError && <p className="pl-inline-error">{formError}</p>}
          <button
            type="submit"
            className="ui-btn ui-btn--primary ui-btn--sm"
            disabled={formBusy}
            style={{ width: '100%' }}
          >
            {formBusy ? <Loader2 size={14} className="spin" /> : 'Save Contact'}
          </button>
        </form>
      )}

      {subTab === 'contacts' ? (
        <>
          <div className="pl-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search name or phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search contacts"
            />
          </div>

          <div className="pl-list">
            {formError && !showAddForm && (
              <div className="pl-alert pl-alert--error" style={{ margin: '8px 12px' }}>
                <AlertCircle size={14} />
                <span>{formError}</span>
              </div>
            )}

            {loading && contacts.length === 0 ? (
              <div className="pl-state">
                <Loader2 size={20} className="spin" />
                <span>Loading contacts…</span>
              </div>
            ) : error ? (
              <div className="pl-state pl-state--error">
                <AlertCircle size={20} />
                <span>{error}</span>
                <button type="button" className="pl-chip-btn" onClick={onReload}>
                  Retry
                </button>
              </div>
            ) : filteredContacts.length === 0 ? (
              <div className="pl-state">
                <UserPlus size={22} />
                <span>{search ? 'No contacts found.' : 'Add a contact by mobile number to start chatting.'}</span>
              </div>
            ) : (
              filteredContacts.map((contact) => {
                const isEditing = editingId === contact.contactId;
                const isBlocked =
                  contact.userId != null && blockedUserIds.has(Number(contact.userId));

                return (
                  <div key={contact.contactId} className="pl-contact-item">
                    <div className="pl-avatar pl-avatar--sm">{getInitials(contact.name)}</div>
                    <div className="pl-contact-item__body">
                      {isEditing ? (
                        <div className="pl-edit-row">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            autoFocus
                          />
                          <button
                            type="button"
                            className="pl-mini-btn"
                            onClick={() => handleSaveEdit(contact.contactId)}
                            title="Save"
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            className="pl-mini-btn"
                            onClick={() => setEditingId(null)}
                            title="Cancel"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="pl-contact-item__name">{contact.name}</div>
                          <div className="pl-contact-item__meta">
                            <span>{contact.phone}</span>
                            {contact.isRegistered ? (
                              contact.canChat ? (
                                <span className="pl-tag pl-tag--ok">Can chat</span>
                              ) : (
                                <span className="pl-tag">
                                  {isBlocked ? 'Blocked' : 'Awaiting mutual contact'}
                                </span>
                              )
                            ) : (
                              <span className="pl-tag">Not registered</span>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                    {!isEditing && (
                      <div className="pl-contact-actions">
                        {contact.isRegistered && contact.userId != null && !isBlocked && (
                          <button
                            type="button"
                            className="pl-mini-btn pl-mini-btn--accent"
                            onClick={() => onStartChat(contact)}
                            title="Start chat"
                            aria-label={`Chat with ${contact.name}`}
                          >
                            <MessageSquare size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="pl-mini-btn"
                          onClick={() => {
                            setEditingId(contact.contactId);
                            setEditingName(contact.name);
                          }}
                          title="Edit name"
                          aria-label={`Edit ${contact.name}`}
                        >
                          <Edit2 size={14} />
                        </button>
                        {contact.isRegistered && contact.userId != null && (
                          <button
                            type="button"
                            className="pl-mini-btn"
                            onClick={() =>
                              isBlocked
                                ? onUnblockUser(contact.userId)
                                : onBlockUser(contact.userId)
                            }
                            title={isBlocked ? 'Unblock user' : 'Block user'}
                            aria-label={isBlocked ? `Unblock ${contact.name}` : `Block ${contact.name}`}
                          >
                            {isBlocked ? <ShieldOff size={14} /> : <Ban size={14} />}
                          </button>
                        )}
                        <button
                          type="button"
                          className="pl-mini-btn pl-mini-btn--danger"
                          onClick={() => onDeleteContact(contact.contactId)}
                          title="Delete contact"
                          aria-label={`Delete ${contact.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        <div className="pl-list">
          {blockedLoading && blockedUsers.length === 0 ? (
            <div className="pl-state">
              <Loader2 size={20} className="spin" />
              <span>Loading blocked users…</span>
            </div>
          ) : blockedUsers.length === 0 ? (
            <div className="pl-state">
              <ShieldOff size={22} />
              <span>No blocked users.</span>
            </div>
          ) : (
            blockedUsers.map((user) => (
              <div key={user.userId} className="pl-contact-item">
                <div className="pl-avatar pl-avatar--sm">{getInitials(user.name)}</div>
                <div className="pl-contact-item__body">
                  <div className="pl-contact-item__name">{user.name}</div>
                  <div className="pl-contact-item__meta">
                    <span>User #{user.userId}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="pl-chip-btn"
                  onClick={() => onUnblockUser(user.userId)}
                >
                  Unblock
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
