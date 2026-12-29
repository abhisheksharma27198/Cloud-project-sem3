import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('nextchat_user') || 'null'); } catch { return null; }
  });
  const [loading, setLoading] = useState(Boolean(user));
  const [onlineIds, setOnlineIds] = useState([]);
  const [socket, setSocket] = useState(null);

  // Validate token / load profile
  useEffect(() => {
    const token = localStorage.getItem('nextchat_token');
    if (!token) { setLoading(false); return; }
    api.get('/auth/me')
      .then((res) => {
        setUser(res.data);
        localStorage.setItem('nextchat_user', JSON.stringify(res.data));
      })
      .catch(() => {
        localStorage.removeItem('nextchat_token');
        localStorage.removeItem('nextchat_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  // Socket connection
  useEffect(() => {
    if (!user) return;
    const token = localStorage.getItem('nextchat_token');
    // In dev the Vite proxy handles /socket.io. You can also set VITE_SOCKET_URL=http://localhost:5000
    const socketUrl = import.meta.env.VITE_SOCKET_URL || undefined; // undefined = same origin (works with vite proxy)
    const s = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling']
    });
    setSocket(s);

    s.on('presence:update', (data) => setOnlineIds(data.onlineUsers || []));

    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [user?._id]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('nextchat_token', data.token);
    const { token, ...profile } = data;
    localStorage.setItem('nextchat_user', JSON.stringify(profile));
    setUser(profile);
    return profile;
  };

  const register = async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('nextchat_token', data.token);
    const { token, ...profile } = data;
    localStorage.setItem('nextchat_user', JSON.stringify(profile));
    setUser(profile);
    return profile;
  };

  const logout = () => {
    localStorage.removeItem('nextchat_token');
    localStorage.removeItem('nextchat_user');
    setUser(null);
  };

  const updateProfile = async (payload) => {
    const { data } = await api.put('/auth/profile', payload);
    setUser(data);
    localStorage.setItem('nextchat_user', JSON.stringify(data));
    return data;
  };

  const value = useMemo(() => ({
    user, loading, login, register, logout, updateProfile,
    socket, onlineIds, isOnline: (id) => onlineIds.map(String).includes(String(id))
  }), [user, loading, onlineIds, socket]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);


