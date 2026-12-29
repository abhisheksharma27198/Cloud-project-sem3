const mongoose = require('mongoose');

const chatSummarySchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    range: {
      from: { type: Date, default: null },
      to: { type: Date, default: null },
      label: { type: String, default: 'recent' }
    },
    summary: { type: String, required: true },
    structured: {
      mainPoints: [{ type: String }],
      decisions: [{ type: String }],
      tasks: [{ type: String }],
      deadlines: [{ type: String }],
      responsibilities: [{ type: String }]
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('ChatSummary', chatSummarySchema);
