// Unit tests for the pure helper functions (no database or server needed).
// Run with: npm test   (or: node --test tests/unit.test.js)
const test = require('node:test');
const assert = require('node:assert/strict');

const {
  canTransitionStatus,
  normalizeTime,
  timeToMinutes,
  minutesToTime,
  doTimesOverlap,
  isValidDateString,
  isPastDate,
  generateTimeSlots,
  generateBookingReference,
} = require('../src/utils/slots');
const { stripHtml, sanitizeObjectStrings, isValidPhone, parsePositiveIntId } = require('../src/utils/sanitize');

test('UT-01 generateTimeSlots splits working hours into equal slots', () => {
  const slots = generateTimeSlots('09:00', '11:00', 30);
  assert.equal(slots.length, 4);
  assert.deepEqual(slots[0], { start_time: '09:00', end_time: '09:30' });
  assert.deepEqual(slots[3], { start_time: '10:30', end_time: '11:00' });
});

test('UT-02 generateTimeSlots never creates a slot that ends after closing time', () => {
  const slots = generateTimeSlots('09:00', '10:10', 30);
  assert.equal(slots.length, 2);
  assert.equal(slots[slots.length - 1].end_time, '10:00');
});

test('UT-03 time conversion helpers are consistent', () => {
  assert.equal(normalizeTime('9:5'), '09:05');
  assert.equal(timeToMinutes('10:30'), 630);
  assert.equal(minutesToTime(630), '10:30');
});

test('UT-04 doTimesOverlap detects overlapping and touching ranges', () => {
  assert.equal(doTimesOverlap('10:00', '10:30', '10:15', '10:45'), true);
  assert.equal(doTimesOverlap('10:00', '10:30', '10:30', '11:00'), false); // touching is allowed
  assert.equal(doTimesOverlap('09:00', '12:00', '10:00', '10:30'), true); // fully inside
});

test('UT-05 isValidDateString accepts real dates and rejects impossible ones', () => {
  assert.equal(isValidDateString('2026-12-25'), true);
  assert.equal(isValidDateString('2026-02-31'), false);
  assert.equal(isValidDateString('2026-13-01'), false);
  assert.equal(isValidDateString('25-12-2026'), false);
});

test('UT-06 isPastDate recognises past and future dates', () => {
  assert.equal(isPastDate('2000-01-01'), true);
  assert.equal(isPastDate('2999-01-01'), false);
});

test('UT-07 canTransitionStatus allows only the transitions in the state diagram', () => {
  assert.equal(canTransitionStatus('Pending', 'Confirmed'), true);
  assert.equal(canTransitionStatus('Pending', 'Rejected'), true);
  assert.equal(canTransitionStatus('Confirmed', 'Completed'), true);
  assert.equal(canTransitionStatus('Pending', 'Completed'), false);
  assert.equal(canTransitionStatus('Cancelled', 'Confirmed'), false);
  assert.equal(canTransitionStatus('Completed', 'Cancelled'), false);
});

test('UT-08 generateBookingReference has the MED-NNNN-XXXXX format and is unique', () => {
  const a = generateBookingReference();
  const b = generateBookingReference();
  assert.match(a, /^MED-\d{4}-[A-Z0-9]{5}$/);
  assert.notEqual(a, b);
});

test('UT-09 stripHtml and sanitizeObjectStrings remove HTML but keep passwords', () => {
  assert.equal(stripHtml('<script>alert(1)</script><b>Hello</b>'), 'Hello');
  const cleaned = sanitizeObjectStrings({ name: '<i>Ann</i>', password: '<pass>' });
  assert.deepEqual(cleaned, { name: 'Ann', password: '<pass>' });
});

test('UT-10 isValidPhone and parsePositiveIntId validate user input', () => {
  assert.equal(isValidPhone('+1 (555) 123-4567'), true);
  assert.equal(isValidPhone('not-a-phone!!'), false);
  assert.equal(parsePositiveIntId('12'), 12);
  assert.equal(parsePositiveIntId('-3'), null);
  assert.equal(parsePositiveIntId('abc'), null);
});
