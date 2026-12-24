
const test = require('node:test');
const assert = require('node:assert/strict');

const {
  isValidDateString,
  generateTimeSlots
} = require('../src/utils/slots');

const {
  sanitizeObjectStrings
} = require('../src/utils/sanitize');

test('Leap-day validation respects leap years', () => {
  assert.equal(isValidDateString('2024-02-29'), true);
  assert.equal(isValidDateString('2023-02-29'), false);
  assert.equal(isValidDateString('2100-02-29'), false);
});

test('Short time windows return no availability', () => {
  assert.deepEqual(generateTimeSlots('09:00', '09:15', 30), []);
  assert.deepEqual(generateTimeSlots('09:00', '09:00', 30), []);
});

test('Sanitization cleans nested input while preserving passwords', () => {
  const data = {
    profile: { name: '<b>Patient</b>' },
    password: '<secret>'
  };

  assert.deepEqual(sanitizeObjectStrings(data), {
    profile: { name: 'Patient' },
    password: '<secret>'
  });
});
