const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { aiChat, aiSummary, aiSuggestions, getSummaries } = require('../controllers/aiController');

router.post('/chat', protect, aiChat);
router.post('/summary', protect, aiSummary);
router.get('/suggestions/:conversationId', protect, aiSuggestions);
router.get('/summaries/:conversationId', protect, getSummaries);

module.exports = router;
