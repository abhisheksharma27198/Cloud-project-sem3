const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { validateMessage } = require('../middleware/validate');
const {
  getMessages,
  sendMessage,
  deleteMessage,
  restoreMessage,
  getDeletedMessages,
  permanentlyDeleteArchive
} = require('../controllers/messageController');

router.get('/:conversationId', protect, getMessages);
router.post('/:conversationId', protect, validateMessage, sendMessage);
router.get('/:conversationId/deleted', protect, getDeletedMessages);
router.delete('/:messageId', protect, deleteMessage);
router.post('/:messageId/restore', protect, restoreMessage);
router.delete('/deleted/:deletedId/permanent', protect, permanentlyDeleteArchive);

module.exports = router;
