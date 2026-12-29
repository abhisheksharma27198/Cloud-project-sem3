import { useState, useEffect } from 'react';
import { X, Search, Users, UserPlus, Upload, Check, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { getInitials, getAvatarTone } from '../utils';

function useEscapeClose(onClose) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
}

export function NewChatModal({ onClose, onCreated }) {
  const { isOnline } = useAuth();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creatingId, setCreatingId] = useState(null);
  const [error, setError] = useState('');

  useEscapeClose(onClose);

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get('/users', { params: { search: query } });
        if (active) setUsers(data);
      } catch {
        if (active) setError('Failed to load users. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    }, 220);
    return () => { active = false; clearTimeout(t); };
  }, [query]);

  const startChat = async (memberId) => {
    setCreatingId(memberId);
    setError('');
    try {
      const { data } = await api.post('/conversations', { memberId });
      onCreated(data);
      onClose();
    } catch (e) {
      setError(e.response?.data?.message || 'Could not create conversation');
      setCreatingId(null);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="new-chat-title">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="row gap">
            <div className="qa-icon"><UserPlus size={18} /></div>
            <div>
              <h3 id="new-chat-title">Start a new chat</h3>
              <p className="muted small" style={{ margin: 0 }}>Find a teammate by name or email</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="search-input-wrap">
          <span className="search-icon"><Search size={15} /></span>
          <input
            placeholder="Search users by name or email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          {query && (
            <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>

        {error && (
          <div className="alert error">
            <AlertCircle size={16} className="alert-icon" />
            <span>{error}</span>
          </div>
        )}

        <div className="modal-list">
          {loading && [1, 2, 3].map((i) => (
            <div key={i} className="user-row" style={{ pointerEvents: 'none' }}>
              <div className="skeleton" style={{ width: 34, height: 34, borderRadius: 10 }} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="skeleton" style={{ width: '48%', height: 13 }} />
                <div className="skeleton" style={{ width: '72%', height: 11 }} />
              </div>
            </div>
          ))}
          {!loading && users.length === 0 && (
            <div className="empty-list">No registered users match your search.</div>
          )}
          {!loading && users.map((u) => {
            const online = isOnline?.(u._id);
            const busy = creatingId === u._id;
            return (
              <button
                key={u._id}
                type="button"
                className="user-row"
                onClick={() => startChat(u._id)}
                disabled={Boolean(creatingId)}
              >
                <div className={`avatar sm ${getAvatarTone(u._id || u.name)}`}>
                  {u.avatar ? <img src={u.avatar} alt="" /> : getInitials(u.name)}
                  <span className={`status-dot ${online ? 'online' : 'offline'}`} />
                </div>
                <div className="user-row-meta">
                  <div className="user-name">{u.name}</div>
                  <div className="user-email">{u.email}</div>
                </div>
                {busy ? <Loader2 size={15} className="spin muted" /> : (online && <span className="badge ai-badge">Online</span>)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function NewGroupModal({ onClose, onCreated }) {
  const { isOnline } = useAuth();
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [knownUsers, setKnownUsers] = useState({});
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEscapeClose(onClose);

  useEffect(() => {
    let active = true;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/users', { params: { search: query } });
        if (!active) return;
        setUsers(data);
        setKnownUsers((prev) => {
          const next = { ...prev };
          data.forEach((u) => { next[u._id] = u; });
          return next;
        });
      } catch {}
      finally { if (active) setLoading(false); }
    }, 220);
    return () => { active = false; clearTimeout(t); };
  }, [query]);

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const create = async () => {
    setError('');
    if (!name.trim()) return setError('Group name is required.');
    if (selected.length < 1) return setError('Select at least one member to add.');
    setSaving(true);
    try {
      const { data } = await api.post('/conversations/group', { name: name.trim(), memberIds: selected });
      onCreated(data);
      onClose();
    } catch (e) {
      setError(e.response?.data?.message || 'Could not create group');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="new-group-title">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="row gap">
            <div className="qa-icon violet"><Users size={18} /></div>
            <div>
              <h3 id="new-group-title">Create a group</h3>
              <p className="muted small" style={{ margin: 0 }}>Bring your team together in one room</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <label className="field">
          Group name
          <input
            className="modal-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Product Launch Team"
            autoFocus
          />
        </label>

        <div className="search-input-wrap">
          <span className="search-icon"><Search size={15} /></span>
          <input
            placeholder="Search members to invite..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>

        {selected.length > 0 && (
          <div className="selected-chips">
            {selected.map((id) => (
              <span key={id} className="member-chip">
                {knownUsers[id]?.name || 'Member'}
                <button type="button" onClick={() => toggle(id)} aria-label={`Remove ${knownUsers[id]?.name || 'member'}`}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        {error && (
          <div className="alert error">
            <AlertCircle size={16} className="alert-icon" />
            <span>{error}</span>
          </div>
        )}

        <div className="modal-list">
          {loading && <div className="muted small center-pad">Loading users...</div>}
          {!loading && users.length === 0 && <div className="empty-list">No users found.</div>}
          {!loading && users.map((u) => {
            const isSelected = selected.includes(u._id);
            const online = isOnline?.(u._id);
            return (
              <button
                key={u._id}
                type="button"
                className={`user-row selectable ${isSelected ? 'selected' : ''}`}
                onClick={() => toggle(u._id)}
              >
                <div className={`avatar sm ${getAvatarTone(u._id || u.name)}`}>
                  {u.avatar ? <img src={u.avatar} alt="" /> : getInitials(u.name)}
                  <span className={`status-dot ${online ? 'online' : 'offline'}`} />
                </div>
                <div className="user-row-meta">
                  <div className="user-name">{u.name}</div>
                  <div className="user-email">{u.email}</div>
                </div>
                <span className={`badge ${isSelected ? 'primary' : ''}`}>
                  {isSelected ? <><Check size={12} /> Added</> : 'Add'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn primary" onClick={create} disabled={saving}>
            {saving ? <><Loader2 size={14} className="spin" /> Creating...</> : `Create group${selected.length ? ` (${selected.length})` : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProfileModal({ onClose }) {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEscapeClose(onClose);

  const onAvatarFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200 * 1024) {
      setError('Please choose an image smaller than 200KB.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => setAvatar(String(reader.result));
    reader.readAsDataURL(file);
  };

  const save = async () => {
    if (!name.trim() || name.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    setError('');
    setMsg('');
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), bio: bio.trim(), avatar });
      setMsg('Profile updated successfully.');
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="profile-modal-title">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 id="profile-modal-title">Your profile</h3>
            <p className="muted small" style={{ margin: 0 }}>Manage how teammates see you</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="profile-edit">
          <div className={`avatar large ${getAvatarTone(user?._id || name)}`}>
            {avatar ? <img src={avatar} alt="" /> : getInitials(name)}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{name || 'Your Name'}</div>
            <div className="muted small">JPG, PNG, or WebP · Max 200KB</div>
            <div className="row gap" style={{ marginTop: 2 }}>
              <label className="btn secondary small file-btn">
                <Upload size={13} /> Change photo
                <input type="file" accept="image/*" onChange={onAvatarFile} hidden />
              </label>
              {avatar && (
                <button type="button" className="btn ghost small" onClick={() => setAvatar('')}>
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <label className="field">
          Display name
          <input className="modal-input" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          Email address
          <input className="modal-input" value={user?.email || ''} disabled style={{ opacity: 0.7 }} />
        </label>
        <label className="field">
          <span className="field-head">
            <span>Bio</span>
            <span className="field-counter">{bio.length}/200</span>
          </span>
          <textarea
            className="modal-input"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={200}
            rows={3}
            placeholder="Share your role or what you're working on..."
          />
        </label>

        {error && (
          <div className="alert error">
            <AlertCircle size={16} className="alert-icon" />
            <span>{error}</span>
          </div>
        )}
        {msg && (
          <div className="alert success">
            <CheckCircle2 size={16} className="alert-icon" />
            <span>{msg}</span>
          </div>
        )}

        <div className="modal-footer">
          <button type="button" className="btn secondary" onClick={onClose}>Close</button>
          <button type="button" className="btn primary" onClick={save} disabled={saving}>
            {saving ? <><Loader2 size={14} className="spin" /> Saving...</> : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
