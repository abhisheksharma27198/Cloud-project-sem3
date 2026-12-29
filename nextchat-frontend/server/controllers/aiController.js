const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const AIInteraction = require('../models/AIInteraction');
const ChatSummary = require('../models/ChatSummary');
const { assertMember } = require('./conversationController');
const aiService = require('../services/aiService');

function buildContext(messages) {
  return messages.map((m) => ({
    senderName: m.sender?.name || (m.meta?.isAI ? 'NEXCHAT AI' : 'User'),
    content: m.content,
    createdAt: m.createdAt,
    deletedForEveryone: m.deletedForEveryone,
    messageType: m.messageType
  }));
}

function parseRange(query) {
  // Supports: range=today|yesterday|last24h|last7d or from/to ISO dates
  const now = new Date();
  let from = null;
  let to = null;
  let label = query.label || 'recent';

  if (query.from || query.to) {
    if (query.from) from = new Date(query.from);
    if (query.to) to = new Date(query.to);
    label = `custom (${query.from || 'start'} to ${query.to || 'now'})`;
    return { from, to, label };
  }

  switch (query.range) {
    case 'today': {
      from = new Date(now); from.setHours(0, 0, 0, 0);
      to = new Date(now); to.setHours(23, 59, 59, 999);
      label = 'today';
      break;
    }
    case 'yesterday': {
      from = new Date(now); from.setDate(from.getDate() - 1); from.setHours(0, 0, 0, 0);
      to = new Date(from); to.setHours(23, 59, 59, 999);
      label = 'yesterday';
      break;
    }
    case 'last24h': {
      from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      to = now;
      label = 'last 24 hours';
      break;
    }
    case 'last7d': {
      from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      to = now;
      label = 'last 7 days';
      break;
    }
    default: {
      label = 'recent messages';
    }
  }
  return { from, to, label };
}

async function postAIMessage({ req, conversationId, convo, content, prompt, model, unavailable = false }) {
  const aiMessage = await Message.create({
    conversation: conversationId,
    sender: req.user._id, // attributed to invoking user for audit; marked as AI via meta
    content,
    messageType: 'ai',
    meta: { isAI: true, prompt: (prompt || '').trim(), model: model || '', unavailable },
    deliveredTo: [req.user._id],
    readBy: [req.user._id]
  });

  convo.lastMessage = aiMessage._id;
  await convo.save();

  const populated = await Message.findById(aiMessage._id).populate('sender', 'name email avatar');

  // Real-time broadcast so all members see the AI response
  const io = req.app.get('io');
  if (io) io.to(`conversation:${conversationId}`).emit('message:new', { conversationId, message: populated });

  return populated;
}

// POST /api/ai/chat  { conversationId, prompt }
const aiChat = async (req, res) => {
  try {
    const { conversationId, prompt } = req.body;
    if (!conversationId || !prompt || !prompt.trim()) {
      return res.status(400).json({ message: 'conversationId and prompt are required' });
    }
    const convo = await assertMember(conversationId, req.user._id);

    const recent = await Message.find({ conversation: conversationId, deletedForEveryone: false })
      .populate('sender', 'name')
      .sort({ createdAt: -1 })
      .limit(parseInt(process.env.AI_MAX_CONTEXT_MESSAGES || '20', 10));
    const context = buildContext(recent.reverse());

    // "summarize" command support inside AI chat
    const lower = prompt.trim().toLowerCase();
    const isSummarize = lower === 'summarize' || lower.startsWith('summarize ') || lower.includes('summarise');
    if (isSummarize) {
      try {
        const range = lower.includes('today') ? { range: 'today' } : (lower.includes('yesterday') ? { range: 'yesterday' } : { range: 'last24h' });
        const { from, to, label } = parseRange(range);
        const q = { conversation: conversationId, deletedForEveryone: false };
        if (from || to) { q.createdAt = {}; if (from) q.createdAt.$gte = from; if (to) q.createdAt.$lte = to; }
        const msgs = await Message.find(q).populate('sender', 'name').sort({ createdAt: 1 }).limit(300);
        const summaryCtx = buildContext(msgs);
        const result = await aiService.generateSummary({
          conversationName: convo.isGroup ? convo.name : 'Direct chat',
          contextMessages: summaryCtx,
          rangeLabel: label
        });
        await ChatSummary.create({
          conversation: conversationId,
          requestedBy: req.user._id,
          range: { from, to, label },
          summary: result.content,
          structured: {}
        });
        await AIInteraction.create({
          conversation: conversationId,
          user: req.user._id,
          type: 'summary',
          prompt: prompt.trim(),
          response: result.content,
          model: result.model
        });
        const populated = await postAIMessage({ req, conversationId, convo, content: result.content, prompt, model: result.model });
        return res.status(201).json({ message: populated, ai: { model: result.model, type: 'summary' } });
      } catch (sumErr) {
        if (!aiService.isConfigured() || sumErr.code === 'AI_NOT_CONFIGURED' || sumErr.status === 503) {
          const friendly = 'AI assistant is unavailable right now. Please configure the AI provider in the server .env (AI_API_KEY / AI_PROVIDER) and try again.';
          const populated = await postAIMessage({ req, conversationId, convo, content: friendly, prompt, model: '', unavailable: true });
          return res.status(200).json({ message: populated, ai: { unavailable: true } });
        }
        throw sumErr;
      }
    }

    let result;
    try {
      result = await aiService.generateChatResponse({
        conversationName: convo.isGroup ? convo.name : 'Direct chat',
        contextMessages: context,
        userPrompt: prompt.trim(),
        userName: req.user.name
      });
    } catch (aiErr) {
      // Graceful fallback: post friendly message in chat instead of crashing.
      console.error('AI provider/chat error:', aiErr.message);
      const friendly = 'AI assistant is unavailable right now. Please try again later or ask the server admin to configure AI_API_KEY/AI_PROVIDER.';
      const populated = await postAIMessage({ req, conversationId, convo, content: friendly, prompt, model: '', unavailable: true });
      await AIInteraction.create({
        conversation: conversationId,
        user: req.user._id,
        type: 'chat',
        prompt: prompt.trim(),
        response: friendly,
        model: 'unavailable'
      }).catch(() => {});
      return res.status(200).json({ message: populated, ai: { unavailable: true, error: aiErr.message } });
    }

    const populated = await postAIMessage({ req, conversationId, convo, content: result.content, prompt, model: result.model });

    await AIInteraction.create({
      conversation: conversationId,
      user: req.user._id,
      type: 'chat',
      prompt: prompt.trim(),
      response: result.content,
      model: result.model
    });

    res.status(201).json({ message: populated, ai: { model: result.model } });
  } catch (err) {
    console.error('AI chat error:', err.message);
    res.status(err.status || 500).json({ message: err.message || 'AI request failed' });
  }
};

// POST /api/ai/summary  { conversationId, range?, from?, to? }
const aiSummary = async (req, res) => {
  try {
    const { conversationId } = req.body;
    if (!conversationId) return res.status(400).json({ message: 'conversationId is required' });
    const convo = await assertMember(conversationId, req.user._id);

    const { from, to, label } = parseRange(req.body);
    const q = { conversation: conversationId, deletedForEveryone: false };
    if (from || to) {
      q.createdAt = {};
      if (from) q.createdAt.$gte = from;
      if (to) q.createdAt.$lte = to;
    }

    const msgs = await Message.find(q).populate('sender', 'name').sort({ createdAt: 1 }).limit(300);
    const context = buildContext(msgs);

    const result = await aiService.generateSummary({
      conversationName: convo.isGroup ? convo.name : 'Direct chat',
      contextMessages: context,
      rangeLabel: label
    });

    const summaryDoc = await ChatSummary.create({
      conversation: conversationId,
      requestedBy: req.user._id,
      range: { from, to, label },
      summary: result.content,
      structured: {} // kept simple; the text summary contains structured sections
    });

    await AIInteraction.create({
      conversation: conversationId,
      user: req.user._id,
      type: 'summary',
      prompt: `Summary requested (${label})`,
      response: result.content,
      model: result.model
    });

    res.status(201).json({ summary: result.content, meta: { label, from, to, id: summaryDoc._id, model: result.model } });
  } catch (err) {
    console.error('AI summary error:', err.message);
    res.status(err.status || 500).json({ message: err.message || 'AI summary failed' });
  }
};

// GET /api/ai/suggestions/:conversationId
const aiSuggestions = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const convo = await assertMember(conversationId, req.user._id);

    const recent = await Message.find({ conversation: conversationId, deletedForEveryone: false })
      .populate('sender', 'name')
      .sort({ createdAt: -1 })
      .limit(parseInt(process.env.AI_MAX_CONTEXT_MESSAGES || '20', 10));
    const context = buildContext(recent.reverse());

    const result = await aiService.generateSuggestions({
      conversationName: convo.isGroup ? convo.name : 'Direct chat',
      contextMessages: context
    });

    await AIInteraction.create({
      conversation: conversationId,
      user: req.user._id,
      type: 'suggestions',
      prompt: 'Smart suggestions requested',
      response: result.content,
      model: result.model
    });

    res.json({ suggestions: result.content, model: result.model });
  } catch (err) {
    console.error('AI suggestions error:', err.message);
    res.status(err.status || 500).json({ message: err.message || 'AI suggestions failed' });
  }
};

// GET /api/ai/summaries/:conversationId
const getSummaries = async (req, res) => {
  try {
    const { conversationId } = req.params;
    await assertMember(conversationId, req.user._id);
    const items = await ChatSummary.find({ conversation: conversationId })
      .populate('requestedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(20);
    res.json(items);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Failed to fetch summaries' });
  }
};

module.exports = { aiChat, aiSummary, aiSuggestions, getSummaries };


