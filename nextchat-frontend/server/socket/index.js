const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Socket.IO handler.
 * - Authenticates sockets using JWT
 * - Manages online presence
 * - Rooms per conversation
 * - Real-time messages, typing, read/delivery events
 *
 * NOTE: This module exports an initializer. The server also emits events
 * from REST controllers via io instance attached to app (for AI responses etc.).
 */
const onlineUsers = new Map(); // userId -> Set(socketId)

function addOnline(userId, socketId) {
  const key = String(userId);
  if (!onlineUsers.has(key)) onlineUsers.set(key, new Set());
  onlineUsers.get(key).add(socketId);
}
function removeOnline(userId, socketId) {
  const key = String(userId);
  if (!onlineUsers.has(key)) return;
  onlineUsers.get(key).delete(socketId);
  if (onlineUsers.get(key).size === 0) onlineUsers.delete(key);
}
function isOnline(userId) {
  return onlineUsers.has(String(userId));
}
function getOnlineUserIds() {
  return Array.from(onlineUsers.keys());
}

const initSocket = (io) => {
  // Socket auth middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = String(socket.user._id);
    addOnline(userId, socket.id);
    socket.join(`user:${userId}`); // personal room

    // mark online in DB (best-effort)
    await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() }).catch(() => {});

    // Broadcast presence
    io.emit('presence:update', { userId, isOnline: true, onlineUsers: getOnlineUserIds() });
    console.log(`Socket connected: ${socket.user.name} (${socket.id})`);

    // Join a conversation room (client should call after opening a chat)
    socket.on('conversation:join', (conversationId) => {
      if (conversationId) socket.join(`conversation:${conversationId}`);
    });

    socket.on('conversation:leave', (conversationId) => {
      if (conversationId) socket.leave(`conversation:${conversationId}`);
    });

    // Typing indicators
    socket.on('typing:start', ({ conversationId }) => {
      if (!conversationId) return;
      socket.to(`conversation:${conversationId}`).emit('typing:start', {
        conversationId,
        userId,
        name: socket.user.name
      });
    });

    socket.on('typing:stop', ({ conversationId }) => {
      if (!conversationId) return;
      socket.to(`conversation:${conversationId}`).emit('typing:stop', {
        conversationId,
        userId
      });
    });

    // Real-time message send (alternative to REST; we support both)
    // Payload: { conversationId, content, tempId }
    socket.on('message:send', async (payload, ack) => {
      try {
        const { conversationId, content } = payload || {};
        if (!conversationId || !content || !content.trim()) {
          return ack && ack({ error: 'conversationId and content are required' });
        }
        // Lazy-load models/controllers to avoid circular deps
        const { assertMember } = require('../controllers/conversationController');
        const Message = require('../models/Message');
        const Conversation = require('../models/Conversation');

        await assertMember(conversationId, userId);

        const message = await Message.create({
          conversation: conversationId,
          sender: userId,
          content: content.trim(),
          deliveredTo: [userId],
          readBy: [userId]
        });
        await Conversation.findByIdAndUpdate(conversationId, { lastMessage: message._id, updatedAt: new Date() });
        const populated = await Message.findById(message._id).populate('sender', 'name email avatar');

        io.to(`conversation:${conversationId}`).emit('message:new', {
          conversationId,
          message: populated
        });

        // Notify other members (basic)
        const convo = await Conversation.findById(conversationId).select('members name isGroup');
        (convo.members || []).forEach((m) => {
          const mid = String(m);
          if (mid !== userId) {
            io.to(`user:${mid}`).emit('notification:new', {
              type: 'message',
              conversationId,
              from: { _id: userId, name: socket.user.name },
              preview: content.trim().slice(0, 80)
            });
          }
        });

        ack && ack({ success: true, message: populated });
      } catch (err) {
        console.error('Socket message:send error:', err.message);
        ack && ack({ error: err.message || 'Failed to send message' });
      }
    });

    // Mark messages delivered/read (simple)
    socket.on('message:read', async ({ conversationId, messageIds }) => {
      try {
        if (!conversationId || !Array.isArray(messageIds) || messageIds.length === 0) return;
        const { assertMember } = require('../controllers/conversationController');
        const Message = require('../models/Message');
        await assertMember(conversationId, userId);
        await Message.updateMany(
          { _id: { $in: messageIds }, conversation: conversationId },
          { $addToSet: { readBy: userId, deliveredTo: userId } }
        );
        socket.to(`conversation:${conversationId}`).emit('message:read', {
          conversationId,
          messageIds,
          userId
        });
      } catch (err) {
        console.error('message:read error:', err.message);
      }
    });

    socket.on('disconnect', async () => {
      removeOnline(userId, socket.id);
      const stillOnline = isOnline(userId);
      if (!stillOnline) {
        await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() }).catch(() => {});
        io.emit('presence:update', { userId, isOnline: false, lastSeen: new Date().toISOString(), onlineUsers: getOnlineUserIds() });
      }
      console.log(`Socket disconnected: ${socket.user.name} (${socket.id})`);
    });
  });
};

module.exports = { initSocket, getOnlineUserIds };
