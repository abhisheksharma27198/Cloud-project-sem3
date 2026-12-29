const mongoose = require('mongoose');

const aiInteractionSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['chat', 'summary', 'suggestions', 'action_items'], required: true },
    prompt: { type: String, default: '' },
    response: { type: String, default: '' },
    model: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('AIInteraction', aiInteractionSchema);
