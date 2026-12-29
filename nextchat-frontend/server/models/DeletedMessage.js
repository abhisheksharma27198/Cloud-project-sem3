const mongoose = require('mongoose');

const deletedMessageSchema = new mongoose.Schema(
  {
    originalMessageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', required: true },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true },
    messageType: { type: String, default: 'text' },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    deleteType: { type: String, enum: ['for_me', 'for_everyone'], required: true },
    deletedAt: { type: Date, default: Date.now },
    // recovery
    canRestore: { type: Boolean, default: true },
    restored: { type: Boolean, default: false },
    restoredAt: { type: Date, default: null },
    restoredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // snapshot of original metadata
    originalCreatedAt: { type: Date },
    originalMeta: { type: Object, default: {} }
  },
  { timestamps: true }
);

deletedMessageSchema.index({ conversation: 1, deletedAt: -1 });

module.exports = mongoose.model('DeletedMessage', deletedMessageSchema);
