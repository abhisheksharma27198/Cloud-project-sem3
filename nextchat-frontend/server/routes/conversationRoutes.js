const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  createOrGetDirectConversation,
  createGroupConversation,
  getMyConversations,
  getConversationById,
  deleteConversationForMe,
  restoreConversationForMe,
  permanentlyDeleteConversationForMe,
  getTrashConversations
} = require('../controllers/conversationController');

router.post('/', protect, createOrGetDirectConversation);
router.post('/group', protect, createGroupConversation);
router.get('/', protect, getMyConversations);
router.get('/trash/list', protect, getTrashConversations);
router.get('/:id', protect, getConversationById);
router.post('/:id/delete-for-me', protect, deleteConversationForMe);
router.post('/:id/restore', protect, restoreConversationForMe);
router.delete('/:id/permanent', protect, permanentlyDeleteConversationForMe);

module.exports = router;
