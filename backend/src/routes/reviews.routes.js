const express = require('express');
const { z } = require('zod');
const { query, queryOne, run, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const reviewSchema = z.object({
  doctor_id: z.number().int().positive('Valid doctor ID is required.'),
  appointment_id: z.number().int().positive('Valid completed appointment ID is required.'),
  rating: z.number().int().min(1, 'Rating must be between 1 and 5.').max(5, 'Rating must be between 1 and 5.'),
  comment: z.string().trim().min(4, 'Review comment must be at least 4 characters.').max(600),
});

router.get('/testimonials', async (req, res, next) => {
  try {
    const testimonials = await query(
      `SELECT r.id, r.rating, r.comment, r.created_at,
              pu.full_name AS patient_name,
              du.full_name AS doctor_name,
              s.name AS specialty_name
       FROM reviews r
       JOIN patients p ON p.id = r.patient_id
       JOIN users pu ON pu.id = p.user_id
       JOIN doctors d ON d.id = r.doctor_id
       JOIN users du ON du.id = d.user_id
       JOIN specialties s ON s.id = d.specialty_id
       WHERE r.rating >= 4
       ORDER BY r.created_at DESC
       LIMIT 6`
    );
    res.json({ testimonials });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('patient'), validate(reviewSchema), async (req, res, next) => {
  try {
    const { doctor_id, appointment_id, rating, comment } = req.body;

    const outcome = await withTransaction(async () => {
      const patient = await queryOne('SELECT id FROM patients WHERE user_id = ?', [req.user.id]);
      if (!patient) return { ok: false, status: 400, message: 'Patient profile not found.' };

      const appt = await queryOne(
        'SELECT id, status, patient_id, doctor_id FROM appointments WHERE id = ?',
        [appointment_id]
      );
      if (!appt) {
        return { ok: false, status: 404, message: 'Appointment not found.' };
      }
      if (appt.patient_id !== patient.id) {
        return { ok: false, status: 403, message: 'You can only review your own appointments.' };
      }
      if (appt.doctor_id !== doctor_id) {
        return { ok: false, status: 400, message: 'Review doctor does not match the appointment.' };
      }
      if (appt.status !== 'Completed') {
        return {
          ok: false,
          status: 400,
          message: 'Only completed appointments are eligible for a review.',
        };
      }

      const existing = await queryOne('SELECT id FROM reviews WHERE appointment_id = ?', [appointment_id]);
      if (existing) {
        return { ok: false, status: 409, message: 'You have already reviewed this appointment.' };
      }

      const resInsert = await run(
        'INSERT INTO reviews (doctor_id, patient_id, appointment_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
        [doctor_id, patient.id, appointment_id, rating, comment]
      );

      const stats = await queryOne(
        'SELECT COALESCE(ROUND(AVG(rating), 2), 5.0) AS avg_rating, COUNT(*) AS cnt FROM reviews WHERE doctor_id = ?',
        [doctor_id]
      );
      await run('UPDATE doctors SET rating_avg = ?, review_count = ? WHERE id = ?', [
        stats.avg_rating,
        stats.cnt,
        doctor_id,
      ]);

      const review = await queryOne('SELECT * FROM reviews WHERE id = ?', [resInsert.insertId]);
      return { ok: true, review };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ message: outcome.message });
    }

    res.status(201).json({ message: 'Thank you for your review!', review: outcome.review });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
