import { LayoutDashboard, MessageSquare, Sun, Moon, LogOut } from 'lucide-react';
import { getInitials, getAvatarTone } from '../utils';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function AppNav({ view, setView, unreadCount = 0, onOpenProfile }) {
  const { user, logout, isOnline } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const online = isOnline?.(user?._id);
  const avatarTone = getAvatarTone(user?._id || user?.name);

  return (
    <header className="app-nav">
      <div
        className="app-nav-left"
        onClick={() => setView('dashboard')}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setView('dashboard')}
        title="Go to Dashboard"
      >
        <div className="brand-mark small">NC</div>
        <div className="nav-brand">
          <div className="brand-name">NEXCHAT</div>
          <div className="brand-sub">Team Workspace</div>
        </div>
      </div>

      <nav className="app-nav-links" aria-label="Main navigation">
        <button
          type="button"
          className={`nav-link ${view === 'dashboard' ? 'active' : ''}`}
          onClick={() => setView('dashboard')}
        >
          <LayoutDashboard size={15} />
          <span className="nav-label-full">Dashboard</span>
        </button>
        <button
          type="button"
          className={`nav-link ${view === 'chats' ? 'active' : ''}`}
          onClick={() => setView('chats')}
        >
          <MessageSquare size={15} />
          <span className="nav-label-full">Messages</span>
          {unreadCount > 0 && <span className="badge count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
        </button>
      </nav>

      <div className="app-nav-right">
        <button
          type="button"
          className="icon-btn bordered"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <button
          type="button"
          className="nav-user-pill"
          onClick={() => onOpenProfile?.()}
          title="Edit profile"
        >
          <div className={`avatar tiny ${avatarTone}`}>
            {user?.avatar ? <img src={user.avatar} alt={user?.name || 'User'} /> : getInitials(user?.name)}
            <span className={`status-dot ${online ? 'online' : 'offline'}`} />
          </div>
          <div className="nav-user-meta">
            <div className="nav-user-name">{user?.name || 'User'}</div>
            <div className={`nav-user-status ${online ? 'online' : ''}`}>{online ? 'Online' : 'Offline'}</div>
          </div>
        </button>

        <button
          type="button"
          className="icon-btn bordered"
          onClick={logout}
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut size={15} />
        </button>
      </div>
    </header>
  );
}
