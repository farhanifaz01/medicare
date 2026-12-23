const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const env = require('../config/env');
const { queryOne, run, withTransaction } = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createNotification } = require('../utils/mailer');
const { isValidPhone } = require('../utils/sanitize');
const { isValidDateString, getTodayDateString } = require('../utils/slots');

const router = express.Router();

const phoneField = z
  .string()
  .trim()
  .max(30)
  .refine((v) => !v || isValidPhone(v), 'Please enter a valid phone number.')
  .optional()
  .or(z.literal(''));

const dobField = z
  .string()
  .trim()
  .refine((v) => !v || (isValidDateString(v) && v <= getTodayDateString()), 'Date of birth must be a valid past date.')
  .optional()
  .or(z.literal(''));

const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Valid email address is required.').max(160),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  phone: phoneField,
  date_of_birth: dobField,
  gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  blood_group: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])
    .optional()
    .or(z.literal('')),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required.'),
  password: z.string().min(1, 'Password is required.'),
});

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120).optional(),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((v) => !v || isValidPhone(v), 'Please enter a valid phone number.')
    .optional()
    .nullable(),
  date_of_birth: z
    .string()
    .trim()
    .refine((v) => !v || (isValidDateString(v) && v <= getTodayDateString()), 'Date of birth must be a valid past date.')
    .optional()
    .nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().nullable().or(z.literal('')),
  address: z.string().trim().max(300).optional().nullable(),
  blood_group: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])
    .optional()
    .nullable()
    .or(z.literal('')),
  emergency_contact: z.string().trim().max(100).optional().nullable(),
  bio: z.string().trim().max(1000).optional().nullable(),
  clinic_location: z.string().trim().max(200).optional().nullable(),
  consultation_fee: z.number().min(0).max(5000).optional(),
  languages: z.string().trim().max(160).optional().nullable(),
  education: z.string().trim().max(200).optional().nullable(),
});

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

async function buildUserProfile(userId) {
  const user = await queryOne(
    'SELECT id, full_name, email, role, phone, avatar_url, is_active, created_at FROM users WHERE id = ?',
    [userId]
  );
  if (!user) return null;

  let profile = null;
  if (user.role === 'patient') {
    profile = await queryOne('SELECT * FROM patients WHERE user_id = ?', [user.id]);
  } else if (user.role === 'doctor') {
    profile = await queryOne(
      `SELECT d.*, s.name AS specialty_name, s.slug AS specialty_slug
       FROM doctors d
       JOIN specialties s ON s.id = d.specialty_id
       WHERE d.user_id = ?`,
      [user.id]
    );
  }
  return { ...user, profile };
}

router.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const { full_name, email, password, phone, date_of_birth, gender, address, blood_group } = req.body;
    const normalizedEmail = email.toLowerCase();

    const existing = await queryOne('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const userId = await withTransaction(async () => {
      const userResult = await run(
        'INSERT INTO users (full_name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)',
        [full_name, normalizedEmail, passwordHash, 'patient', phone || null]
      );

      await run(
        `INSERT INTO patients (user_id, date_of_birth, gender, address, blood_group)
         VALUES (?, ?, ?, ?, ?)`,
        [
          userResult.insertId,
          date_of_birth || null,
          gender || null,
          address || null,
          blood_group || null,
        ]
      );

      await createNotification({
        userId: userResult.insertId,
        title: 'Welcome to MediCare!',
        message: `Hello ${full_name}, your patient account is ready. Browse our doctors to book your first appointment.`,
        type: 'system',
        channel: 'email_mock',
      });

      return userResult.insertId;
    });

    const user = await buildUserProfile(userId);
    const token = signToken(user);

    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const email = req.body.email.toLowerCase();
    const userRow = await queryOne('SELECT * FROM users WHERE email = ?', [email]);

    if (!userRow) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (!userRow.is_active) {
      return res.status(403).json({ message: 'This account has been deactivated. Contact support.' });
    }

    const valid = await bcrypt.compare(req.body.password, userRow.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = await buildUserProfile(userRow.id);
    const token = signToken(user);

    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await buildUserProfile(req.user.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', authenticate, validate(updateProfileSchema), async (req, res, next) => {
  try {
    const data = req.body;

    await withTransaction(async () => {
      if (data.full_name !== undefined || data.phone !== undefined) {
        const current = await queryOne('SELECT full_name, phone FROM users WHERE id = ?', [req.user.id]);
        await run('UPDATE users SET full_name = ?, phone = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [
          data.full_name ?? current.full_name,
          data.phone !== undefined ? (data.phone || null) : current.phone,
          req.user.id,
        ]);
      }

      if (req.user.role === 'patient') {
        const p = await queryOne('SELECT * FROM patients WHERE user_id = ?', [req.user.id]);
        if (p) {
          await run(
            `UPDATE patients
             SET date_of_birth = ?, gender = ?, address = ?, blood_group = ?, emergency_contact = ?
             WHERE user_id = ?`,
            [
              data.date_of_birth !== undefined ? (data.date_of_birth || null) : p.date_of_birth,
              data.gender !== undefined ? (data.gender || null) : p.gender,
              data.address !== undefined ? (data.address || null) : p.address,
              data.blood_group !== undefined ? (data.blood_group || null) : p.blood_group,
              data.emergency_contact !== undefined ? (data.emergency_contact || null) : p.emergency_contact,
              req.user.id,
            ]
          );
        }
      } else if (req.user.role === 'doctor') {
        const d = await queryOne('SELECT * FROM doctors WHERE user_id = ?', [req.user.id]);
        if (d) {
          await run(
            `UPDATE doctors
             SET bio = ?, clinic_location = ?, consultation_fee = ?, languages = ?, education = ?
             WHERE user_id = ?`,
            [
              data.bio !== undefined ? (data.bio || null) : d.bio,
              data.clinic_location !== undefined ? (data.clinic_location || null) : d.clinic_location,
              data.consultation_fee !== undefined ? data.consultation_fee : d.consultation_fee,
              data.languages !== undefined ? (data.languages || null) : d.languages,
              data.education !== undefined ? (data.education || null) : d.education,
              req.user.id,
            ]
          );
        }
      }
    });

    const updatedUser = await buildUserProfile(req.user.id);
    res.json({ message: 'Profile updated successfully.', user: updatedUser });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
