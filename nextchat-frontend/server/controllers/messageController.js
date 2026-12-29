const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const DeletedMessage = require('../models/DeletedMessage');
const { assertMember } = require('./conversationController');

// GET /api/messages/:conversationId
const getMessages = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    await assertMember(conversationId, req.user._id);

    // exclude messages deleted for this user; for "deleted for everyone" keep a placeholder
    const messages = await Message.find({
      conversation: conversationId,
      deletedFor: { $ne: req.user._id }
    })
      .populate('sender', 'name email avatar')
      .sort({ createdAt: 1 })
      .limit(500);

    // Mask content for deleted-for-everyone messages (so other members see placeholder)
    const shaped = messages.map((m) => {
      const obj = m.toObject();
      if (obj.deletedForEveryone) {
        obj.content = 'This message was deleted';
        obj.isDeletedPlaceholder = true;
      }
      return obj;
    });

    res.json(shaped);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Server error' });
  }
};

// POST /api/messages/:conversationId
const sendMessage = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const { content } = req.body;
    const convo = await assertMember(conversationId, req.user._id);

    const message = await Message.create({
      conversation: conversationId,
      sender: req.user._id,
      content: content.trim(),
      deliveredTo: [req.user._id],
      readBy: [req.user._id]
    });

    convo.lastMessage = message._id;
    await convo.save();

    const populated = await Message.findById(message._id).populate('sender', 'name email avatar');

    // Real-time broadcast to conversation room
    const io = req.app.get('io');
    if (io) io.to(`conversation:${conversationId}`).emit('message:new', { conversationId, message: populated });

    res.status(201).json(populated);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Server error' });
  }
};

// DELETE /api/messages/:messageId  body: { scope: 'me' | 'everyone' }
const deleteMessage = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const scope = req.body.scope === 'everyone' ? 'everyone' : 'me';
    const msg = await Message.findById(messageId);
    if (!msg) return res.status(404).json({ message: 'Message not found' });

    await assertMember(msg.conversation, req.user._id);

    // Permission: "delete for everyone" only sender or group admin
    if (scope === 'everyone') {
      const convo = await Conversation.findById(msg.conversation);
      const isSender = String(msg.sender) === String(req.user._id);
      const isAdmin = (convo.admins || []).some((a) => String(a) === String(req.user._id));
      if (!isSender && !isAdmin) {
        return res.status(403).json({ message: 'Only the sender or a group admin can delete for everyone' });
      }
      msg.deletedForEveryone = true;
      msg.deletedAt = new Date();
      msg.deletedBy = req.user._id;
      await msg.save();

      await DeletedMessage.create({
        originalMessageId: msg._id,
        conversation: msg.conversation,
        sender: msg.sender,
        content: msg.content,
        messageType: msg.messageType,
        deletedBy: req.user._id,
        deleteType: 'for_everyone',
        deletedAt: msg.deletedAt,
        originalCreatedAt: msg.createdAt,
        originalMeta: msg.meta || {},
        canRestore: true
      });
    } else {
      // delete for me: just hide
      if (!msg.deletedFor.map(String).includes(String(req.user._id))) {
        msg.deletedFor.push(req.user._id);
        await msg.save();
      }
      await DeletedMessage.create({
        originalMessageId: msg._id,
        conversation: msg.conversation,
        sender: msg.sender,
        content: msg.content,
        messageType: msg.messageType,
        deletedBy: req.user._id,
        deleteType: 'for_me',
        deletedAt: new Date(),
        originalCreatedAt: msg.createdAt,
        originalMeta: msg.meta || {},
        canRestore: false // "for me" is a personal hide; restore means unhide via a different action
      });
    }

    const io = req.app.get('io');
    if (io && scope === 'everyone') {
      io.to(`conversation:${msg.conversation}`).emit('message:deleted', {
        conversationId: String(msg.conversation),
        messageId: String(msg._id),
        scope
      });
    }

    res.json({ success: true, scope, messageId: msg._id });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Server error' });
  }
};

// POST /api/messages/:messageId/restore
const restoreMessage = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const msg = await Message.findById(messageId);
    if (!msg) return res.status(404).json({ message: 'Message not found' });
    const convo = await assertMember(msg.conversation, req.user._id);

    // Only sender or admin can restore a "deleted for everyone" message
    const isSender = String(msg.sender) === String(req.user._id);
    const isAdmin = (convo.admins || []).some((a) => String(a) === String(req.user._id));
    if (!isSender && !isAdmin) {
      return res.status(403).json({ message: 'Only the sender or a group admin can restore this message' });
    }
    if (!msg.deletedForEveryone) {
      return res.status(400).json({ message: 'Message is not deleted for everyone' });
    }

    msg.deletedForEveryone = false;
    msg.isRestored = true;
    msg.restoredAt = new Date();
    msg.deletedAt = null;
    msg.deletedBy = null;
    await msg.save();

    await DeletedMessage.updateMany(
      { originalMessageId: msg._id, deleteType: 'for_everyone', restored: false },
      { $set: { restored: true, restoredAt: new Date(), restoredBy: req.user._id, canRestore: false } }
    );

    const populated = await Message.findById(msg._id).populate('sender', 'name email avatar');

    const io = req.app.get('io');
    if (io) io.to(`conversation:${msg.conversation}`).emit('message:restored', {
      conversationId: String(msg.conversation),
      message: populated
    });

    res.json({ success: true, message: populated });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Server error' });
  }
};

// GET /api/messages/:conversationId/deleted  (recovery list)
const getDeletedMessages = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const convo = await assertMember(conversationId, req.user._id);

    // A normal user sees: their own "for_me" deletions + everyone-deletions they are allowed to know about (as member)
    // Sensitive rule: only show content of messages they could access; also allow admins/senders to restore.
    const isAdmin = (convo.admins || []).some((a) => String(a) === String(req.user._id));

    const query = {
      conversation: conversationId,
      $or: [
        { deletedBy: req.user._id, deleteType: 'for_me' },
        { deleteType: 'for_everyone' } // visible to members of the conversation (they were participants)
      ]
    };

    const items = await DeletedMessage.find(query)
      .populate('sender', 'name email avatar')
      .populate('deletedBy', 'name email')
      .populate('restoredBy', 'name email')
      .sort({ deletedAt: -1 })
      .limit(100);

    // Annotate with permission flags for the UI
    const shaped = items.map((d) => {
      const obj = d.toObject();
      const isSender = String(d.sender?._id || d.sender) === String(req.user._id);
      obj.canRestoreNow = d.deleteType === 'for_everyone' && !d.restored && (isSender || isAdmin);
      return obj;
    });

    res.json(shaped);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Server error' });
  }
};

// DELETE /api/messages/deleted/:deletedId/permanent  (remove archive record for own for-me deletion)
const permanentlyDeleteArchive = async (req, res, next) => {
  try {
    const record = await DeletedMessage.findById(req.params.deletedId);
    if (!record) return res.status(404).json({ message: 'Record not found' });
    await assertMember(record.conversation, req.user._id);
    // only the person who deleted-for-me can permanently remove their archive record
    if (String(record.deletedBy) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Not authorized to permanently delete this record' });
    }
    await record.deleteOne();
    res.json({ success: true });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Server error' });
  }
};

module.exports = {
  getMessages,
  sendMessage,
  deleteMessage,
  restoreMessage,
  getDeletedMessages,
  permanentlyDeleteArchive
};
