const express = require('express');
const { query, run } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { parsePositiveIntId } = require('../utils/sanitize');

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const notifications = await query(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30',
      [req.user.id]
    );
    const unreadCount = notifications.filter((n) => !n.is_read).length;
    res.json({ notifications, unread_count: unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', authenticate, async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid notification ID.' });
    await run('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [
      id,
      req.user.id,
    ]);
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', authenticate, async (req, res, next) => {
  try {
    await run('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
