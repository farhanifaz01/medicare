const { run } = require('../config/db');

async function createNotification({ userId, title, message, type = 'booking', channel = 'in_app' }) {
  try {
    await run(
      'INSERT INTO notifications (user_id, title, message, type, channel) VALUES (?, ?, ?, ?, ?)',
      [userId, title, message, type, channel]
    );
    if (channel === 'email_mock') {
      console.log(`[MOCK EMAIL] To User #${userId} | ${title} — ${message}`);
    }
  } catch (err) {
    console.error('[NOTIFICATION ERROR]', err.message);
  }
}

module.exports = { createNotification };
