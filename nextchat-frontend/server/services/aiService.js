/**
 * AI Service - connects to an OpenAI-compatible Chat Completions API.
 * The API key is read from environment variables and NEVER exposed to frontend.
 *
 * Supports: chat responses, summarization, smart suggestions, action-item extraction.
 */

const getConfig = () => {
  const provider = (process.env.AI_PROVIDER || 'openai').trim().toLowerCase();
  const apiKey = (process.env.AI_API_KEY || '').trim();
  const model = (process.env.AI_MODEL || 'gpt-4o-mini').trim();
  // Default URL depends on provider; can be overridden by AI_API_URL.
  const defaultUrl =
    provider === 'gemini'
      ? '' // Gemini uses a different API shape; we fall back to a friendly unavailable message unless AI_API_URL points to a compatible proxy.
      : 'https://api.openai.com/v1/chat/completions';
  const apiUrl = (process.env.AI_API_URL || defaultUrl).trim();
  const maxContext = parseInt(process.env.AI_MAX_CONTEXT_MESSAGES || '20', 10);
  return { provider, apiKey, model, apiUrl, maxContext };
};

const isConfigured = () => {
  const { apiKey, apiUrl, provider } = getConfig();
  if (!apiKey || apiKey === 'your_api_key_here') return false;
  // For gemini direct, we don't implement native Gemini API shape here; require an OpenAI-compatible AI_API_URL proxy.
  if (provider === 'gemini' && !apiUrl) return false;
  if (!apiUrl) return false;
  return true;
};

const ensureConfigured = () => {
  if (!isConfigured()) {
    const err = new Error('AI assistant is unavailable right now. Please configure AI_API_KEY (and AI_PROVIDER/AI_API_URL if needed) on the server.');
    err.status = 503;
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }
};

async function callLLM(messages, { temperature = 0.4, maxTokens = 700 } = {}) {
  ensureConfigured();
  const { apiKey, model, apiUrl, provider } = getConfig();

  // OpenAI-compatible chat completions API (works for OpenAI and compatible providers/proxies).
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens
    })
  });

  if (!response.ok) {
    const text = await response.text();
    let msg = `AI provider error (${response.status})`;
    try {
      const parsed = JSON.parse(text);
      msg = parsed.error?.message || msg;
    } catch (_) {
      // keep default
    }
    const err = new Error(msg);
    err.status = 502;
    err.provider = provider;
    throw err;
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    const err = new Error('AI returned an empty response');
    err.status = 502;
    throw err;
  }
  return { content, model: data.model || model, provider };
}

function formatConversationContext(messages) {
  // messages: array of { senderName, content, createdAt, messageType }
  return messages
    .filter((m) => !m.deletedForEveryone)
    .map((m) => {
      const name = m.senderName || 'User';
      const time = m.createdAt ? new Date(m.createdAt).toLocaleString() : '';
      return `[${time}] ${name}: ${m.content}`;
    })
    .join('\n');
}

async function generateChatResponse({ conversationName, contextMessages, userPrompt, userName }) {
  const { maxContext } = getConfig();
  const trimmed = contextMessages.slice(-maxContext);
  const contextText = formatConversationContext(trimmed);

  const system = `You are NEXCHAT AI, a helpful assistant built into a team chat application.
You help students, developers, and project teams with project discussions, technical questions, planning, and collaboration.
Be clear, practical, and concise. When asked technical questions, give accurate, actionable answers.
If the conversation context is relevant, use it. If you are unsure, say so.
Do not invent facts about the conversation that are not in the context.
Keep responses formatted with short paragraphs or bullet points when helpful.`;

  const user = `Conversation: ${conversationName || 'Chat'}
Request from: ${userName || 'A user'}

Recent conversation context:
${contextText || '(no prior messages)'}

User request to AI assistant:
${userPrompt}

Respond helpfully to the request.`;

  return callLLM([
    { role: 'system', content: system },
    { role: 'user', content: user }
  ], { temperature: 0.4, maxTokens: 800 });
}

async function generateSummary({ conversationName, contextMessages, rangeLabel }) {
  const contextText = formatConversationContext(contextMessages);
  if (!contextText.trim()) {
    const err = new Error('No messages found in the selected range to summarize.');
    err.status = 400;
    throw err;
  }

  const system = `You are NEXCHAT AI. Summarize team chat discussions accurately and clearly.
Only use information present in the conversation. Do not invent details.`;

  const user = `Summarize the following conversation.
Conversation: ${conversationName || 'Chat'}
Range: ${rangeLabel || 'selected messages'}

Conversation:
${contextText}

Return the summary in this exact structure (use the headings):

## Main Discussion Points
- ...

## Decisions Taken
- ... (or "No explicit decisions recorded.")

## Pending Tasks / Action Items
- ... (or "No pending tasks identified.")

## Important Deadlines
- ... (or "No deadlines mentioned.")

## Assigned Responsibilities
- ... (or "No responsibilities assigned.")

## Brief Overview
A short 2-3 sentence overview.`;

  return callLLM([
    { role: 'system', content: system },
    { role: 'user', content: user }
  ], { temperature: 0.2, maxTokens: 900 });
}

async function generateSuggestions({ conversationName, contextMessages }) {
  const { maxContext } = getConfig();
  const trimmed = contextMessages.slice(-maxContext);
  const contextText = formatConversationContext(trimmed);

  const system = `You are NEXCHAT AI. Analyze team chat conversations and produce practical suggestions.
Only base suggestions on the provided context. Be specific and useful.`;

  const user = `Analyze this conversation and provide smart suggestions.
Conversation: ${conversationName || 'Chat'}

Conversation context:
${contextText || '(no messages yet)'}

Return the response in this exact structure:

## Suggested Replies
- (1-3 short reply suggestions someone could send next)

## Possible Next Steps
- ...

## Unanswered Questions
- ... (or "None detected.")

## Task Assignment Suggestions
- ... (or "No task assignments suggested.")

## Important Points to Note
- ...

Keep each bullet short and actionable.`;

  return callLLM([
    { role: 'system', content: system },
    { role: 'user', content: user }
  ], { temperature: 0.4, maxTokens: 700 });
}

async function extractActionItems({ conversationName, contextMessages }) {
  const contextText = formatConversationContext(contextMessages);
  const system = `You extract action items from team chats. Only use the provided context.`;
  const user = `Conversation: ${conversationName || 'Chat'}

${contextText}

List action items as bullet points with owner (if mentioned) and deadline (if mentioned). If none, say "No action items found."`;
  return callLLM([{ role: 'system', content: system }, { role: 'user', content: user }], { temperature: 0.2, maxTokens: 400 });
}

module.exports = {
  isConfigured,
  generateChatResponse,
  generateSummary,
  generateSuggestions,
  extractActionItems
};


