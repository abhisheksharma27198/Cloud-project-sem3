import { useMemo } from 'react';
import {
  MessageSquare, Users, MailCheck, Trash2, UserPlus,
  ChevronRight, Send
} from 'lucide-react';
import {
  getInitials, getAvatarTone, getGreeting,
  convoTitle, formatRelativeTime, isUnreadConvo
} from '../utils';
import { useAuth } from '../context/AuthContext';

export default function Dashboard({
  conversations = [],
  trashConversations = [],
  onOpenChat,
  onGoChats,
  onNewChat,
  onNewGroup,
  onStartDirectChat,
}) {
  const { user, isOnline, onlineIds } = useAuth();

  const totalConversations = conversations.length;
  const groupsCount = conversations.filter((c) => c.isGroup).length;
  const trashCount = trashConversations.length;

  const unreadMessages = useMemo(
    () => conversations.filter((c) => isUnreadConvo(c, user?._id)).length,
    [conversations, user?._id]
  );

  const recent = useMemo(
    () => [...conversations]
      .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
      .slice(0, 6),
    [conversations]
  );

  const contacts = useMemo(() => {
    const map = new Map();
    conversations.forEach((c) => {
      (c.members || []).forEach((m) => {
        if (!m?._id || String(m._id) === String(user?._id)) return;
        map.set(String(m._id), m);
      });
    });
    return Array.from(map.values()).sort((a, b) => {
      const aOn = isOnline(a._id) || (onlineIds || []).map(String).includes(String(a._id));
      const bOn = isOnline(b._id) || (onlineIds || []).map(String).includes(String(b._id));
      return Number(bOn) - Number(aOn);
    });
  }, [conversations, user?._id, isOnline, onlineIds]);

  const onlineContactsCount = contacts.filter(
    (m) => isOnline(m._id) || (onlineIds || []).map(String).includes(String(m._id))
  ).length;

  return (
    <div className="dashboard-page">
      <div className="dashboard-inner simple">
        <header className="dash-simple-header">
          <div>
            <h1>{getGreeting()}, {user?.name?.split(' ')[0] || 'there'}</h1>
            <p className="muted">
              {unreadMessages > 0
                ? `${unreadMessages} unread ${unreadMessages === 1 ? 'conversation' : 'conversations'} waiting.`
                : 'Your recent chats and contacts.'}
            </p>
          </div>
          <div className="dashboard-hero-actions">
            <button type="button" className="btn primary" onClick={onNewChat}>
              <UserPlus size={15} /> New Chat
            </button>
            <button type="button" className="btn secondary" onClick={onNewGroup}>
              <Users size={15} /> New Group
            </button>
          </div>
        </header>

        <section className="stats-grid compact">
          <button type="button" className="stat-card compact" onClick={() => onGoChats({ tab: 'chats', filter: 'all' })}>
            <div className="stat-icon blue"><MessageSquare size={18} /></div>
            <div>
              <div className="stat-value">{totalConversations}</div>
              <div className="stat-label">Conversations</div>
            </div>
          </button>

          <button type="button" className="stat-card compact" onClick={() => onGoChats({ tab: 'chats', filter: 'groups' })}>
            <div className="stat-icon violet"><Users size={18} /></div>
            <div>
              <div className="stat-value">{groupsCount}</div>
              <div className="stat-label">Groups</div>
            </div>
          </button>

          <button type="button" className="stat-card compact" onClick={() => onGoChats({ tab: 'chats', filter: 'unread' })}>
            <div className="stat-icon emerald"><MailCheck size={18} /></div>
            <div>
              <div className="stat-value">{unreadMessages}</div>
              <div className="stat-label">Unread</div>
            </div>
          </button>

          <button type="button" className="stat-card compact" onClick={() => onGoChats({ tab: 'trash', filter: 'all' })}>
            <div className="stat-icon rose"><Trash2 size={18} /></div>
            <div>
              <div className="stat-value">{trashCount}</div>
              <div className="stat-label">Trash</div>
            </div>
          </button>
        </section>

        <div className="dashboard-grid">
          <section className="dash-panel">
            <div className="dash-panel-header">
              <h2>Recent chats</h2>
              <button type="button" className="btn ghost small" onClick={() => onGoChats({ tab: 'chats', filter: 'all' })}>
                View all <ChevronRight size={14} />
              </button>
            </div>

            <div className="recent-list">
              {recent.length === 0 && (
                <div className="dashboard-empty simple">
                  <p className="muted" style={{ margin: 0 }}>No conversations yet. Click <strong>New Chat</strong> to get started.</p>
                </div>
              )}

              {recent.map((c) => {
                const other = !c.isGroup ? (c.members || []).find((m) => String(m._id) !== String(user?._id)) : null;
                const title = convoTitle(c, user?._id);
                const unread = isUnreadConvo(c, user?._id);
                const online = other ? isOnline(other._id) : false;
                const preview = c.lastMessage
                  ? (c.lastMessage.deletedForEveryone ? 'Message deleted' : (c.lastMessage.content || ''))
                  : 'No messages yet';
                return (
                  <button
                    key={c._id}
                    type="button"
                    className={`recent-item simple ${unread ? 'unread' : ''}`}
                    onClick={() => onOpenChat(c)}
                  >
                    <div className={`avatar sm ${c.isGroup ? 'group-avatar' : getAvatarTone(other?._id || title)}`}>
                      {c.isGroup ? <Users size={16} /> : (other?.avatar ? <img src={other.avatar} alt="" /> : getInitials(title))}
                      {!c.isGroup && <span className={`status-dot ${online ? 'online' : 'offline'}`} />}
                    </div>
                    <div className="recent-meta">
                      <div className="recent-top">
                        <span className="convo-name">{title}</span>
                        <span className="recent-time">{formatRelativeTime(c.lastMessage?.createdAt || c.updatedAt)}</span>
                      </div>
                      <div className="convo-bottom">
                        <span className="convo-preview">{preview}</span>
                        {unread && <span className="unread-dot" />}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="dash-panel">
            <div className="dash-panel-header">
              <h2>Contacts</h2>
              {onlineContactsCount > 0 && <span className="badge ai-badge">{onlineContactsCount} online</span>}
            </div>
            <div className="online-list">
              {contacts.length === 0 && (
                <div className="muted small" style={{ padding: '12px 2px' }}>
                  No contacts yet.
                </div>
              )}
              {contacts.slice(0, 8).map((m) => {
                const online = isOnline(m._id) || (onlineIds || []).map(String).includes(String(m._id));
                return (
                  <div key={m._id} className="online-item">
                    <div className={`avatar tiny ${getAvatarTone(m._id || m.name)}`}>
                      {m.avatar ? <img src={m.avatar} alt="" /> : getInitials(m.name)}
                      <span className={`status-dot ${online ? 'online' : 'offline'}`} />
                    </div>
                    <div className="online-meta">
                      <div className="member-name">{m.name}</div>
                      <div className={`member-email ${online ? 'online-text' : ''}`}>{online ? 'Online' : 'Offline'}</div>
                    </div>
                    {onStartDirectChat && (
                      <button
                        type="button"
                        className="icon-btn sm"
                        title={`Message ${m.name}`}
                        onClick={() => onStartDirectChat(m._id)}
                        aria-label={`Message ${m.name}`}
                      >
                        <Send size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
