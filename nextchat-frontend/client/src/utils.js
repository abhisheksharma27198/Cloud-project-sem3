export function formatTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatRelativeTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m`;
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  if (isToday) return formatTime(dateStr);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatDateLabel(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: d.getFullYear() !== today.getFullYear() ? 'numeric' : undefined });
}

export function isSameDay(a, b) {
  if (!a || !b) return false;
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function getInitials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('') || '?';
}

const AVATAR_TONES = [
  'tone-blue',
  'tone-violet',
  'tone-emerald',
  'tone-amber',
  'tone-rose',
  'tone-cyan',
  'tone-indigo',
  'tone-teal',
];

export function getAvatarTone(seed = '') {
  const s = String(seed || 'x');
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function otherMember(convo, myId) {
  if (!convo || convo.isGroup) return null;
  return (convo.members || []).find(m => String(m._id) !== String(myId)) || null;
}

export function convoTitle(convo, myId) {
  if (!convo) return '';
  if (convo.isGroup) return convo.name || 'Group';
  const other = otherMember(convo, myId);
  return other?.name || 'Direct chat';
}

export function convoSubtitle(convo, myId) {
  if (!convo) return '';
  if (convo.isGroup) return `${(convo.members || []).length} members`;
  const other = otherMember(convo, myId);
  return other?.isOnline ? 'Online' : (other?.email || '');
}

export function isUnreadConvo(convo, myId) {
  const lm = convo?.lastMessage;
  if (!lm || !myId) return false;
  const senderId = lm.sender?._id || lm.sender;
  const readBy = (lm.readBy || []).map(String);
  return String(senderId) !== String(myId) && !readBy.includes(String(myId));
}
