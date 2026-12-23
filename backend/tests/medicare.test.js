process.env.NODE_ENV = 'test';
process.env.DB_CLIENT = 'sqlite';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const { initDatabase, closeDatabase, run, queryOne } = require('../src/config/db');
const { seedIfEmpty } = require('../src/utils/seedSqlite');
const {
  canTransitionStatus,
  doTimesOverlap,
  isValidDateString,
  generateTimeSlots,
} = require('../src/utils/slots');
const { stripHtml, isValidPhone } = require('../src/utils/sanitize');
const app = require('../src/app');

const TEST_DB_PATH = path.join(__dirname, '..', 'data', 'unit_test_medicare.sqlite');

function getFutureWeekday(minDaysAhead = 2, targetDow = 1) {
  const d = new Date();
  d.setDate(d.getDate() + minDaysAhead);
  while (d.getDay() !== targetDow) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getPastDate(daysAgo = 3) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

let server;
let baseUrl;
let patientToken;
let patient2Token;
let doctorToken;
let adminToken;

async function apiReq(method, url, token, body, extraHeaders = {}) {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${url}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test.before(async () => {
  if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
  await initDatabase({ dbClient: 'sqlite', sqlitePath: TEST_DB_PATH });
  await seedIfEmpty();

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const p1 = await apiReq('POST', '/auth/login', null, { email: 'john.doe@example.com', password: 'Patient123!' });
  const p2 = await apiReq('POST', '/auth/login', null, { email: 'maria.garcia@example.com', password: 'Patient123!' });
  const doc = await apiReq('POST', '/auth/login', null, { email: 'sarah.johnson@medicare.com', password: 'Doctor123!' });
  const adm = await apiReq('POST', '/auth/login', null, { email: 'admin@medicare.com', password: 'Admin123!' });

  patientToken = p1.data.token;
  patient2Token = p2.data.token;
  doctorToken = doc.data.token;
  adminToken = adm.data.token;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await closeDatabase();
  if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
});

// ---- Pure Unit Tests ----

test('Unit: slot utilities detect overlaps, invalid dates, and status transitions', () => {
  assert.equal(doTimesOverlap('10:00', '10:30', '10:15', '10:45'), true);
  assert.equal(doTimesOverlap('10:00', '10:30', '10:30', '11:00'), false);
  assert.equal(isValidDateString('2026-02-31'), false);
  assert.equal(isValidDateString('2026-12-25'), true);

  const slots = generateTimeSlots('09:00', '11:00', 30);
  assert.equal(slots.length, 4);
  assert.deepEqual(slots[0], { start_time: '09:00', end_time: '09:30' });

  // Valid transitions
  assert.equal(canTransitionStatus('Pending', 'Confirmed'), true);
  assert.equal(canTransitionStatus('Pending', 'Rejected'), true);
  assert.equal(canTransitionStatus('Confirmed', 'Completed'), true);
  assert.equal(canTransitionStatus('Confirmed', 'Cancelled'), true);

  // Invalid transitions
  assert.equal(canTransitionStatus('Completed', 'Pending'), false);
  assert.equal(canTransitionStatus('Completed', 'Cancelled'), false);
  assert.equal(canTransitionStatus('Cancelled', 'Confirmed'), false);
  assert.equal(canTransitionStatus('Rejected', 'Confirmed'), false);
});

test('Unit: XSS sanitization & phone validation helpers', () => {
  assert.equal(stripHtml('<script>alert(1)</script><b>Hello</b>'), 'Hello');
  assert.equal(isValidPhone('+1 (555) 123-4567'), true);
  assert.equal(isValidPhone('not-a-phone!!'), false);
});

// ---- Integration & Functional Tests ----

test('Appointment booking: valid booking succeeds, past & invalid dates fail', async () => {
  const pastRes = await apiReq('POST', '/appointments', patientToken, {
    doctor_id: 1,
    appointment_date: getPastDate(2),
    start_time: '10:00',
    reason_for_visit: 'Past date attempt',
  });
  assert.equal(pastRes.status, 400);

  const badDateRes = await apiReq('POST', '/appointments', patientToken, {
    doctor_id: 1,
    appointment_date: '2026-02-31',
    start_time: '10:00',
    reason_for_visit: 'Invalid calendar date',
  });
  assert.equal(badDateRes.status, 400);

  const nextTue = getFutureWeekday(4, 2);
  const res = await apiReq('POST', '/appointments', patientToken, {
    doctor_id: 1,
    appointment_date: nextTue,
    start_time: '15:00',
    reason_for_visit: 'Follow-up blood pressure check',
  });
  assert.equal(res.status, 201);
  assert.equal(res.data.appointment.status, 'Pending');
  assert.match(res.data.appointment.booking_reference, /^MED-/);

  // Cleanup
  await apiReq('DELETE', `/appointments/${res.data.appointment.id}`, adminToken);
});

test('Appointment conflicts: prevents duplicate, concurrent double-booking, and patient overlap', async () => {
  const nextWed = getFutureWeekday(7, 3);

  // Simultaneous booking race test
  const [r1, r2] = await Promise.all([
    apiReq('POST', '/appointments', patientToken, {
      doctor_id: 1,
      appointment_date: nextWed,
      start_time: '15:30',
      reason_for_visit: 'Concurrent request A',
    }),
    apiReq('POST', '/appointments', patient2Token, {
      doctor_id: 1,
      appointment_date: nextWed,
      start_time: '15:30',
      reason_for_visit: 'Concurrent request B',
    }),
  ]);
  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [201, 409]);

  const winner = r1.status === 201 ? r1.data.appointment : r2.data.appointment;
  const winnerToken = r1.status === 201 ? patientToken : patient2Token;

  // Same patient tries overlapping time with a DIFFERENT doctor
  const patientOverlap = await apiReq('POST', '/appointments', winnerToken, {
    doctor_id: 2,
    appointment_date: nextWed,
    start_time: '15:30',
    reason_for_visit: 'Overlapping visit with another doctor',
  });
  assert.equal(patientOverlap.status, 409);

  // Cancel releases slot
  const cancelRes = await apiReq('PATCH', `/appointments/${winner.id}/status`, winnerToken, {
    status: 'Cancelled',
  });
  assert.equal(cancelRes.status, 200);

  // Slot can now be re-booked
  const rebook = await apiReq('POST', '/appointments', patientToken, {
    doctor_id: 1,
    appointment_date: nextWed,
    start_time: '15:30',
    reason_for_visit: 'Booking released slot',
  });
  assert.equal(rebook.status, 201);

  await apiReq('DELETE', `/appointments/${winner.id}`, adminToken);
  await apiReq('DELETE', `/appointments/${rebook.data.appointment.id}`, adminToken);
});

test('Appointment status transitions enforce state machine & RBAC', async () => {
  const nextThu = getFutureWeekday(8, 4);
  const created = await apiReq('POST', '/appointments', patientToken, {
    doctor_id: 1,
    appointment_date: nextThu,
    start_time: '16:00',
    reason_for_visit: 'Transition workflow test',
  });
  const id = created.data.appointment.id;

  // Patient cannot confirm
  const patConfirm = await apiReq('PATCH', `/appointments/${id}/status`, patientToken, { status: 'Confirmed' });
  assert.equal(patConfirm.status, 403);

  // Doctor cannot jump Pending -> Completed directly
  const jump = await apiReq('PATCH', `/appointments/${id}/status`, doctorToken, { status: 'Completed' });
  assert.equal(jump.status, 400);

  // Another patient cannot cancel someone else's booking
  const otherPat = await apiReq('PATCH', `/appointments/${id}/status`, patient2Token, { status: 'Cancelled' });
  assert.equal(otherPat.status, 403);

  // Valid lifecycle: Pending -> Confirmed -> Completed
  const confirm = await apiReq('PATCH', `/appointments/${id}/status`, doctorToken, { status: 'Confirmed' });
  assert.equal(confirm.status, 200);

  const complete = await apiReq('PATCH', `/appointments/${id}/status`, doctorToken, {
    status: 'Completed',
    doctor_notes: 'All vitals look great.',
  });
  assert.equal(complete.status, 200);

  // Completed is terminal (even for admin)
  const reopen = await apiReq('PATCH', `/appointments/${id}/status`, adminToken, { status: 'Pending' });
  assert.equal(reopen.status, 400);

  await apiReq('DELETE', `/appointments/${id}`, adminToken);
});

test('Admin Doctor CRUD & Specialty CRUD enforce integrity and prevent duplicates', async () => {
  // Specialty Create
  const specRes = await apiReq('POST', '/specialties', adminToken, {
    name: 'Psychiatry',
    description: 'Mental health care',
    icon: 'Brain',
    is_featured: false,
  });
  assert.equal(specRes.status, 201);
  const specId = specRes.data.specialty.id;

  // Duplicate specialty blocked
  const dupSpec = await apiReq('POST', '/specialties', adminToken, { name: 'psychiatry' });
  assert.equal(dupSpec.status, 409);

  // Edit specialty
  const editSpec = await apiReq('PUT', `/specialties/${specId}`, adminToken, {
    name: 'Clinical Psychiatry',
    description: 'Updated description',
  });
  assert.equal(editSpec.status, 200);
  assert.equal(editSpec.data.specialty.name, 'Clinical Psychiatry');

  // Cannot rename specialty to duplicate existing Cardiology
  const dupEdit = await apiReq('PUT', `/specialties/${specId}`, adminToken, { name: 'Cardiology' });
  assert.equal(dupEdit.status, 409);

  // Doctor Create
  const createDoc = await apiReq('POST', '/admin/doctors', adminToken, {
    full_name: 'Dr. Alice Tester',
    email: 'alice.tester@medicare.com',
    password: 'Password123!',
    phone: '+1-555-8888',
    specialty_id: specId,
    license_number: 'MD-TEST-9901',
    experience_years: 7,
    consultation_fee: 140,
  });
  assert.equal(createDoc.status, 201);
  const docId = createDoc.data.doctor_id;

  // Cannot delete specialty while doctor is assigned
  const blockedSpecDel = await apiReq('DELETE', `/specialties/${specId}`, adminToken);
  assert.equal(blockedSpecDel.status, 400);

  // Read doctor
  const readDoc = await apiReq('GET', `/admin/doctors/${docId}`, adminToken);
  assert.equal(readDoc.status, 200);
  assert.equal(readDoc.data.doctor.full_name, 'Dr. Alice Tester');

  // Update doctor
  const updDoc = await apiReq('PUT', `/admin/doctors/${docId}`, adminToken, {
    full_name: 'Dr. Alice Updated',
    consultation_fee: 185,
  });
  assert.equal(updDoc.status, 200);
  assert.equal(updDoc.data.doctor.consultation_fee, 185);

  // Non-admin blocked from doctor CRUD
  const forbiddenDoc = await apiReq('POST', '/admin/doctors', patientToken, {
    full_name: 'Fake Doc',
    email: 'fake@example.com',
    password: 'Password123!',
    specialty_id: specId,
    license_number: 'MD-FAKE-1',
  });
  assert.equal(forbiddenDoc.status, 403);

  // Delete doctor safely (no active bookings)
  const delDoc = await apiReq('DELETE', `/admin/doctors/${docId}`, adminToken);
  assert.equal(delDoc.status, 200);

  // Now specialty can be deleted safely
  const delSpec = await apiReq('DELETE', `/specialties/${specId}`, adminToken);
  assert.equal(delSpec.status, 200);
});

test('Review submission validation enforces completed eligibility, bounds, ownership, and uniqueness', async () => {
  // Missing appointment_id rejected
  const noAppt = await apiReq('POST', '/reviews', patientToken, {
    doctor_id: 1,
    rating: 5,
    comment: 'Trying to review without visit',
  });
  assert.equal(noAppt.status, 400);

  // Create a Pending appointment & try to review it before completion
  const nextFri = getFutureWeekday(9, 5);
  const booked = await apiReq('POST', '/appointments', patientToken, {
    doctor_id: 1,
    appointment_date: nextFri,
    start_time: '16:30',
    reason_for_visit: 'Review eligibility test',
  });
  const apptId = booked.data.appointment.id;

  const pendingReview = await apiReq('POST', '/reviews', patientToken, {
    doctor_id: 1,
    appointment_id: apptId,
    rating: 5,
    comment: 'Too early to review!',
  });
  assert.equal(pendingReview.status, 400);

  // Complete appointment
  await apiReq('PATCH', `/appointments/${apptId}/status`, doctorToken, { status: 'Confirmed' });
  await apiReq('PATCH', `/appointments/${apptId}/status`, doctorToken, { status: 'Completed' });

  // Invalid rating (>5) rejected
  const badRating = await apiReq('POST', '/reviews', patientToken, {
    doctor_id: 1,
    appointment_id: apptId,
    rating: 6,
    comment: 'Invalid stars count',
  });
  assert.equal(badRating.status, 400);

  // Empty comment rejected
  const emptyComment = await apiReq('POST', '/reviews', patientToken, {
    doctor_id: 1,
    appointment_id: apptId,
    rating: 5,
    comment: '   ',
  });
  assert.equal(emptyComment.status, 400);

  // Another patient cannot review someone else's appointment
  const wrongPatient = await apiReq('POST', '/reviews', patient2Token, {
    doctor_id: 1,
    appointment_id: apptId,
    rating: 1,
    comment: 'Spoofed review attempt',
  });
  assert.equal(wrongPatient.status, 403);

  // Valid review succeeds
  const validRev = await apiReq('POST', '/reviews', patientToken, {
    doctor_id: 1,
    appointment_id: apptId,
    rating: 4,
    comment: 'Very clear explanation and courteous staff.',
  });
  assert.equal(validRev.status, 201);

  // Duplicate review for same appointment blocked
  const dupRev = await apiReq('POST', '/reviews', patientToken, {
    doctor_id: 1,
    appointment_id: apptId,
    rating: 5,
    comment: 'Second review attempt',
  });
  assert.equal(dupRev.status, 409);

  // Cleanup
  await run('DELETE FROM reviews WHERE id = ?', [validRev.data.review.id]);
  await apiReq('DELETE', `/appointments/${apptId}`, adminToken);
});

test('Security: malformed JSON, invalid IDs, CSRF origin check, and XSS stripping', async () => {
  // Invalid ID param returns 400 instead of 500/NaN
  const badId = await apiReq('GET', '/doctors/not-a-number');
  assert.equal(badId.status, 400);

  // Cross-origin state-changing request rejected
  const csrfRes = await apiReq(
    'POST',
    '/contact',
    null,
    { full_name: 'Mallory', email: 'm@evil.com', subject: 'Hi', message: 'Testing origin block!' },
    { Origin: 'https://evil-attacker.example' }
  );
  assert.equal(csrfRes.status, 403);

  // Malformed JSON returns clean 400
  const badJsonRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{invalid json',
  });
  assert.equal(badJsonRes.status, 400);

  // Public stats returns real DB counts
  const pubStats = await apiReq('GET', '/doctors/public-stats');
  assert.equal(pubStats.status, 200);
  assert.equal(pubStats.data.active_doctors, 6);
  assert.equal(pubStats.data.specialties, 8);
});
