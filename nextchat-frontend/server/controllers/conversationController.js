const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

const Notification=require('../models/Notification');
const isHiddenForUser = (convo, userId) =>
  (convo.permanentlyDeletedBy || []).some((id) => String(id) === String(userId));

const isDeletedForUser = (convo, userId) =>
  (convo.deletedBy || []).some((entry) => String(entry.user) === String(userId));

const deletedEntryForUser = (convo, userId) =>
  (convo.deletedBy || []).find((entry) => String(entry.user) === String(userId));

// POST /api/conversations  { memberId }  (1-to-1)
const createOrGetDirectConversation = async (req, res, next) => {
  try {
    const { memberId } = req.body;
    if (!memberId) return res.status(400).json({ message: 'memberId is required' });
    if (memberId === String(req.user._id)) return res.status(400).json({ message: 'Cannot chat with yourself' });

    let convo = await Conversation.findOne({
      isGroup: false,
      members: { $all: [req.user._id, memberId], $size: 2 }
    }).populate('members', '-password').populate('lastMessage');

    if (convo) {
      // If the user previously deleted/hidden this conversation, restore visibility.
      const wasDeleted = isDeletedForUser(convo, req.user._id);
      const wasHidden = isHiddenForUser(convo, req.user._id);
      if (wasDeleted || wasHidden) {
        convo.deletedBy = (convo.deletedBy || []).filter((e) => String(e.user) !== String(req.user._id));
        convo.permanentlyDeletedBy = (convo.permanentlyDeletedBy || []).filter((id) => String(id) !== String(req.user._id));
        await convo.save();
        convo = await Conversation.findById(convo._id)
          .populate('members', '-password')
          .populate({ path: 'lastMessage', populate: { path: 'sender', select: 'name email avatar' } });
      }
      return res.status(200).json(convo);
    }

    convo = await Conversation.create({
      isGroup: false,
      members: [req.user._id, memberId],
      createdBy: req.user._id
    });
    convo = await Conversation.findById(convo._id).populate('members', '-password');
    res.status(200).json(convo);
  } catch (err) {
    next(err);
  }
};

// POST /api/conversations/group  { name, memberIds }
const createGroupConversation = async (req, res, next) => {
  try {
    const { name, memberIds } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: 'Group name is required'
      });
    }

    if (!Array.isArray(memberIds) || memberIds.length < 1) {
      return res.status(400).json({
        message: 'Select at least one member'
      });
    }

    const unique = Array.from(
      new Set([String(req.user._id), ...memberIds.map(String)])
    );

    const convo = await Conversation.create({
      name: name.trim(),
      isGroup: true,
      members: unique,
      admins: [req.user._id],
      createdBy: req.user._id
    });

    // Create notifications for added members
    const notifications = unique
      .filter(id => id !== String(req.user._id))
      .map(id => ({
        user: id,
        type: 'group',
        title: 'Added to a new group',
        body: `${req.user.name || 'Someone'} added you to ${name.trim()}`,
        conversation: convo._id
      }));

    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }

    const populated = await Conversation.findById(convo._id)
      .populate('members', '-password');

    res.status(201).json(populated);

  } catch (err) {
    next(err);
  }
};

// GET /api/conversations
const getMyConversations = async (req, res, next) => {
  try {
    const convos = await Conversation.find({
      members: req.user._id,
      permanentlyDeletedBy: { $ne: req.user._id },
      'deletedBy.user': { $ne: req.user._id }
    })
      .populate('members', '-password')
      .populate({ path: 'lastMessage', populate: { path: 'sender', select: 'name email avatar' } })
      .sort({ updatedAt: -1 });
    res.json(convos);
  } catch (err) {
    next(err);
  }
};

// GET /api/conversations/trash/list
const getTrashConversations = async (req, res, next) => {
  try {
    const convos = await Conversation.find({
      members: req.user._id,
      permanentlyDeletedBy: { $ne: req.user._id },
      'deletedBy.user': req.user._id
    })
      .populate('members', '-password')
      .populate({ path: 'lastMessage', populate: { path: 'sender', select: 'name email avatar' } })
      .sort({ updatedAt: -1 });

    const shaped = convos.map((c) => {
      const obj = c.toObject();
      obj.deletedForMeAt = deletedEntryForUser(c, req.user._id)?.deletedAt || null;
      return obj;
    });

    res.json(shaped);
  } catch (err) {
    next(err);
  }
};

// GET /api/conversations/:id
const getConversationById = async (req, res, next) => {
  try {
    const convo = await Conversation.findById(req.params.id).populate('members', '-password');
    if (!convo) return res.status(404).json({ message: 'Conversation not found' });
    const isMember = convo.members.some((m) => String(m._id) === String(req.user._id));
    if (!isMember) return res.status(403).json({ message: 'Not authorized to access this conversation' });
    if (isHiddenForUser(convo, req.user._id)) return res.status(404).json({ message: 'Conversation not found' });
    if (isDeletedForUser(convo, req.user._id)) return res.status(403).json({ message: 'This conversation is in your trash. Restore it to continue.' });
    res.json(convo);
  } catch (err) {
    next(err);
  }
};

// POST /api/conversations/:id/delete-for-me
const deleteConversationForMe = async (req, res, next) => {
  try {
    const convo = await Conversation.findById(req.params.id);
    if (!convo) return res.status(404).json({ message: 'Conversation not found' });
    const isMember = convo.members.some((m) => String(m) === String(req.user._id));
    if (!isMember) return res.status(403).json({ message: 'Not authorized for this conversation' });

    const already = (convo.deletedBy || []).some((e) => String(e.user) === String(req.user._id));
    if (!already) {
      convo.deletedBy.push({ user: req.user._id, deletedAt: new Date() });
      await convo.save();
    }
    res.json({ success: true, conversationId: convo._id, inTrash: true });
  } catch (err) {
    next(err);
  }
};

// POST /api/conversations/:id/restore
const restoreConversationForMe = async (req, res, next) => {
  try {
    const convo = await Conversation.findById(req.params.id);
    if (!convo) return res.status(404).json({ message: 'Conversation not found' });
    const isMember = convo.members.some((m) => String(m) === String(req.user._id));
    if (!isMember) return res.status(403).json({ message: 'Not authorized for this conversation' });

    convo.deletedBy = (convo.deletedBy || []).filter((e) => String(e.user) !== String(req.user._id));
    convo.permanentlyDeletedBy = (convo.permanentlyDeletedBy || []).filter((id) => String(id) !== String(req.user._id));
    await convo.save();

    const populated = await Conversation.findById(convo._id)
      .populate('members', '-password')
      .populate({ path: 'lastMessage', populate: { path: 'sender', select: 'name email avatar' } });
    res.json({ success: true, conversation: populated });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/conversations/:id/permanent
const permanentlyDeleteConversationForMe = async (req, res, next) => {
  try {
    const convo = await Conversation.findById(req.params.id);
    if (!convo) return res.status(404).json({ message: 'Conversation not found' });
    const isMember = convo.members.some((m) => String(m) === String(req.user._id));
    if (!isMember) return res.status(403).json({ message: 'Not authorized for this conversation' });

    // Must be in trash first
    const inTrash = (convo.deletedBy || []).some((e) => String(e.user) === String(req.user._id));
    if (!inTrash) return res.status(400).json({ message: 'Move the conversation to trash before permanent deletion' });

    // Remove from trash list and hide permanently for this user
    convo.deletedBy = (convo.deletedBy || []).filter((e) => String(e.user) !== String(req.user._id));
    if (!(convo.permanentlyDeletedBy || []).some((id) => String(id) === String(req.user._id))) {
      convo.permanentlyDeletedBy.push(req.user._id);
    }
    await convo.save();

    // If every member has permanently deleted, remove the conversation and its data.
    const allHidden = (convo.members || []).every((m) => (convo.permanentlyDeletedBy || []).some((id) => String(id) === String(m)));
    if (allHidden) {
      await Message.deleteMany({ conversation: convo._id });
      await convo.deleteOne();
      return res.json({ success: true, removed: true });
    }

    res.json({ success: true, removed: false });
  } catch (err) {
    next(err);
  }
};

// helper for permission checks
const assertMember = async (conversationId, userId) => {
  const convo = await Conversation.findById(conversationId);
  if (!convo) {
    const err = new Error('Conversation not found');
    err.status = 404;
    throw err;
  }
  const isMember = convo.members.some((m) => String(m) === String(userId));
  if (!isMember) {
    const err = new Error('Not authorized for this conversation');
    err.status = 403;
    throw err;
  }
  const hidden = (convo.permanentlyDeletedBy || []).some((id) => String(id) === String(userId));
  if (hidden) {
    const err = new Error('Conversation not found');
    err.status = 404;
    throw err;
  }
  const deleted = (convo.deletedBy || []).some((e) => String(e.user) === String(userId));
  if (deleted) {
    const err = new Error('This conversation is in your trash. Restore it first.');
    err.status = 403;
    throw err;
  }
  return convo;
};

module.exports = {
  createOrGetDirectConversation,
  createGroupConversation,
  getMyConversations,
  getConversationById,
  deleteConversationForMe,
  restoreConversationForMe,
  permanentlyDeleteConversationForMe,
  getTrashConversations,
  assertMember
};
