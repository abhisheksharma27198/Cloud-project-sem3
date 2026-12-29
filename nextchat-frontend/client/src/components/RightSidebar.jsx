import { useState } from 'react';
import {
  Info, Sparkles, RotateCcw, X, Users, Copy,
  RefreshCw, ShieldAlert, Trash2, Lightbulb, FileText, Check
} from 'lucide-react';
import { getInitials, getAvatarTone, formatDateTime, convoTitle } from '../utils';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function RightSidebar({
  conversation, onGenerateSummary, onGenerateSuggestions, onLoadDeleted,
  summary, summaries, summaryLoading, suggestions, suggestionsLoading,
  deletedItems, deletedLoading, onRestore, onPermanentDelete, onRefreshDeleted,
  open = true, onClose
}) {
  const { user, isOnline } = useAuth();
  const toast = useToast();
  const [range, setRange] = useState('last24h');
  const [tab, setTab] = useState('info'); // info | ai | deleted
  const [copiedKey, setCopiedKey] = useState(null);

  if (!open) return null;

  const copyText = async (val, key, label = 'Copied to clipboard') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      toast.success(label);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      toast.error('Could not copy text');
    }
  };

  if (!conversation) {
    return (
      <>
        <div className="right-backdrop" onClick={onClose} />
        <aside className="sidebar right">
          <div className="right-header">
            <h3>Details & Tools</h3>
            {onClose && (
              <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close panel">
                <X size={16} />
              </button>
            )}
          </div>
          <div className="right-empty">
            <div className="empty-icon-circle">
              <Info size={22} />
            </div>
            <h3>No chat selected</h3>
            <p className="muted small">Open a conversation to inspect members, run AI summaries, or restore deleted messages.</p>
          </div>
        </aside>
      </>
    );
  }

  const members = conversation.members || [];
  const other = !conversation.isGroup ? members.find((m) => String(m._id) !== String(user?._id)) : null;
  const title = convoTitle(conversation, user?._id);

  return (
    <>
      <div className="right-backdrop" onClick={onClose} />
      <aside className="sidebar right">
        <div className="right-header">
          <h3>Details & AI Tools</h3>
          {onClose && (
            <button type="button" className="icon-btn sm" onClick={onClose} aria-label="Close panel">
              <X size={16} />
            </button>
          )}
        </div>

        <div className="right-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'info'}
            className={tab === 'info' ? 'active' : ''}
            onClick={() => setTab('info')}
          >
            <Info size={13} /> Info
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ai'}
            className={tab === 'ai' ? 'active' : ''}
            onClick={() => setTab('ai')}
          >
            <Sparkles size={13} /> AI Tools
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'deleted'}
            className={tab === 'deleted' ? 'active' : ''}
            onClick={() => { setTab('deleted'); onLoadDeleted?.(); }}
          >
            <RotateCcw size={13} /> Recovery
          </button>
        </div>

        {tab === 'info' && (
          <div className="right-section">
            <div className="right-hero">
              <div className={`avatar large ${conversation.isGroup ? 'group-avatar' : getAvatarTone(other?._id || title)}`}>
                {conversation.isGroup ? <Users size={28} /> : (other?.avatar ? <img src={other.avatar} alt="" /> : getInitials(title))}
                {!conversation.isGroup && <span className={`status-dot ${isOnline?.(other?._id) ? 'online' : 'offline'}`} />}
              </div>
              <h4>{title}</h4>
              <p>{conversation.isGroup ? `Group · ${members.length} members` : (isOnline?.(other?._id) ? 'Active now' : other?.email || 'Direct message')}</p>
            </div>

            <div className="panel">
              <h4>Conversation Info</h4>
              <div className="info-row">
                <span className="label">Type</span>
                <span className="value">{conversation.isGroup ? 'Group chat' : '1-to-1 Direct'}</span>
              </div>
              <div className="info-row">
                <span className="label">Members</span>
                <span className="value">{members.length}</span>
              </div>
              {conversation.description && (
                <div className="info-row">
                  <span className="label">About</span>
                  <span className="value">{conversation.description}</span>
                </div>
              )}
              {conversation.createdAt && (
                <div className="info-row">
                  <span className="label">Created</span>
                  <span className="value">{formatDateTime(conversation.createdAt)}</span>
                </div>
              )}
            </div>

            <div className="panel">
              <h4>Members ({members.length})</h4>
              <div className="member-list">
                {members.map((m) => {
                  const isMe = String(m._id) === String(user?._id);
                  const online = isMe || isOnline?.(m._id);
                  const isMemberAdmin = (conversation.admins || []).map(String).includes(String(m._id));
                  return (
                    <div key={m._id} className="member-item">
                      <div className={`avatar tiny ${getAvatarTone(m._id || m.name)}`}>
                        {m.avatar ? <img src={m.avatar} alt="" /> : getInitials(m.name)}
                        <span className={`status-dot ${online ? 'online' : 'offline'}`} />
                      </div>
                      <div className="member-meta">
                        <div className="member-name">
                          {m.name} {isMe && <span className="muted" style={{ fontWeight: 400 }}>(you)</span>}
                        </div>
                        <div className="member-email">{m.email}</div>
                      </div>
                      {isMemberAdmin && <span className="badge primary">Admin</span>}
                      {m.email && (
                        <button
                          type="button"
                          className="icon-btn sm"
                          title="Copy email"
                          onClick={() => copyText(m.email, `email-${m._id}`, 'Email copied')}
                        >
                          {copiedKey === `email-${m._id}` ? <Check size={12} /> : <Copy size={12} />}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'ai' && (
          <div className="right-section">
            <div className="panel">
              <div className="panel-row">
                <h4 className="row gap"><FileText size={14} style={{ color: 'var(--primary)' }} /> AI Chat Summary</h4>
              </div>
              <p className="muted small" style={{ margin: '0 0 10px' }}>
                Generate a structured recap of decisions, tasks, and key points.
              </p>
              <div className="row gap">
                <select className="select-input" value={range} onChange={(e) => setRange(e.target.value)}>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="last24h">Last 24 hours</option>
                  <option value="last7d">Last 7 days</option>
                  <option value="all">All recent</option>
                </select>
                <button
                  type="button"
                  className="btn primary small"
                  onClick={() => onGenerateSummary(range === 'all' ? {} : { range })}
                  disabled={summaryLoading}
                >
                  <Sparkles size={13} /> {summaryLoading ? 'Working...' : 'Summarize'}
                </button>
              </div>

              {summaryLoading && (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div className="skeleton" style={{ height: 12, width: '90%' }} />
                  <div className="skeleton" style={{ height: 12, width: '76%' }} />
                  <div className="skeleton" style={{ height: 12, width: '60%' }} />
                </div>
              )}

              {!summaryLoading && summary && (
                <div className="ai-output">
                  <div className="ai-output-header">
                    <span>Latest summary</span>
                    <button type="button" className="icon-btn sm" title="Copy summary" onClick={() => copyText(summary, 'summary', 'Summary copied')}>
                      {copiedKey === 'summary' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                  <pre className="ai-text">{summary}</pre>
                </div>
              )}

              {summaries && summaries.length > 0 && (
                <details className="history-details">
                  <summary>Previous summaries ({summaries.length})</summary>
                  <div className="summary-history">
                    {summaries.map((s) => (
                      <div key={s._id} className="summary-item">
                        <div className="summary-meta">
                          <strong>{s.range?.label || 'Summary'}</strong>
                          <span className="muted small">{formatDateTime(s.createdAt)} · {s.requestedBy?.name || 'User'}</span>
                        </div>
                        <pre className="ai-text small">{s.summary}</pre>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>

            <div className="panel">
              <div className="panel-row">
                <h4 className="row gap"><Lightbulb size={14} style={{ color: 'var(--warning)' }} /> Smart Suggestions</h4>
              </div>
              <p className="muted small" style={{ margin: '0 0 10px' }}>
                Get reply ideas, next steps, and action items. Nothing is sent automatically.
              </p>
              <button
                type="button"
                className="btn secondary small full"
                onClick={onGenerateSuggestions}
                disabled={suggestionsLoading}
              >
                <Sparkles size={13} /> {suggestionsLoading ? 'Analyzing conversation...' : 'Generate suggestions'}
              </button>

              {suggestionsLoading && (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div className="skeleton" style={{ height: 12, width: '85%' }} />
                  <div className="skeleton" style={{ height: 12, width: '68%' }} />
                </div>
              )}

              {!suggestionsLoading && suggestions && (
                <div className="ai-output">
                  <div className="ai-output-header">
                    <span>Suggestions</span>
                    <button type="button" className="icon-btn sm" title="Copy suggestions" onClick={() => copyText(suggestions, 'suggestions', 'Suggestions copied')}>
                      {copiedKey === 'suggestions' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                  <pre className="ai-text">{suggestions}</pre>
                </div>
              )}
            </div>

            <div className="panel note">
              <div className="row gap" style={{ fontWeight: 700, fontSize: 12 }}>
                <ShieldAlert size={14} /> Privacy notice
              </div>
              <p className="small">
                Using AI tools sends relevant chat context to the configured AI provider. Use with consent for confidential discussions.
              </p>
            </div>
          </div>
        )}

        {tab === 'deleted' && (
          <div className="right-section">
            <div className="panel">
              <div className="panel-row">
                <h4>Deleted Recovery</h4>
                <button type="button" className="btn ghost small" onClick={onRefreshDeleted} disabled={deletedLoading}>
                  <RefreshCw size={12} className={deletedLoading ? 'spin' : ''} /> Refresh
                </button>
              </div>
              <p className="muted small" style={{ margin: '0 0 8px' }}>
                Messages deleted for everyone can be restored by the sender or a group admin.
              </p>

              {deletedLoading && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                  <div className="skeleton" style={{ height: 74, borderRadius: 10 }} />
                  <div className="skeleton" style={{ height: 74, borderRadius: 10 }} />
                </div>
              )}

              {!deletedLoading && (!deletedItems || deletedItems.length === 0) && (
                <div className="empty-list" style={{ padding: '20px 10px' }}>
                  <RotateCcw size={18} className="muted" />
                  <span className="small">No deleted message records for this chat.</span>
                </div>
              )}

              <div className="deleted-list">
                {(deletedItems || []).map((d) => (
                  <div key={d._id} className="deleted-item">
                    <div className="deleted-top">
                      <strong>{d.sender?.name || 'User'}</strong>
                      <span className={`badge ${d.deleteType === 'for_everyone' ? 'danger' : ''}`}>
                        {d.deleteType === 'for_everyone' ? 'Everyone' : 'For me'}
                      </span>
                    </div>
                    <div className="deleted-content">{d.content}</div>
                    <div className="deleted-meta muted small">
                      Deleted {formatDateTime(d.deletedAt)} by {d.deletedBy?.name || 'User'}
                      {d.restored && <span> · Restored {formatDateTime(d.restoredAt)}</span>}
                    </div>
                    <div className="deleted-actions">
                      {d.canRestoreNow && (
                        <button type="button" className="btn secondary small" onClick={() => onRestore(d.originalMessageId)}>
                          <RotateCcw size={12} /> Restore
                        </button>
                      )}
                      {d.deleteType === 'for_me' && String(d.deletedBy?._id || d.deletedBy) === String(user?._id) && (
                        <button type="button" className="btn ghost small danger-text" onClick={() => onPermanentDelete(d._id)}>
                          <Trash2 size={12} /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
