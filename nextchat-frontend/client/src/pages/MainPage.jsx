import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { isUnreadConvo } from '../utils';
import AppNav from '../components/AppNav';
import Dashboard from './Dashboard';
import SidebarLeft from '../components/SidebarLeft';
import ChatWindow from '../components/ChatWindow';
import RightSidebar from '../components/RightSidebar';
import ConfirmDialog from '../components/ConfirmDialog';
import { NewChatModal, NewGroupModal, ProfileModal } from '../components/Modals';

export default function MainPage() {
  const { user, socket } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const initialView = location.pathname === '/chat' ? 'chats' : 'dashboard';

  const [view, setView] = useState(initialView); // 'dashboard' | 'chats'
  const [conversations, setConversations] = useState([]);
  const [trashConversations, setTrashConversations] = useState([]);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [search, setSearch] = useState('');
  const [chatFilter, setChatFilter] = useState('all'); // all | unread | groups
  const [typingUsers, setTypingUsers] = useState({});
  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [sidebarView, setSidebarView] = useState('chats'); // chats | trash
  const [rightOpen, setRightOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 1040 : true));
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 720 : false));
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 720);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // AI / right panel state
  const [summary, setSummary] = useState('');
  const [summaries, setSummaries] = useState([]);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [suggestions, setSuggestions] = useState('');
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [deletedItems, setDeletedItems] = useState([]);
  const [deletedLoading, setDeletedLoading] = useState(false);

  const activeRef = useRef(null);
  useEffect(() => { activeRef.current = active; }, [active]);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  const unreadCount = useMemo(
    () => conversations.filter((c) => isUnreadConvo(c, user?._id)).length,
    [conversations, user?._id]
  );

  const askConfirm = useCallback((opts) => new Promise((resolve) => {
    setConfirmState({
      ...opts,
      onConfirm: () => { setConfirmState(null); resolve(true); },
      onCancel: () => { setConfirmState(null); resolve(false); },
    });
  }), []);

  const loadConversations = useCallback(async () => {
    try {
      const { data } = await api.get('/conversations');
      setConversations(data);
    } catch (e) {
      console.error('Failed to load conversations', e);
    }
  }, []);

  const loadTrash = useCallback(async () => {
    try {
      const { data } = await api.get('/conversations/trash/list');
      setTrashConversations(data);
    } catch (e) {
      console.error('Failed to load trash', e);
    }
  }, []);

  useEffect(() => { loadConversations(); loadTrash(); }, [loadConversations, loadTrash]);

  const loadMessages = useCallback(async (convoId) => {
    setLoadingMessages(true);
    try {
      const { data } = await api.get(`/messages/${convoId}`);
      setMessages(data);
      if (socket && data.length) {
        socket.emit('message:read', { conversationId: convoId, messageIds: data.map((m) => m._id) });
      }
    } catch (e) {
      console.error('Failed to load messages', e);
      setMessages([]);
      const msg = e.response?.data?.message;
      if (msg) toast.error(msg);
    } finally {
      setLoadingMessages(false);
    }
  }, [socket, toast]);

  const goToView = (nextView, opts) => {
    if (opts?.tab) setSidebarView(opts.tab);
    if (opts?.filter) setChatFilter(opts.filter);
    setView(nextView);
    navigate(nextView === 'chats' ? '/chat' : '/dashboard');
  };

  const selectConversation = async (convo) => {
    if (!convo) return;
    if (active?._id === convo._id) {
      setView('chats');
      navigate('/chat');
      return;
    }
    if (socket && active?._id) socket.emit('conversation:leave', active._id);
    setActive(convo);
    setSummary('');
    setSuggestions('');
    setDeletedItems([]);
    setSummaries([]);
    setTypingUsers({});
    setView('chats');
    navigate('/chat');
    if (socket) socket.emit('conversation:join', convo._id);
    await loadMessages(convo._id);
    api.get(`/ai/summaries/${convo._id}`).then((r) => setSummaries(r.data)).catch(() => {});
  };

  // Socket listeners
  useEffect(() => {
    if (!socket) return undefined;

    const onNew = ({ conversationId, message }) => {
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === conversationId);
        if (!exists) {
          loadConversations();
          return prev;
        }
        const copy = prev.map((c) => (
          c._id === conversationId
            ? { ...c, lastMessage: message, updatedAt: new Date().toISOString() }
            : c
        ));
        copy.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        return copy;
      });
      if (activeRef.current?._id === conversationId) {
        setMessages((prev) => (prev.some((m) => m._id === message._id) ? prev : [...prev, message]));
        socket.emit('message:read', { conversationId, messageIds: [message._id] });
      }
    };

    const onTypingStart = ({ conversationId, userId, name }) => {
      if (activeRef.current?._id !== conversationId) return;
      if (String(userId) === String(user._id)) return;
      setTypingUsers((prev) => ({ ...prev, [userId]: name }));
    };
    const onTypingStop = ({ conversationId, userId }) => {
      if (activeRef.current?._id !== conversationId) return;
      setTypingUsers((prev) => { const n = { ...prev }; delete n[userId]; return n; });
    };
    const onDeleted = ({ conversationId, messageId }) => {
      if (activeRef.current?._id !== conversationId) return;
      setMessages((prev) => prev.map((m) => (
        m._id === messageId
          ? { ...m, deletedForEveryone: true, content: 'This message was deleted', isDeletedPlaceholder: true }
          : m
      )));
    };
    const onRestored = ({ conversationId, message }) => {
      if (activeRef.current?._id !== conversationId) return;
      setMessages((prev) => prev.map((m) => (m._id === message._id ? message : m)));
    };
    const onRead = ({ conversationId, messageIds, userId }) => {
      if (activeRef.current?._id !== conversationId) return;
      setMessages((prev) => prev.map((m) => (
        messageIds.includes(m._id)
          ? { ...m, readBy: Array.from(new Set([...(m.readBy || []), userId])) }
          : m
      )));
    };
    const onPresence = () => {
      loadConversations();
    };

    socket.on('message:new', onNew);
    socket.on('typing:start', onTypingStart);
    socket.on('typing:stop', onTypingStop);
    socket.on('message:deleted', onDeleted);
    socket.on('message:restored', onRestored);
    socket.on('message:read', onRead);
    socket.on('presence:update', onPresence);

    return () => {
      socket.off('message:new', onNew);
      socket.off('typing:start', onTypingStart);
      socket.off('typing:stop', onTypingStop);
      socket.off('message:deleted', onDeleted);
      socket.off('message:restored', onRestored);
      socket.off('message:read', onRead);
      socket.off('presence:update', onPresence);
    };
  }, [socket, user?._id, loadConversations]);

  const handleSend = async (content) => {
    if (!active) return;
    try {
      const { data } = await api.post(`/messages/${active._id}`, { content });
      setMessages((prev) => (prev.some((m) => m._id === data._id) ? prev : [...prev, data]));
      setConversations((prev) => {
        const copy = prev.map((c) => (
          c._id === active._id
            ? { ...c, lastMessage: data, updatedAt: new Date().toISOString() }
            : c
        ));
        copy.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        return copy;
      });
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to send message');
    }
  };

  const handleDelete = async (messageId, scope) => {
    if (!active) return;
    const ok = await askConfirm({
      title: scope === 'everyone' ? 'Delete for everyone?' : 'Delete for you?',
      description: scope === 'everyone'
        ? 'This message will be replaced with a placeholder for everyone in the chat. You can restore it later from Recovery.'
        : 'This message will be hidden from your view only.',
      confirmLabel: 'Delete message',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/messages/${messageId}`, { data: { scope } });
      if (scope === 'me') {
        setMessages((prev) => prev.filter((m) => m._id !== messageId));
      } else {
        setMessages((prev) => prev.map((m) => (
          m._id === messageId
            ? { ...m, deletedForEveryone: true, content: 'This message was deleted' }
            : m
        )));
      }
      toast.success(scope === 'everyone' ? 'Message deleted for everyone' : 'Message removed for you');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to delete message');
    }
  };

  const handleRestore = async (messageId) => {
    try {
      const { data } = await api.post(`/messages/${messageId}/restore`);
      const msg = data.message;
      if (msg) setMessages((prev) => prev.map((m) => (m._id === msg._id ? msg : m)));
      if (active) loadDeleted();
      toast.success('Message restored');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to restore message');
    }
  };

  const loadDeleted = async () => {
    if (!active) return;
    setDeletedLoading(true);
    try {
      const { data } = await api.get(`/messages/${active._id}/deleted`);
      setDeletedItems(data);
    } catch (e) {
      console.error(e);
    } finally {
      setDeletedLoading(false);
    }
  };

  const handlePermanentDelete = async (deletedId) => {
    const ok = await askConfirm({
      title: 'Remove recovery record?',
      description: 'This permanently deletes the archived recovery entry and cannot be undone.',
      confirmLabel: 'Remove permanently',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/messages/deleted/${deletedId}/permanent`);
      setDeletedItems((prev) => prev.filter((d) => d._id !== deletedId));
      toast.success('Recovery record removed');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to remove record');
    }
  };

  const handleSummary = async (opts = {}) => {
    if (!active) return;
    setSummaryLoading(true);
    try {
      const { data } = await api.post('/ai/summary', { conversationId: active._id, ...opts });
      setSummary(data.summary);
      const hist = await api.get(`/ai/summaries/${active._id}`);
      setSummaries(hist.data);
      toast.success('Summary generated');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to generate summary');
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleSuggestions = async () => {
    if (!active) return;
    setSuggestionsLoading(true);
    try {
      const { data } = await api.get(`/ai/suggestions/${active._id}`);
      setSuggestions(data.suggestions);
      toast.success('Smart suggestions ready');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to generate suggestions');
    } finally {
      setSuggestionsLoading(false);
    }
  };

  const handleTypingStart = () => {
    if (socket && active) socket.emit('typing:start', { conversationId: active._id });
  };
  const handleTypingStop = () => {
    if (socket && active) socket.emit('typing:stop', { conversationId: active._id });
  };

  const onCreatedConvo = (convo) => {
    setConversations((prev) => (prev.find((c) => c._id === convo._id) ? prev : [convo, ...prev]));
    setSidebarView('chats');
    loadTrash();
    selectConversation(convo);
  };

  const handleStartDirectChat = async (memberId) => {
    try {
      const { data } = await api.post('/conversations', { memberId });
      onCreatedConvo(data);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not open conversation');
    }
  };

  const handleDeleteConversation = async (convo) => {
    const label = (convo.isGroup
      ? convo.name
      : (convo.members || []).find((m) => String(m._id) !== String(user._id))?.name) || 'this chat';
    const ok = await askConfirm({
      title: 'Move chat to Trash?',
      description: `"${label}" will be moved to your Trash folder. You can restore it anytime.`,
      confirmLabel: 'Move to Trash',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.post(`/conversations/${convo._id}/delete-for-me`);
      setConversations((prev) => prev.filter((c) => c._id !== convo._id));
      if (active?._id === convo._id) {
        setActive(null);
        setMessages([]);
      }
      await loadTrash();
      toast.success('Conversation moved to Trash');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to delete chat');
    }
  };

  const handleRestoreConversation = async (convo) => {
    try {
      const { data } = await api.post(`/conversations/${convo._id}/restore`);
      await loadTrash();
      await loadConversations();
      if (data.conversation) {
        setSidebarView('chats');
        selectConversation(data.conversation);
      }
      toast.success('Conversation restored');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to restore chat');
    }
  };

  const handlePermanentDeleteConversation = async (convo) => {
    const ok = await askConfirm({
      title: 'Delete permanently?',
      description: 'This chat will be permanently removed from your trash. This cannot be undone. Other members keep their copy.',
      confirmLabel: 'Delete forever',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/conversations/${convo._id}/permanent`);
      await loadTrash();
      if (active?._id === convo._id) {
        setActive(null);
        setMessages([]);
      }
      toast.success('Conversation deleted permanently');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to permanently delete chat');
    }
  };

  const handleBackMobile = () => {
    setActive(null);
  };

  return (
    <div className="app-root">
      <AppNav
        view={view}
        setView={(v) => goToView(v)}
        unreadCount={unreadCount}
        onOpenProfile={() => setShowProfile(true)}
      />

      {view === 'dashboard' ? (
        <Dashboard
          conversations={conversations}
          trashConversations={trashConversations}
          onOpenChat={selectConversation}
          onGoChats={(opts) => goToView('chats', opts)}
          onNewChat={() => setShowNewChat(true)}
          onNewGroup={() => setShowNewGroup(true)}
          onStartDirectChat={handleStartDirectChat}
        />
      ) : (
        <div className={`app-shell ${!rightOpen ? 'right-collapsed' : ''}`}>
          <SidebarLeft
            conversations={conversations}
            trashConversations={trashConversations}
            activeId={active?._id}
            onSelect={selectConversation}
            onNewChat={() => setShowNewChat(true)}
            onNewGroup={() => setShowNewGroup(true)}
            search={search}
            setSearch={setSearch}
            onOpenProfile={() => setShowProfile(true)}
            onDeleteConversation={handleDeleteConversation}
            onRestoreConversation={handleRestoreConversation}
            onPermanentDeleteConversation={handlePermanentDeleteConversation}
            view={sidebarView}
            setView={setSidebarView}
            filter={chatFilter}
            setFilter={setChatFilter}
            mobileHidden={Boolean(active)}
          />

          <ChatWindow
            conversation={active}
            messages={messages}
            onSend={handleSend}
            onDelete={handleDelete}
            onRestore={handleRestore}
            typingUsers={typingUsers}
            onTypingStart={handleTypingStart}
            onTypingStop={handleTypingStop}
            loadingMessages={loadingMessages}
            onDeleteConversation={handleDeleteConversation}
            onNewChat={() => setShowNewChat(true)}
            onNewGroup={() => setShowNewGroup(true)}
            rightOpen={rightOpen}
            onToggleRight={() => setRightOpen((v) => !v)}
            onBackMobile={isMobile ? handleBackMobile : undefined}
            mobileHidden={!active}
          />

          <RightSidebar
            open={rightOpen}
            onClose={() => setRightOpen(false)}
            conversation={active}
            onGenerateSummary={handleSummary}
            onGenerateSuggestions={handleSuggestions}
            onLoadDeleted={loadDeleted}
            summary={summary}
            summaries={summaries}
            summaryLoading={summaryLoading}
            suggestions={suggestions}
            suggestionsLoading={suggestionsLoading}
            deletedItems={deletedItems}
            deletedLoading={deletedLoading}
            onRestore={handleRestore}
            onPermanentDelete={handlePermanentDelete}
            onRefreshDeleted={loadDeleted}
          />
        </div>
      )}

      {showNewChat && <NewChatModal onClose={() => setShowNewChat(false)} onCreated={onCreatedConvo} />}
      {showNewGroup && <NewGroupModal onClose={() => setShowNewGroup(false)} onCreated={onCreatedConvo} />}
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        onConfirm={confirmState?.onConfirm}
        onCancel={confirmState?.onCancel}
      />
    </div>
  );
}
