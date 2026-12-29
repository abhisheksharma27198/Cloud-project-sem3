const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true, maxlength: 5000 },
    messageType: { type: String, enum: ['text', 'ai', 'system'], default: 'text' },
    // delivery/read tracking
    deliveredTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // soft-delete controls
    deletedFor: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // "delete for me"
    deletedForEveryone: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    isRestored: { type: Boolean, default: false },
    restoredAt: { type: Date, default: null },
    // AI metadata
    meta: {
      isAI: { type: Boolean, default: false },
      prompt: { type: String, default: '' }
    }
  },
  { timestamps: true }
);

messageSchema.index({ conversation: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
