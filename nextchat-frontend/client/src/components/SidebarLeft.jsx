import { useEffect, useRef, useState } from 'react';
import {
  Search, X, UserPlus, Users, MoreHorizontal, Trash2,
  RotateCcw, MessageSquare, Pencil, Inbox
} from 'lucide-react';
import {
  getInitials, getAvatarTone, convoTitle,
  formatRelativeTime, isUnreadConvo
} from '../utils';
import { useAuth } from '../context/AuthContext';

export default function SidebarLeft({
  conversations, trashConversations, activeId, onSelect, onNewChat, onNewGroup,
  search, setSearch, onOpenProfile,
  onDeleteConversation, onRestoreConversation, onPermanentDeleteConversation,
  view, setView, filter = 'all', setFilter, mobileHidden = false
}) {
  const { user, isOnline } = useAuth();
  const [menuId, setMenuId] = useState(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setMenuId(null);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuId(null);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const list = view === 'trash' ? (trashConversations || []) : (conversations || []);
  const filtered = list.filter((c) => {
    const t = convoTitle(c, user?._id).toLowerCase();
    const preview = (c.lastMessage?.content || '').toLowerCase();
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || t.includes(q) || preview.includes(q);
    if (!matchesSearch) return false;
    if (view === 'trash') return true;
    if (filter === 'groups') return Boolean(c.isGroup);
    if (filter === 'unread') return isUnreadConvo(c, user?._id);
    return true;
  });

  const unreadTotal = (conversations || []).filter((c) => isUnreadConvo(c, user?._id)).length;

  return (
    <aside className={`sidebar left ${mobileHidden ? 'mobile-hidden' : ''}`} ref={wrapRef}>
      <div className="sidebar-top">
        <h2 className="sidebar-heading">Conversations</h2>
        <div className="sidebar-top-actions">
          <button type="button" className="icon-btn bordered sm" onClick={onNewChat} title="New direct chat" aria-label="New chat">
            <UserPlus size={15} />
          </button>
          <button type="button" className="icon-btn bordered sm" onClick={onNewGroup} title="Create group" aria-label="Create group">
            <Users size={15} />
          </button>
        </div>
      </div>

      <div
        className="profile-card"
        onClick={onOpenProfile}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onOpenProfile?.()}
        title="Click to edit your profile"
      >
        <div className={`avatar sm ${getAvatarTone(user?._id || user?.name)}`}>
          {user?.avatar ? <img src={user.avatar} alt="" /> : getInitials(user?.name)}
          <span className="status-dot online" title="You are online" />
        </div>
        <div className="profile-meta">
          <div className="profile-name">{user?.name}</div>
          <div className="profile-email">{user?.bio || user?.email}</div>
        </div>
        <Pencil size={13} className="profile-edit-icon" />
      </div>

      <div className="sidebar-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'chats'}
          className={view === 'chats' ? 'active' : ''}
          onClick={() => { setView('chats'); setMenuId(null); }}
        >
          <MessageSquare size={13} />
          <span>Chats</span>
          {unreadTotal > 0 && <span className="badge count">{unreadTotal}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'trash'}
          className={view === 'trash' ? 'active' : ''}
          onClick={() => { setView('trash'); setMenuId(null); }}
        >
          <Trash2 size={13} />
          <span>Trash</span>
          {trashConversations?.length > 0 && <span className="badge">{trashConversations.length}</span>}
        </button>
      </div>

      <div className="search-box">
        <div className="search-input-wrap">
          <span className="search-icon"><Search size={14} /></span>
          <input
            placeholder={view === 'trash' ? 'Search trash...' : 'Search chats or messages...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Clear search">
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {view === 'chats' && setFilter && (
        <div className="sidebar-filter-row">
          {['all', 'unread', 'groups'].map((f) => (
            <button
              key={f}
              type="button"
              className={`filter-pill ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? 'All' : f === 'unread' ? 'Unread' : 'Groups'}
            </button>
          ))}
        </div>
      )}

      <div className="section-label">
        <span>{view === 'trash' ? 'Recently deleted' : 'Messages'}</span>
        <span>{filtered.length}</span>
      </div>

      <div className="convo-list">
        {filtered.length === 0 && (
          <div className="empty-list">
            <div className="empty-icon-circle" style={{ width: 40, height: 40 }}>
              {view === 'trash' ? <Trash2 size={18} /> : <Inbox size={18} />}
            </div>
            <div style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
              {view === 'trash' ? 'Trash is empty' : (search || filter !== 'all' ? 'No matches found' : 'No conversations yet')}
            </div>
            <div className="small muted">
              {view === 'trash'
                ? 'Deleted conversations appear here for recovery.'
                : (search || filter !== 'all'
                  ? 'Try adjusting your search or filter.'
                  : 'Start a new direct chat or create a team group.')}
            </div>
            {view === 'chats' && !search && filter === 'all' && (
              <button type="button" className="btn primary small" onClick={onNewChat} style={{ marginTop: 4 }}>
                <UserPlus size={13} /> New Chat
              </button>
            )}
          </div>
        )}

        {filtered.map((c) => {
          const title = convoTitle(c, user?._id);
          const other = !c.isGroup ? (c.members || []).find((m) => String(m._id) !== String(user?._id)) : null;
          const online = other ? isOnline(other._id) : false;
          const last = c.lastMessage;
          const unread = view !== 'trash' && isUnreadConvo(c, user?._id);
          const isMineLast = last && String(last.sender?._id || last.sender) === String(user?._id);
          const preview = last?.deletedForEveryone
            ? 'Message was deleted'
            : last?.content
              ? (last.meta?.isAI ? `AI: ${last.content}` : (isMineLast ? `You: ${last.content}` : last.content))
              : 'No messages yet';
          const timeStr = formatRelativeTime(last?.createdAt || c.updatedAt);

          return (
            <div
              key={c._id}
              className={`convo-item ${activeId === c._id && view !== 'trash' ? 'active' : ''} ${unread ? 'unread' : ''}`}
              onClick={() => { if (view !== 'trash') onSelect(c); }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' && view !== 'trash') onSelect(c); }}
            >
              <div className={`avatar ${c.isGroup ? 'group-avatar' : getAvatarTone(other?._id || title)}`}>
                {c.isGroup ? <Users size={18} /> : (other?.avatar ? <img src={other.avatar} alt="" /> : getInitials(title))}
                {!c.isGroup && <span className={`status-dot ${online ? 'online' : 'offline'}`} />}
              </div>

              <div className="convo-meta">
                <div className="convo-top">
                  <div className="convo-name-wrap">
                    <span className="convo-name">{title}</span>
                    {c.isGroup && <span className="badge" style={{ fontSize: 9.5, padding: '1px 5px' }}>Group</span>}
                  </div>
                  <span className="convo-time">{timeStr}</span>
                </div>
                <div className="convo-bottom">
                  <div className="convo-preview">
                    {view === 'trash' ? `Deleted ${formatRelativeTime(c.deletedForMeAt)}` : preview}
                  </div>
                  {unread && <span className="unread-dot" aria-label="Unread messages" />}
                </div>
              </div>

              <div className="convo-menu-wrap" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className={`msg-action-btn convo-menu-trigger ${menuId === c._id ? 'open' : ''}`}
                  title="Conversation options"
                  onClick={() => setMenuId(menuId === c._id ? null : c._id)}
                  aria-label="Conversation options"
                >
                  <MoreHorizontal size={15} />
                </button>
                {menuId === c._id && (
                  <div className="msg-menu convo-menu">
                    {view !== 'trash' ? (
                      <button
                        type="button"
                        className="danger-text"
                        onClick={() => { setMenuId(null); onDeleteConversation(c); }}
                      >
                        <Trash2 size={14} /> Move to Trash
                      </button>
                    ) : (
                      <>
                        <button type="button" onClick={() => { setMenuId(null); onRestoreConversation(c); }}>
                          <RotateCcw size={14} /> Restore chat
                        </button>
                        <button
                          type="button"
                          className="danger-text"
                          onClick={() => { setMenuId(null); onPermanentDeleteConversation(c); }}
                        >
                          <Trash2 size={14} /> Delete permanently
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
