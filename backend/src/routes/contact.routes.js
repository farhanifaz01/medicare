const express = require('express');
const { z } = require('zod');
const { query, run } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const contactSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  subject: z.string().trim().min(3).max(180),
  message: z.string().trim().min(10).max(2000),
});

router.post('/', validate(contactSchema), async (req, res, next) => {
  try {
    const { full_name, email, subject, message } = req.body;
    await run(
      'INSERT INTO contact_messages (full_name, email, subject, message) VALUES (?, ?, ?, ?)',
      [full_name, email, subject, message]
    );
    res.status(201).json({
      message: 'Thank you for reaching out! Our patient support team will reply within 24 hours.',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const messages = await query('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 50');
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
