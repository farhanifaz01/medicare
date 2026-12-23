const express = require('express');
const { z } = require('zod');
const { query, queryOne, run, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  generateTimeSlots,
  isValidDateString,
  isPastDate,
  isPastSlot,
  doTimesOverlap,
  normalizeTime,
  getTodayDateString,
} = require('../utils/slots');
const { parsePositiveIntId } = require('../utils/sanitize');

const router = express.Router();

const scheduleSchema = z.object({
  schedules: z.array(
    z.object({
      day_of_week: z.number().int().min(0).max(6),
      start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be between 00:00 and 23:59'),
      end_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be between 00:00 and 23:59'),
      slot_duration_minutes: z.number().int().min(15).max(120).default(30),
      is_available: z.boolean().default(true),
    })
  ),
});

// Lightweight public summary stats for Homepage (real DB counts, no fake hardcoded claims)
router.get('/public-stats', async (req, res, next) => {
  try {
    const doctors = await queryOne(
      'SELECT COUNT(*) AS cnt FROM doctors d JOIN users u ON u.id = d.user_id WHERE u.is_active = 1'
    );
    const specialties = await queryOne('SELECT COUNT(*) AS cnt FROM specialties');
    const reviews = await queryOne('SELECT COUNT(*) AS cnt, COALESCE(ROUND(AVG(rating), 1), 0) AS avg_rating FROM reviews');
    const completed = await queryOne("SELECT COUNT(*) AS cnt FROM appointments WHERE status = 'Completed'");
    res.json({
      active_doctors: Number(doctors?.cnt || 0),
      specialties: Number(specialties?.cnt || 0),
      reviews: Number(reviews?.cnt || 0),
      average_rating: Number(reviews?.avg_rating || 0),
      completed_visits: Number(completed?.cnt || 0),
    });
  } catch (err) {
    next(err);
  }
});

// Doctor's own dashboard stats
router.get('/me/dashboard', authenticate, authorize('doctor'), async (req, res, next) => {
  try {
    const doctor = await queryOne('SELECT id FROM doctors WHERE user_id = ?', [req.user.id]);
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found.' });

    const today = getTodayDateString();
    const totalRow = await queryOne('SELECT COUNT(*) AS cnt FROM appointments WHERE doctor_id = ?', [doctor.id]);
    const todayRow = await queryOne(
      "SELECT COUNT(*) AS cnt FROM appointments WHERE doctor_id = ? AND appointment_date = ? AND status IN ('Pending','Confirmed','Completed')",
      [doctor.id, today]
    );
    const pendingRow = await queryOne(
      "SELECT COUNT(*) AS cnt FROM appointments WHERE doctor_id = ? AND status = 'Pending'",
      [doctor.id]
    );
    const completedRow = await queryOne(
      "SELECT COUNT(*) AS cnt FROM appointments WHERE doctor_id = ? AND status = 'Completed'",
      [doctor.id]
    );

    const todayAppointments = await query(
      `SELECT a.*, u.full_name AS patient_name, u.phone AS patient_phone, u.email AS patient_email, p.blood_group, p.gender
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       JOIN users u ON u.id = p.user_id
       WHERE a.doctor_id = ? AND a.appointment_date = ?
       ORDER BY a.start_time ASC`,
      [doctor.id, today]
    );

    const upcomingAppointments = await query(
      `SELECT a.*, u.full_name AS patient_name, u.phone AS patient_phone, u.email AS patient_email, p.blood_group, p.gender
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       JOIN users u ON u.id = p.user_id
       WHERE a.doctor_id = ? AND a.appointment_date >= ? AND a.status IN ('Pending', 'Confirmed')
       ORDER BY a.appointment_date ASC, a.start_time ASC
       LIMIT 20`,
      [doctor.id, today]
    );

    res.json({
      stats: {
        total_appointments: Number(totalRow?.cnt || 0),
        today_appointments: Number(todayRow?.cnt || 0),
        pending_requests: Number(pendingRow?.cnt || 0),
        completed_appointments: Number(completedRow?.cnt || 0),
      },
      today_appointments: todayAppointments,
      upcoming_appointments: upcomingAppointments,
    });
  } catch (err) {
    next(err);
  }
});

// Doctor's own weekly schedule
router.get('/me/schedule', authenticate, authorize('doctor'), async (req, res, next) => {
  try {
    const doctor = await queryOne('SELECT id FROM doctors WHERE user_id = ?', [req.user.id]);
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found.' });

    const schedules = await query(
      'SELECT * FROM doctor_schedules WHERE doctor_id = ? ORDER BY day_of_week ASC',
      [doctor.id]
    );
    res.json({ schedules });
  } catch (err) {
    next(err);
  }
});

router.put('/me/schedule', authenticate, authorize('doctor'), validate(scheduleSchema), async (req, res, next) => {
  try {
    const doctor = await queryOne('SELECT id FROM doctors WHERE user_id = ?', [req.user.id]);
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found.' });

    for (const item of req.body.schedules) {
      if (item.is_available && normalizeTime(item.end_time) <= normalizeTime(item.start_time)) {
        return res.status(400).json({ message: 'End time must be after start time for available days.' });
      }
    }

    await withTransaction(async () => {
      for (const item of req.body.schedules) {
        const existing = await queryOne(
          'SELECT id FROM doctor_schedules WHERE doctor_id = ? AND day_of_week = ?',
          [doctor.id, item.day_of_week]
        );
        const start = normalizeTime(item.start_time);
        const end = normalizeTime(item.end_time);

        if (existing) {
          await run(
            `UPDATE doctor_schedules
             SET start_time = ?, end_time = ?, slot_duration_minutes = ?, is_available = ?
             WHERE id = ?`,
            [start, end, item.slot_duration_minutes, item.is_available ? 1 : 0, existing.id]
          );
        } else {
          await run(
            `INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes, is_available)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [doctor.id, item.day_of_week, start, end, item.slot_duration_minutes, item.is_available ? 1 : 0]
          );
        }
      }
    });

    const updated = await query(
      'SELECT * FROM doctor_schedules WHERE doctor_id = ? ORDER BY day_of_week ASC',
      [doctor.id]
    );
    res.json({ message: 'Availability schedule updated successfully.', schedules: updated });
  } catch (err) {
    next(err);
  }
});

// Public doctor listing with search, specialty filter, featured, pagination
router.get('/', async (req, res, next) => {
  try {
    const search = (req.query.search || '').trim();
    const specialty = (req.query.specialty || '').trim();
    const featured = req.query.featured === 'true';
    const rawPage = req.query.page ?? '1';
    const rawLimit = req.query.limit ?? '12';
    if (!/^\d+$/.test(String(rawPage)) || !/^\d+$/.test(String(rawLimit))) {
      return res.status(400).json({ message: 'page and limit must be positive whole numbers.' });
    }
    const page = Math.max(1, Number(rawPage));
    const limit = Math.min(50, Math.max(1, Number(rawLimit)));
    const offset = (page - 1) * limit;

    const conditions = ['u.is_active = 1'];
    const params = [];

    if (search) {
      conditions.push('(LOWER(u.full_name) LIKE ? OR LOWER(s.name) LIKE ? OR LOWER(COALESCE(d.bio, \'\')) LIKE ?)');
      const term = `%${search.toLowerCase()}%`;
      params.push(term, term, term);
    }
    if (specialty) {
      const numericSpecId = parsePositiveIntId(specialty);
      if (numericSpecId) {
        conditions.push('(s.slug = ? OR s.id = ?)');
        params.push(specialty, numericSpecId);
      } else {
        conditions.push('s.slug = ?');
        params.push(specialty);
      }
    }
    if (featured) {
      conditions.push('d.is_featured = 1');
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countRow = await queryOne(
      `SELECT COUNT(*) AS total
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       JOIN specialties s ON s.id = d.specialty_id
       ${whereClause}`,
      params
    );

    const doctors = await query(
      `SELECT d.id, d.user_id, u.full_name, u.email, u.phone, u.avatar_url,
              d.specialty_id, s.name AS specialty_name, s.slug AS specialty_slug,
              d.license_number, d.bio, d.experience_years, d.consultation_fee,
              d.education, d.clinic_location, d.languages, d.rating_avg, d.review_count, d.is_featured
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       JOIN specialties s ON s.id = d.specialty_id
       ${whereClause}
       ORDER BY d.is_featured DESC, d.rating_avg DESC, u.full_name ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      doctors,
      pagination: {
        total: Number(countRow?.total || 0),
        page,
        limit,
        total_pages: Math.ceil(Number(countRow?.total || 0) / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Doctor profile details + schedules + reviews
router.get('/:id', async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid doctor ID.' });

    const doctor = await queryOne(
      `SELECT d.id, d.user_id, u.full_name, u.email, u.phone, u.avatar_url,
              d.specialty_id, s.name AS specialty_name, s.slug AS specialty_slug,
              d.license_number, d.bio, d.experience_years, d.consultation_fee,
              d.education, d.clinic_location, d.languages, d.rating_avg, d.review_count, d.is_featured
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       JOIN specialties s ON s.id = d.specialty_id
       WHERE d.id = ? AND u.is_active = 1`,
      [id]
    );
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found.' });
    }

    const schedules = await query(
      'SELECT * FROM doctor_schedules WHERE doctor_id = ? AND is_available = 1 ORDER BY day_of_week ASC',
      [id]
    );
    const reviews = await query(
      `SELECT r.id, r.rating, r.comment, r.created_at, u.full_name AS patient_name
       FROM reviews r
       JOIN patients p ON p.id = r.patient_id
       JOIN users u ON u.id = p.user_id
       WHERE r.doctor_id = ?
       ORDER BY r.created_at DESC`,
      [id]
    );

    res.json({ doctor, schedules, reviews });
  } catch (err) {
    next(err);
  }
});

// Compute available time slots for a specific date (overlap-aware)
router.get('/:id/slots', async (req, res, next) => {
  try {
    const doctorId = parsePositiveIntId(req.params.id);
    if (!doctorId) return res.status(400).json({ message: 'Invalid doctor ID.' });

    const doctor = await queryOne(
      'SELECT d.id FROM doctors d JOIN users u ON u.id = d.user_id WHERE d.id = ? AND u.is_active = 1',
      [doctorId]
    );
    if (!doctor) return res.status(404).json({ message: 'Doctor not found or inactive.' });

    const dateStr = String(req.query.date || '');
    if (!isValidDateString(dateStr)) {
      return res.status(400).json({ message: 'Please provide a valid calendar date (YYYY-MM-DD).' });
    }
    if (isPastDate(dateStr)) {
      return res.json({ date: dateStr, slots: [], message: 'Cannot book appointments in the past.' });
    }

    const [y, m, d] = dateStr.split('-').map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay();

    const schedule = await queryOne(
      'SELECT * FROM doctor_schedules WHERE doctor_id = ? AND day_of_week = ? AND is_available = 1',
      [doctorId, dayOfWeek]
    );

    if (!schedule) {
      return res.json({ date: dateStr, slots: [], message: 'Doctor is not available on this day.' });
    }

    const allSlots = generateTimeSlots(
      schedule.start_time,
      schedule.end_time,
      schedule.slot_duration_minutes
    );

    const bookedRows = await query(
      `SELECT start_time, end_time FROM appointments
       WHERE doctor_id = ? AND appointment_date = ?
         AND status IN ('Pending', 'Confirmed', 'Completed')`,
      [doctorId, dateStr]
    );

    const availableSlots = allSlots.filter(
      (slot) =>
        !isPastSlot(dateStr, slot.start_time) &&
        !bookedRows.some((booked) =>
          doTimesOverlap(slot.start_time, slot.end_time, booked.start_time, booked.end_time)
        )
    );

    res.json({
      date: dateStr,
      slot_duration_minutes: schedule.slot_duration_minutes,
      slots: availableSlots,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
