const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: '' }, // for group chats
    isGroup: { type: Boolean, default: false },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    admins: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // group admins
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
    description: { type: String, default: '', maxlength: 200 },
    // Per-user conversation deletion (soft delete / trash)
    deletedBy: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        deletedAt: { type: Date, default: Date.now }
      }
    ],
    // Permanent hide for a user (after "Delete permanently" from trash)
    permanentlyDeletedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
  },
  { timestamps: true }
);

conversationSchema.index({ members: 1 });
conversationSchema.index({ updatedAt: -1 });
conversationSchema.index({ 'deletedBy.user': 1 });
conversationSchema.index({ permanentlyDeletedBy: 1 });

module.exports = mongoose.model('Conversation', conversationSchema);
