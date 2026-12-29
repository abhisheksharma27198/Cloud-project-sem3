import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, X, PanelRightOpen, PanelRightClose, MoreHorizontal,
  Trash2, Copy, RotateCcw, Send, Smile, ArrowDown, ArrowLeft,
  Check, CheckCheck, Users, Sparkles, UserPlus, MessageSquareText, Ban
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  formatTime, formatDateTime, formatDateLabel, isSameDay,
  getInitials, getAvatarTone, convoTitle
} from '../utils';

const QUICK_EMOJIS = [
  '👍', '❤️', '😂', '🎉', '🔥', '👏', '🙏', '✨',
  '😊', '😍', '🤔', '😎', '🙌', '💯', '🚀', '✅',
  '😅', '😮', '😢', '👀', '💡', '📌', '⚡', '🤝',
];

function highlightText(text, query) {
  if (!query || !text) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = String(text).split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === query.toLowerCase()
      ? <mark key={idx} className="search-mark">{part}</mark>
      : part
  );
}

export default function ChatWindow({
  conversation, messages, onSend, onDelete, onRestore,
  typingUsers, onTypingStart, onTypingStop, loadingMessages,
  onDeleteConversation, onNewChat, onNewGroup,
  rightOpen = true, onToggleRight, onBackMobile, mobileHidden = false
}) {
  const { user, isOnline } = useAuth();
  const toast = useToast();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [menuMsgId, setMenuMsgId] = useState(null);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [msgSearch, setMsgSearch] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const listRef = useRef(null);
  const textareaRef = useRef(null);
  const emojiRef = useRef(null);
  const typingTimeout = useRef(null);

  // Auto-scroll when conversation changes or new messages arrive (if near bottom)
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 180 || messages.length <= 2) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, conversation?._id]);

  // Reset transient UI state on conversation switch
  useEffect(() => {
    setText('');
    setMenuMsgId(null);
    setShowChatMenu(false);
    setShowSearch(false);
    setMsgSearch('');
    setShowEmoji(false);
    setShowScrollBtn(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    setTimeout(() => {
      if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    }, 30);
  }, [conversation?._id]);

  // Close popovers on outside click / Escape
  useEffect(() => {
    const onDocClick = (e) => {
      if (emojiRef.current && !emojiRef.current.contains(e.target)) {
        setShowEmoji(false);
      }
      if (!e.target.closest?.('.msg-hover-bar') && !e.target.closest?.('.chat-header-menu-wrap')) {
        setMenuMsgId(null);
        setShowChatMenu(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMenuMsgId(null);
        setShowChatMenu(false);
        setShowEmoji(false);
        if (showSearch) {
          setShowSearch(false);
          setMsgSearch('');
        }
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [showSearch]);

  const matchCount = useMemo(() => {
    const q = msgSearch.trim().toLowerCase();
    if (!q) return 0;
    return messages.filter((m) => !m.deletedForEveryone && String(m.content || '').toLowerCase().includes(q)).length;
  }, [messages, msgSearch]);

  if (!conversation) {
    return (
      <main className={`chat-window empty ${mobileHidden ? 'mobile-hidden' : ''}`}>
        <div className="empty-state">
          <div className="brand-mark lg">NC</div>
          <h2>Your Workspace Inbox</h2>
          <p>Select a conversation from the left sidebar or start a new direct or group chat to collaborate in real time.</p>
          <div className="empty-state-actions">
            {onNewChat && (
              <button type="button" className="btn primary" onClick={onNewChat}>
                <UserPlus size={15} /> Start New Chat
              </button>
            )}
            {onNewGroup && (
              <button type="button" className="btn secondary" onClick={onNewGroup}>
                <Users size={15} /> Create Group
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  const title = convoTitle(conversation, user?._id);
  const members = conversation.members || [];
  const isGroup = conversation.isGroup;
  const other = !isGroup ? members.find((m) => String(m._id) !== String(user?._id)) : null;
  const otherOnline = other ? isOnline?.(other._id) : false;

  const autoGrow = (el) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  const handleChange = (e) => {
    setText(e.target.value);
    autoGrow(e.target);
    onTypingStart?.();
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => onTypingStop?.(), 1200);
  };

  const insertEmoji = (emoji) => {
    setText((prev) => `${prev}${emoji}`);
    setShowEmoji(false);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        autoGrow(textareaRef.current);
      }
    }, 0);
  };

  const submit = async (e) => {
    e?.preventDefault();
    const val = text.trim();
    if (!val || sending) return;
    setSending(true);
    onTypingStop?.();
    try {
      await onSend(val);
      setText('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
      setTimeout(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
      }, 40);
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBtn(distance > 200);
  };

  const scrollToBottom = () => {
    if (listRef.current) {
      listRef.current.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
    }
  };

  const copyMessage = async (content) => {
    try {
      await navigator.clipboard.writeText(content);
      toast.success('Message copied to clipboard');
    } catch {
      toast.error('Could not copy message');
    }
  };

  const canDeleteForEveryone = (msg) => {
    const isSender = String(msg.sender?._id || msg.sender) === String(user?._id);
    const isAdmin = (conversation.admins || []).map(String).includes(String(user?._id));
    return (isSender || isAdmin) && !msg.deletedForEveryone;
  };

  const canRestore = (msg) => {
    const isSender = String(msg.sender?._id || msg.sender) === String(user?._id);
    const isAdmin = (conversation.admins || []).map(String).includes(String(user?._id));
    return msg.deletedForEveryone && (isSender || isAdmin);
  };

  const typingNames = Object.values(typingUsers || {}).filter(Boolean);
  const query = msgSearch.trim();

  return (
    <main className={`chat-window ${mobileHidden ? 'mobile-hidden' : ''}`}>
      <header className="chat-header">
        <div className="chat-header-left" onClick={() => onToggleRight?.()} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onToggleRight?.()}>
          {onBackMobile && (
            <button
              type="button"
              className="icon-btn sm mobile-back-only"
              onClick={(e) => { e.stopPropagation(); onBackMobile(); }}
              aria-label="Back to conversations"
              style={{ display: mobileHidden ? 'none' : undefined }}
            >
              <ArrowLeft size={17} />
            </button>
          )}
          <div className={`avatar ${isGroup ? 'group-avatar' : getAvatarTone(other?._id || title)}`}>
            {isGroup ? <Users size={18} /> : (other?.avatar ? <img src={other.avatar} alt="" /> : getInitials(title))}
            {!isGroup && <span className={`status-dot ${otherOnline ? 'online' : 'offline'}`} />}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="chat-title">{title}</div>
            <div className={`chat-sub ${!isGroup && otherOnline ? 'online' : ''}`}>
              {isGroup
                ? `${members.length} members · ${members.map((m) => m.name).slice(0, 3).join(', ')}${members.length > 3 ? '…' : ''}`
                : (otherOnline ? 'Active now' : (other?.lastSeen ? `Last seen ${formatDateTime(other.lastSeen)}` : 'Offline'))}
            </div>
          </div>
        </div>

        <div className="chat-header-right">
          <span className="realtime-status" title="Socket.IO real-time messaging active">
            <span className="realtime-dot" aria-hidden="true" />
            <span className="realtime-label">Live</span>
          </span>

          <button
            type="button"
            className={`icon-btn bordered sm ${showSearch ? 'active' : ''}`}
            onClick={() => { setShowSearch((v) => !v); if (showSearch) setMsgSearch(''); }}
            title="Search in conversation"
            aria-label="Search messages"
          >
            <Search size={15} />
          </button>

          {onToggleRight && (
            <button
              type="button"
              className={`icon-btn bordered sm ${rightOpen ? 'active' : ''}`}
              onClick={onToggleRight}
              title={rightOpen ? 'Hide details panel' : 'Show details & AI tools'}
              aria-label="Toggle details panel"
            >
              {rightOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
            </button>
          )}

          <div className="chat-header-menu-wrap">
            <button
              type="button"
              className="icon-btn bordered sm"
              title="Conversation options"
              onClick={() => setShowChatMenu((v) => !v)}
              aria-label="Conversation options"
            >
              <MoreHorizontal size={15} />
            </button>
            {showChatMenu && (
              <div className="msg-menu convo-menu">
                <button type="button" onClick={() => { setShowChatMenu(false); onToggleRight?.(); }}>
                  <Sparkles size={14} /> Details & AI tools
                </button>
                <button
                  type="button"
                  className="danger-text"
                  onClick={() => { setShowChatMenu(false); onDeleteConversation?.(conversation); }}
                >
                  <Trash2 size={14} /> Move chat to Trash
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {showSearch && (
        <div className="chat-search-bar">
          <Search size={15} className="muted" />
          <input
            value={msgSearch}
            onChange={(e) => setMsgSearch(e.target.value)}
            placeholder="Search messages in this conversation..."
            autoFocus
          />
          {query && <span className="chat-search-count">{matchCount} {matchCount === 1 ? 'match' : 'matches'}</span>}
          <button
            type="button"
            className="icon-btn sm"
            onClick={() => { setShowSearch(false); setMsgSearch(''); }}
            aria-label="Close search"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="messages" ref={listRef} onScroll={handleScroll}>
        {loadingMessages && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '10px 4px' }}>
            {[45, 62, 38, 54].map((w, i) => (
              <div key={i} style={{ alignSelf: i % 2 ? 'flex-end' : 'flex-start', width: `${w}%`, maxWidth: 360 }}>
                <div className="skeleton" style={{ height: 48, borderRadius: 14 }} />
              </div>
            ))}
          </div>
        )}

        {!loadingMessages && messages.length === 0 && (
          <div className="empty-state" style={{ margin: 'auto' }}>
            <div className="empty-icon-circle" style={{ width: 52, height: 52 }}>
              <MessageSquareText size={22} />
            </div>
            <h2 style={{ fontSize: 18 }}>Start the conversation</h2>
            <p className="small">Send a message below to say hello to <strong>{title}</strong>.</p>
          </div>
        )}

        {!loadingMessages && messages.map((msg, idx) => {
          const prev = messages[idx - 1];
          const showDateDivider = !prev || !isSameDay(prev.createdAt, msg.createdAt);
          const senderId = String(msg.sender?._id || msg.sender || '');
          const prevSenderId = prev ? String(prev.sender?._id || prev.sender || '') : '';
          const timeGapMs = prev ? new Date(msg.createdAt) - new Date(prev.createdAt) : Infinity;
          const isGrouped = !showDateDivider && prev && prevSenderId === senderId && timeGapMs < 5 * 60 * 1000 && !prev.deletedForEveryone && !msg.deletedForEveryone;

          const mine = senderId === String(user?._id);
          const isAI = msg.messageType === 'ai' || msg.meta?.isAI;
          const deleted = msg.deletedForEveryone;
          const isMatch = query && !deleted && String(msg.content || '').toLowerCase().includes(query.toLowerCase());
          const isRead = (msg.readBy?.length || 0) > 1;

          return (
            <div key={msg._id} style={{ display: 'flex', flexDirection: 'column' }}>
              {showDateDivider && (
                <div className="date-divider">
                  <span>{formatDateLabel(msg.createdAt)}</span>
                </div>
              )}

              <div className={`msg-row ${mine ? 'mine' : 'theirs'} ${isAI ? 'ai' : ''} ${isGrouped ? 'grouped' : ''}`}>
                {!mine && (
                  isGrouped
                    ? <div className="msg-avatar-spacer" />
                    : (
                      <div className={`avatar tiny ${isAI ? 'ai-avatar' : getAvatarTone(senderId || msg.sender?.name)}`}>
                        {isAI ? <Sparkles size={14} /> : (msg.sender?.avatar ? <img src={msg.sender.avatar} alt="" /> : getInitials(msg.sender?.name))}
                      </div>
                    )
                )}

                <div className="bubble-wrap">
                  <div className={`bubble ${deleted ? 'deleted' : ''} ${isMatch ? 'match-highlight' : ''}`}>
                    {!mine && !isGrouped && (
                      <div className="bubble-top">
                        <span className="sender-name">{isAI ? 'NEXCHAT AI' : (msg.sender?.name || 'User')}</span>
                        {isAI && <span className="badge ai-badge">AI</span>}
                      </div>
                    )}

                    <div className="bubble-text">
                      {deleted
                        ? <em><Ban size={13} /> This message was deleted</em>
                        : (isMatch ? highlightText(msg.content, query) : msg.content)}
                    </div>

                    <div className="bubble-meta">
                      <span>{formatTime(msg.createdAt)}</span>
                      {msg.isRestored && !deleted && <span className="restored-tag">· restored</span>}
                      {mine && !isAI && !deleted && (
                        <span className={`ticks ${isRead ? 'read' : ''}`} title={isRead ? 'Read' : 'Sent'}>
                          {isRead ? <CheckCheck size={13} /> : <Check size={13} />}
                        </span>
                      )}
                    </div>
                  </div>

                  {!deleted && (
                    <div className={`msg-hover-bar ${menuMsgId === msg._id ? 'open' : ''}`}>
                      <button
                        type="button"
                        className="msg-action-btn"
                        title="Copy message"
                        onClick={() => copyMessage(msg.content)}
                        aria-label="Copy message"
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        className="msg-action-btn"
                        title="More actions"
                        onClick={() => setMenuMsgId(menuMsgId === msg._id ? null : msg._id)}
                        aria-label="Message actions"
                      >
                        <MoreHorizontal size={14} />
                      </button>
                      {menuMsgId === msg._id && (
                        <div className="msg-menu">
                          <button type="button" onClick={() => { copyMessage(msg.content); setMenuMsgId(null); }}>
                            <Copy size={13} /> Copy text
                          </button>
                          <button type="button" onClick={() => { onDelete(msg._id, 'me'); setMenuMsgId(null); }}>
                            <Trash2 size={13} /> Delete for me
                          </button>
                          {canDeleteForEveryone(msg) && (
                            <button
                              type="button"
                              className="danger-text"
                              onClick={() => { onDelete(msg._id, 'everyone'); setMenuMsgId(null); }}
                            >
                              <Trash2 size={13} /> Delete for everyone
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {deleted && canRestore(msg) && (
                    <button
                      type="button"
                      className="msg-action-btn restore-pill"
                      onClick={() => onRestore(msg._id)}
                      title="Restore message"
                    >
                      <RotateCcw size={12} /> Restore
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {showScrollBtn && (
        <button type="button" className="scroll-bottom-btn" onClick={scrollToBottom} aria-label="Scroll to latest messages">
          <ArrowDown size={17} />
        </button>
      )}

      <div className="typing-bar">
        {typingNames.length > 0 && (
          <div className="typing-pill">
            <span className="typing-dots" aria-hidden="true"><span /><span /><span /></span>
            <span>{typingNames.join(', ')} {typingNames.length === 1 ? 'is' : 'are'} typing</span>
          </div>
        )}
      </div>

      <div className="composer-shell" ref={emojiRef}>
        {showEmoji && (
          <div className="emoji-picker" role="dialog" aria-label="Quick emojis">
            <div className="emoji-picker-title">Quick reactions</div>
            <div className="emoji-grid">
              {QUICK_EMOJIS.map((em) => (
                <button key={em} type="button" className="emoji-btn" onClick={() => insertEmoji(em)}>
                  {em}
                </button>
              ))}
            </div>
          </div>
        )}

        <form className="composer" onSubmit={submit}>
          <button
            type="button"
            className={`icon-btn ${showEmoji ? 'active' : ''}`}
            onClick={() => setShowEmoji((v) => !v)}
            title="Add emoji"
            aria-label="Open emoji picker"
          >
            <Smile size={19} />
          </button>

          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleChange}
            onKeyDown={onKeyDown}
            placeholder={`Message ${title}...`}
            rows={1}
          />

          <button type="submit" className="btn primary send-btn" disabled={sending || !text.trim()}>
            <Send size={15} />
            <span>{sending ? 'Sending' : 'Send'}</span>
          </button>
        </form>

        <div className="composer-hint">
          <span>Press <strong>Enter</strong> to send · <strong>Shift + Enter</strong> for a new line</span>
          {text.length > 0 && <span>{text.length} chars</span>}
        </div>
      </div>
    </main>
  );
}
