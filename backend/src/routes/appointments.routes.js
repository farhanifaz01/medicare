const express = require('express');
const { z } = require('zod');
const { query, queryOne, run, withTransaction } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  canTransitionStatus,
  doTimesOverlap,
  generateTimeSlots,
  isValidDateString,
  isPastSlot,
  normalizeTime,
  generateBookingReference,
} = require('../utils/slots');
const { createNotification } = require('../utils/mailer');
const { parsePositiveIntId } = require('../utils/sanitize');

const router = express.Router();

const createAppointmentSchema = z.object({
  doctor_id: z.number().int().positive(),
  appointment_date: z.string().refine(isValidDateString, 'A valid calendar date (YYYY-MM-DD) is required.'),
  start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Valid start time (HH:MM) is required.'),
  reason_for_visit: z.string().trim().min(4, 'Please briefly describe the reason for your visit (min 4 chars).').max(500),
});

const statusSchema = z.object({
  status: z.enum(['Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected']),
  doctor_notes: z.string().trim().max(1000).optional(),
  cancellation_reason: z.string().trim().max(255).optional(),
});

const rescheduleSchema = z.object({
  appointment_date: z.string().refine(isValidDateString, 'A valid calendar date (YYYY-MM-DD) is required.'),
  start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Valid start time (HH:MM) is required.'),
});

async function verifySlotAvailability(
  doctorId,
  dateStr,
  rawStartTime,
  { excludeAppointmentId = null, patientId = null } = {}
) {
  const startTime = normalizeTime(rawStartTime);

  if (!isValidDateString(dateStr)) {
    return { ok: false, status: 400, message: 'Invalid calendar date.' };
  }
  if (isPastSlot(dateStr, startTime)) {
    return { ok: false, status: 400, message: 'Cannot schedule an appointment in the past.' };
  }

  const [y, m, d] = dateStr.split('-').map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay();

  const schedule = await queryOne(
    'SELECT * FROM doctor_schedules WHERE doctor_id = ? AND day_of_week = ? AND is_available = 1',
    [doctorId, dayOfWeek]
  );
  if (!schedule) {
    return { ok: false, status: 400, message: 'Selected doctor is not available on this day.' };
  }

  const slots = generateTimeSlots(schedule.start_time, schedule.end_time, schedule.slot_duration_minutes);
  const matchingSlot = slots.find((s) => s.start_time === startTime);
  if (!matchingSlot) {
    return { ok: false, status: 400, message: 'Selected time slot is outside the doctor’s working hours.' };
  }

  // Check exact AND overlapping bookings for this doctor
  const doctorApptsSql = excludeAppointmentId
    ? `SELECT id, start_time, end_time FROM appointments
       WHERE doctor_id = ? AND appointment_date = ?
         AND status IN ('Pending', 'Confirmed', 'Completed') AND id != ?`
    : `SELECT id, start_time, end_time FROM appointments
       WHERE doctor_id = ? AND appointment_date = ?
         AND status IN ('Pending', 'Confirmed', 'Completed')`;
  const doctorApptsParams = excludeAppointmentId
    ? [doctorId, dateStr, excludeAppointmentId]
    : [doctorId, dateStr];

  const doctorAppts = await query(doctorApptsSql, doctorApptsParams);
  const doctorConflict = doctorAppts.find((a) =>
    doTimesOverlap(matchingSlot.start_time, matchingSlot.end_time, a.start_time, a.end_time)
  );
  if (doctorConflict) {
    return {
      ok: false,
      status: 409,
      message: 'This time slot overlaps an existing booking for this doctor. Please select another slot.',
    };
  }

  // Prevent the same patient from double-booking overlapping appointments
  if (patientId) {
    const patientApptsSql = excludeAppointmentId
      ? `SELECT id, start_time, end_time FROM appointments
         WHERE patient_id = ? AND appointment_date = ?
           AND status IN ('Pending', 'Confirmed') AND id != ?`
      : `SELECT id, start_time, end_time FROM appointments
         WHERE patient_id = ? AND appointment_date = ?
           AND status IN ('Pending', 'Confirmed')`;
    const patientApptsParams = excludeAppointmentId
      ? [patientId, dateStr, excludeAppointmentId]
      : [patientId, dateStr];

    const patientAppts = await query(patientApptsSql, patientApptsParams);
    const patientConflict = patientAppts.find((a) =>
      doTimesOverlap(matchingSlot.start_time, matchingSlot.end_time, a.start_time, a.end_time)
    );
    if (patientConflict) {
      return {
        ok: false,
        status: 409,
        message: 'You already have another appointment scheduled at an overlapping time.',
      };
    }
  }

  return { ok: true, slot: matchingSlot };
}

// Get appointments scoped by role
router.get('/', authenticate, async (req, res, next) => {
  try {
    const statusFilter = (req.query.status || '').trim();
    const params = [];
    const conditions = [];

    if (req.user.role === 'patient') {
      const patient = await queryOne('SELECT id FROM patients WHERE user_id = ?', [req.user.id]);
      if (!patient) return res.json({ appointments: [] });
      conditions.push('a.patient_id = ?');
      params.push(patient.id);
    } else if (req.user.role === 'doctor') {
      const doctor = await queryOne('SELECT id FROM doctors WHERE user_id = ?', [req.user.id]);
      if (!doctor) return res.json({ appointments: [] });
      conditions.push('a.doctor_id = ?');
      params.push(doctor.id);
    }

    if (statusFilter && statusFilter !== 'All') {
      if (!['Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected'].includes(statusFilter)) {
        return res.status(400).json({ message: 'Invalid status filter.' });
      }
      conditions.push('a.status = ?');
      params.push(statusFilter);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const appointments = await query(
      `SELECT a.*,
              du.full_name AS doctor_name, d.consultation_fee, d.clinic_location,
              s.name AS specialty_name, s.slug AS specialty_slug,
              pu.full_name AS patient_name, pu.email AS patient_email, pu.phone AS patient_phone,
              r.id AS review_id, r.rating AS review_rating
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       JOIN users du ON du.id = d.user_id
       JOIN specialties s ON s.id = d.specialty_id
       JOIN patients p ON p.id = a.patient_id
       JOIN users pu ON pu.id = p.user_id
       LEFT JOIN reviews r ON r.appointment_id = a.id
       ${whereClause}
       ORDER BY a.appointment_date DESC, a.start_time DESC`,
      params
    );

    res.json({ appointments });
  } catch (err) {
    next(err);
  }
});

// Book a new appointment (patient only, transactional)
router.post('/', authenticate, authorize('patient'), validate(createAppointmentSchema), async (req, res, next) => {
  try {
    const { doctor_id, appointment_date, start_time, reason_for_visit } = req.body;

    const outcome = await withTransaction(async () => {
      const patient = await queryOne('SELECT id FROM patients WHERE user_id = ?', [req.user.id]);
      if (!patient) {
        return { ok: false, status: 400, message: 'Patient profile not found.' };
      }

      const doctor = await queryOne(
        `SELECT d.id, d.user_id, u.full_name AS doctor_name, s.name AS specialty_name
         FROM doctors d
         JOIN users u ON u.id = d.user_id
         JOIN specialties s ON s.id = d.specialty_id
         WHERE d.id = ? AND u.is_active = 1`,
        [doctor_id]
      );
      if (!doctor) {
        return { ok: false, status: 404, message: 'Selected doctor was not found or is inactive.' };
      }

      const check = await verifySlotAvailability(doctor_id, appointment_date, start_time, {
        patientId: patient.id,
      });
      if (!check.ok) {
        return check;
      }

      const reference = generateBookingReference();
      const result = await run(
        `INSERT INTO appointments
          (patient_id, doctor_id, appointment_date, start_time, end_time, status, reason_for_visit, booking_reference)
         VALUES (?, ?, ?, ?, ?, 'Pending', ?, ?)`,
        [
          patient.id,
          doctor_id,
          appointment_date,
          check.slot.start_time,
          check.slot.end_time,
          reason_for_visit,
          reference,
        ]
      );

      await createNotification({
        userId: req.user.id,
        title: 'Appointment Booking Received',
        message: `Your request with ${doctor.doctor_name} (${doctor.specialty_name}) on ${appointment_date} at ${check.slot.start_time} is Pending confirmation. Ref: ${reference}.`,
        type: 'booking',
        channel: 'email_mock',
      });

      await createNotification({
        userId: doctor.user_id,
        title: 'New Appointment Request',
        message: `${req.user.full_name} requested an appointment on ${appointment_date} at ${check.slot.start_time}.`,
        type: 'booking',
        channel: 'in_app',
      });

      const created = await queryOne(
        `SELECT a.*, du.full_name AS doctor_name, s.name AS specialty_name, d.clinic_location, d.consultation_fee
         FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id
         JOIN users du ON du.id = d.user_id
         JOIN specialties s ON s.id = d.specialty_id
         WHERE a.id = ?`,
        [result.insertId]
      );

      return { ok: true, appointment: created };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ message: outcome.message });
    }

    res.status(201).json({
      message: 'Appointment booked successfully!',
      appointment: outcome.appointment,
    });
  } catch (err) {
    next(err);
  }
});

// Update status with strict state machine & role authorization
router.patch('/:id/status', authenticate, validate(statusSchema), async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid appointment ID.' });

    const { status, doctor_notes, cancellation_reason } = req.body;

    const outcome = await withTransaction(async () => {
      const appt = await queryOne(
        `SELECT a.*, p.user_id AS patient_user_id, d.user_id AS doctor_user_id, du.full_name AS doctor_name
         FROM appointments a
         JOIN patients p ON p.id = a.patient_id
         JOIN doctors d ON d.id = a.doctor_id
         JOIN users du ON du.id = d.user_id
         WHERE a.id = ?`,
        [id]
      );
      if (!appt) {
        return { ok: false, status: 404, message: 'Appointment not found.' };
      }

      if (req.user.role === 'patient') {
        if (appt.patient_user_id !== req.user.id) {
          return { ok: false, status: 403, message: 'You can only manage your own appointments.' };
        }
        if (status !== 'Cancelled') {
          return { ok: false, status: 403, message: 'Patients can only cancel their appointments.' };
        }
      } else if (req.user.role === 'doctor') {
        if (appt.doctor_user_id !== req.user.id) {
          return { ok: false, status: 403, message: 'You can only manage your own appointments.' };
        }
      }

      if (appt.status === status) {
        return { ok: false, status: 400, message: `Appointment is already marked as "${status}".` };
      }

      if (!canTransitionStatus(appt.status, status)) {
        return {
          ok: false,
          status: 400,
          message: `Invalid status transition from "${appt.status}" to "${status}".`,
        };
      }

      await run(
        `UPDATE appointments
         SET status = ?, doctor_notes = ?, cancellation_reason = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          status,
          doctor_notes !== undefined && req.user.role !== 'patient' ? doctor_notes : appt.doctor_notes,
          cancellation_reason !== undefined ? cancellation_reason : appt.cancellation_reason,
          id,
        ]
      );

      await createNotification({
        userId: appt.patient_user_id,
        title: `Appointment ${status}`,
        message: `Your appointment with ${appt.doctor_name} on ${appt.appointment_date} at ${appt.start_time} is now ${status}.`,
        type: 'status',
        channel: 'email_mock',
      });

      if (req.user.role === 'patient') {
        await createNotification({
          userId: appt.doctor_user_id,
          title: 'Appointment Cancelled by Patient',
          message: `${req.user.full_name} cancelled the appointment on ${appt.appointment_date} at ${appt.start_time}.`,
          type: 'status',
          channel: 'in_app',
        });
      }

      const updated = await queryOne('SELECT * FROM appointments WHERE id = ?', [id]);
      return { ok: true, appointment: updated };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ message: outcome.message });
    }

    res.json({ message: `Appointment updated to ${status}.`, appointment: outcome.appointment });
  } catch (err) {
    next(err);
  }
});

// Reschedule appointment (patient or admin, transactional & overlap-safe)
router.patch('/:id/reschedule', authenticate, authorize('patient', 'admin'), validate(rescheduleSchema), async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid appointment ID.' });

    const { appointment_date, start_time } = req.body;

    const outcome = await withTransaction(async () => {
      const appt = await queryOne(
        `SELECT a.*, p.user_id AS patient_user_id, d.user_id AS doctor_user_id, du.full_name AS doctor_name
         FROM appointments a
         JOIN patients p ON p.id = a.patient_id
         JOIN doctors d ON d.id = a.doctor_id
         JOIN users du ON du.id = d.user_id
         WHERE a.id = ?`,
        [id]
      );
      if (!appt) return { ok: false, status: 404, message: 'Appointment not found.' };

      if (req.user.role === 'patient' && appt.patient_user_id !== req.user.id) {
        return { ok: false, status: 403, message: 'You can only reschedule your own appointments.' };
      }
      if (!['Pending', 'Confirmed'].includes(appt.status)) {
        return { ok: false, status: 400, message: 'Only Pending or Confirmed appointments can be rescheduled.' };
      }

      const check = await verifySlotAvailability(appt.doctor_id, appointment_date, start_time, {
        excludeAppointmentId: id,
        patientId: appt.patient_id,
      });
      if (!check.ok) {
        return check;
      }

      await run(
        `UPDATE appointments
         SET appointment_date = ?, start_time = ?, end_time = ?, status = 'Pending', updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [appointment_date, check.slot.start_time, check.slot.end_time, id]
      );

      await createNotification({
        userId: appt.doctor_user_id,
        title: 'Appointment Rescheduled',
        message: `An appointment was rescheduled to ${appointment_date} at ${check.slot.start_time}. Please review.`,
        type: 'booking',
        channel: 'in_app',
      });

      const updated = await queryOne('SELECT * FROM appointments WHERE id = ?', [id]);
      return { ok: true, appointment: updated };
    });

    if (!outcome.ok) {
      return res.status(outcome.status).json({ message: outcome.message });
    }

    res.json({ message: 'Appointment rescheduled successfully.', appointment: outcome.appointment });
  } catch (err) {
    next(err);
  }
});

// Delete appointment (admin only)
router.delete('/:id', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const id = parsePositiveIntId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid appointment ID.' });

    const result = await run('DELETE FROM appointments WHERE id = ?', [id]);
    if (!result.changes) return res.status(404).json({ message: 'Appointment not found.' });
    res.json({ message: 'Appointment deleted permanently.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
