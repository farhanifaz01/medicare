const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { query, queryOne, run, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { isValidPhone, parsePositiveIntId } = require('../utils/sanitize');

const router = express.Router();

router.use(authenticate, authorize('admin'));

const phoneField = z
  .string()
  .trim()
  .max(30)
  .refine((v) => !v || isValidPhone(v), 'Please enter a valid phone number.')
  .optional()
  .or(z.literal(''));

const createDoctorSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required.').max(120),
  email: z.string().trim().email('Valid email address is required.'),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  phone: phoneField,
  specialty_id: z.number().int().positive('Valid specialty is required.'),
  license_number: z.string().trim().min(3, 'License number is required.').max(60),
  experience_years: z.number().int().min(0).max(70).default(5),
  consultation_fee: z.number().min(0).max(5000).default(120),
  education: z.string().trim().max(200).optional().or(z.literal('')),
  clinic_location: z.string().trim().max(200).optional().or(z.literal('')),
  bio: z.string().trim().max(1000).optional().or(z.literal('')),
  languages: z.string().trim().max(160).optional().default('English'),
  is_featured: z.boolean().optional().default(false),
});

const updateDoctorSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional(),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((v) => !v || isValidPhone(v), 'Please enter a valid phone number.')
    .optional()
    .nullable(),
  specialty_id: z.number().int().positive().optional(),
  license_number: z.string().trim().min(3).max(60).optional(),
  experience_years: z.number().int().min(0).max(70).optional(),
  consultation_fee: z.number().min(0).max(5000).optional(),
  education: z.string().trim().max(200).optional().nullable(),
  clinic_location: z.string().trim().max(200).optional().nullable(),
  bio: z.string().trim().max(1000).optional().nullable(),
  languages: z.string().trim().max(160).optional().nullable(),
  is_featured: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

router.get('/stats', async (req, res, next) => {
  try {
    const totalPatients = await queryOne("SELECT COUNT(*) AS cnt FROM users WHERE role = 'patient'");
    const totalDoctors = await queryOne("SELECT COUNT(*) AS cnt FROM users WHERE role = 'doctor'");
    const totalSpecialties = await queryOne('SELECT COUNT(*) AS cnt FROM specialties');
    const totalAppts = await queryOne('SELECT COUNT(*) AS cnt FROM appointments');
    const pendingAppts = await queryOne("SELECT COUNT(*) AS cnt FROM appointments WHERE status = 'Pending'");
    const confirmedAppts = await queryOne("SELECT COUNT(*) AS cnt FROM appointments WHERE status = 'Confirmed'");
    const completedAppts = await queryOne("SELECT COUNT(*) AS cnt FROM appointments WHERE status = 'Completed'");
    const cancelledAppts = await queryOne("SELECT COUNT(*) AS cnt FROM appointments WHERE status IN ('Cancelled', 'Rejected')");

    const statusBreakdown = [
      { name: 'Pending', value: Number(pendingAppts?.cnt || 0) },
      { name: 'Confirmed', value: Number(confirmedAppts?.cnt || 0) },
      { name: 'Completed', value: Number(completedAppts?.cnt || 0) },
      { name: 'Cancelled/Rejected', value: Number(cancelledAppts?.cnt || 0) },
    ];

    const allApptDates = await query('SELECT appointment_date FROM appointments');
    const monthBuckets = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('en-US', { month: 'short' });
      monthBuckets[key] = { month: label, appointments: 0 };
    }
    for (const row of allApptDates) {
      const key = String(row.appointment_date || '').slice(0, 7);
      if (monthBuckets[key]) {
        monthBuckets[key].appointments += 1;
      }
    }

    const specialtyStats = await query(
      `SELECT s.name, COUNT(a.id) AS bookings
       FROM specialties s
       LEFT JOIN doctors d ON d.specialty_id = s.id
       LEFT JOIN appointments a ON a.doctor_id = d.id
       GROUP BY s.id
       ORDER BY bookings DESC, s.name ASC
       LIMIT 6`
    );

    res.json({
      stats: {
        total_patients: Number(totalPatients?.cnt || 0),
        total_doctors: Number(totalDoctors?.cnt || 0),
        total_specialties: Number(totalSpecialties?.cnt || 0),
        total_appointments: Number(totalAppts?.cnt || 0),
        pending_appointments: Number(pendingAppts?.cnt || 0),
        confirmed_appointments: Number(confirmedAppts?.cnt || 0),
        completed_appointments: Number(completedAppts?.cnt || 0),
        cancelled_appointments: Number(cancelledAppts?.cnt || 0),
      },
      status_breakdown: statusBreakdown,
      monthly_appointments: Object.values(monthBuckets),
      specialty_stats: specialtyStats,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const roleFilter = (req.query.role || '').trim();
    const params = [];
    let where = '';
    if (roleFilter && ['patient', 'doctor', 'admin'].includes(roleFilter)) {
      where = 'WHERE u.role = ?';
      params.push(roleFilter);
    }

    const users = await query(
      `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.is_active, u.created_at,
              d.id AS doctor_id, s.name AS specialty_name, d.consultation_fee, d.experience_years
       FROM users u
       LEFT JOIN doctors d ON d.user_id = u.id
       LEFT JOIN specialties s ON s.id = d.specialty_id
       ${where}
       ORDER BY u.created_at DESC`,
      params
    );
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/toggle', async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid user ID.' });
    if (id === req.user.id) {
      return res.status(400).json({ message: 'You cannot deactivate your own admin account.' });
    }
    const user = await queryOne('SELECT id, is_active FROM users WHERE id = ?', [id]);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const nextActive = user.is_active ? 0 : 1;
    await run('UPDATE users SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [nextActive, id]);
    res.json({
      message: `User ${nextActive ? 'activated' : 'deactivated'} successfully.`,
      is_active: Boolean(nextActive),
    });
  } catch (err) {
    next(err);
  }
});

// ---- Complete Admin Doctor CRUD ----

router.get('/doctors', async (req, res, next) => {
  try {
    const doctors = await query(
      `SELECT d.id, d.user_id, u.full_name, u.email, u.phone, u.is_active,
              d.specialty_id, s.name AS specialty_name, s.slug AS specialty_slug,
              d.license_number, d.bio, d.experience_years, d.consultation_fee,
              d.education, d.clinic_location, d.languages, d.rating_avg, d.review_count, d.is_featured
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       JOIN specialties s ON s.id = d.specialty_id
       ORDER BY u.full_name ASC`
    );
    res.json({ doctors });
  } catch (err) {
    next(err);
  }
});

router.get('/doctors/:id', async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid doctor ID.' });

    const doctor = await queryOne(
      `SELECT d.id, d.user_id, u.full_name, u.email, u.phone, u.is_active,
              d.specialty_id, s.name AS specialty_name, s.slug AS specialty_slug,
              d.license_number, d.bio, d.experience_years, d.consultation_fee,
              d.education, d.clinic_location, d.languages, d.rating_avg, d.review_count, d.is_featured
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       JOIN specialties s ON s.id = d.specialty_id
       WHERE d.id = ?`,
      [id]
    );
    if (!doctor) return res.status(404).json({ message: 'Doctor not found.' });
    res.json({ doctor });
  } catch (err) {
    next(err);
  }
});

router.post('/doctors', validate(createDoctorSchema), async (req, res, next) => {
  try {
    const data = req.body;
    const email = data.email.toLowerCase();

    const specialty = await queryOne('SELECT id FROM specialties WHERE id = ?', [data.specialty_id]);
    if (!specialty) {
      return res.status(400).json({ message: 'Selected medical specialty does not exist.' });
    }

    const emailExists = await queryOne('SELECT id FROM users WHERE LOWER(email) = ?', [email]);
    if (emailExists) return res.status(409).json({ message: 'Email is already registered.' });

    const licenseExists = await queryOne('SELECT id FROM doctors WHERE LOWER(license_number) = LOWER(?)', [
      data.license_number,
    ]);
    if (licenseExists) return res.status(409).json({ message: 'A doctor with this license number already exists.' });

    const hash = await bcrypt.hash(data.password, 10);

    const doctorId = await withTransaction(async () => {
      const userRes = await run(
        'INSERT INTO users (full_name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)',
        [data.full_name, email, hash, 'doctor', data.phone || null]
      );

      const docRes = await run(
        `INSERT INTO doctors
          (user_id, specialty_id, license_number, bio, experience_years, consultation_fee, education, clinic_location, languages, is_featured)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userRes.insertId,
          data.specialty_id,
          data.license_number,
          data.bio || null,
          data.experience_years,
          data.consultation_fee,
          data.education || null,
          data.clinic_location || null,
          data.languages || 'English',
          data.is_featured ? 1 : 0,
        ]
      );

      // Seed default Mon-Fri schedule for new doctor
      for (const day of [1, 2, 3, 4, 5]) {
        await run(
          'INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes, is_available) VALUES (?, ?, ?, ?, ?, ?)',
          [docRes.insertId, day, '09:00', '17:00', 30, 1]
        );
      }
      return docRes.insertId;
    });

    const doctor = await queryOne(
      `SELECT d.id, d.user_id, u.full_name, u.email, u.phone, u.is_active,
              d.specialty_id, s.name AS specialty_name, d.license_number, d.bio,
              d.experience_years, d.consultation_fee, d.education, d.clinic_location,
              d.languages, d.rating_avg, d.review_count, d.is_featured
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       JOIN specialties s ON s.id = d.specialty_id
       WHERE d.id = ?`,
      [doctorId]
    );

    res.status(201).json({
      message: 'Doctor account created successfully.',
      doctor_id: doctorId,
      doctor,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/doctors/:id', validate(updateDoctorSchema), async (req, res, next) => {
  try {
    const docId = parsePositiveIntId(req.params.id);
    if (!docId) return res.status(400).json({ message: 'Invalid doctor ID.' });

    const data = req.body;

    const outcome = await withTransaction(async () => {
      const existing = await queryOne(
        `SELECT d.*, u.full_name, u.email, u.phone, u.is_active
         FROM doctors d
         JOIN users u ON u.id = d.user_id
         WHERE d.id = ?`,
        [docId]
      );
      if (!existing) return { ok: false, status: 404, message: 'Doctor not found.' };

      if (data.specialty_id !== undefined) {
        const spec = await queryOne('SELECT id FROM specialties WHERE id = ?', [data.specialty_id]);
        if (!spec) return { ok: false, status: 400, message: 'Selected specialty does not exist.' };
      }

      if (data.email !== undefined) {
        const normEmail = data.email.toLowerCase();
        const dupEmail = await queryOne('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?', [
          normEmail,
          existing.user_id,
        ]);
        if (dupEmail) return { ok: false, status: 409, message: 'Email is already in use by another user.' };
      }

      if (data.license_number !== undefined) {
        const dupLic = await queryOne(
          'SELECT id FROM doctors WHERE LOWER(license_number) = LOWER(?) AND id != ?',
          [data.license_number, docId]
        );
        if (dupLic) return { ok: false, status: 409, message: 'License number is already assigned to another doctor.' };
      }

      await run(
        `UPDATE users
         SET full_name = ?, email = ?, phone = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          data.full_name ?? existing.full_name,
          data.email ? data.email.toLowerCase() : existing.email,
          data.phone !== undefined ? (data.phone || null) : existing.phone,
          data.is_active !== undefined ? (data.is_active ? 1 : 0) : existing.is_active,
          existing.user_id,
        ]
      );

      await run(
        `UPDATE doctors
         SET specialty_id = ?, license_number = ?, bio = ?, experience_years = ?,
             consultation_fee = ?, education = ?, clinic_location = ?, languages = ?, is_featured = ?
         WHERE id = ?`,
        [
          data.specialty_id ?? existing.specialty_id,
          data.license_number ?? existing.license_number,
          data.bio !== undefined ? (data.bio || null) : existing.bio,
          data.experience_years ?? existing.experience_years,
          data.consultation_fee ?? existing.consultation_fee,
          data.education !== undefined ? (data.education || null) : existing.education,
          data.clinic_location !== undefined ? (data.clinic_location || null) : existing.clinic_location,
          data.languages !== undefined ? (data.languages || null) : existing.languages,
          data.is_featured !== undefined ? (data.is_featured ? 1 : 0) : existing.is_featured,
          docId,
        ]
      );

      const updated = await queryOne(
        `SELECT d.id, d.user_id, u.full_name, u.email, u.phone, u.is_active,
                d.specialty_id, s.name AS specialty_name, d.license_number, d.bio,
                d.experience_years, d.consultation_fee, d.education, d.clinic_location,
                d.languages, d.rating_avg, d.review_count, d.is_featured
         FROM doctors d
         JOIN users u ON u.id = d.user_id
         JOIN specialties s ON s.id = d.specialty_id
         WHERE d.id = ?`,
        [docId]
      );
      return { ok: true, doctor: updated };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ message: outcome.message });
    }

    res.json({ message: 'Doctor updated successfully.', doctor: outcome.doctor });
  } catch (err) {
    next(err);
  }
});

router.delete('/doctors/:id', async (req, res, next) => {
  try {
    const docId = parsePositiveIntId(req.params.id);
    if (!docId) return res.status(400).json({ message: 'Invalid doctor ID.' });

    const outcome = await withTransaction(async () => {
      const doctor = await queryOne('SELECT user_id FROM doctors WHERE id = ?', [docId]);
      if (!doctor) return { ok: false, status: 404, message: 'Doctor not found.' };

      const activeAppts = await queryOne(
        "SELECT COUNT(*) AS cnt FROM appointments WHERE doctor_id = ? AND status IN ('Pending', 'Confirmed')",
        [docId]
      );
      if (activeAppts && Number(activeAppts.cnt) > 0) {
        return {
          ok: false,
          status: 400,
          message: `Cannot delete doctor with ${activeAppts.cnt} active Pending/Confirmed appointment(s). Cancel or reassign them first.`,
        };
      }

      await run('DELETE FROM users WHERE id = ?', [doctor.user_id]);
      return { ok: true };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ message: outcome.message });
    }

    res.json({ message: 'Doctor removed successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
