const VALID_STATUS_TRANSITIONS = Object.freeze({
  Pending: ['Confirmed', 'Rejected', 'Cancelled'],
  Confirmed: ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
  Rejected: [],
});

function canTransitionStatus(currentStatus, nextStatus) {
  if (currentStatus === nextStatus) return true;
  const allowed = VALID_STATUS_TRANSITIONS[currentStatus] || [];
  return allowed.includes(nextStatus);
}

function normalizeTime(timeStr) {
  if (!timeStr) return '00:00';
  const parts = String(timeStr).split(':');
  return `${parts[0].padStart(2, '0')}:${(parts[1] || '00').padStart(2, '0')}`;
}

function timeToMinutes(timeStr) {
  const [h, m] = normalizeTime(timeStr).split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function doTimesOverlap(startA, endA, startB, endB) {
  const aStart = timeToMinutes(startA);
  const aEnd = timeToMinutes(endA);
  const bStart = timeToMinutes(startB);
  const bEnd = timeToMinutes(endB);
  return aStart < bEnd && aEnd > bStart;
}

function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dateObj = new Date(y, m - 1, d);
  return (
    dateObj.getFullYear() === y &&
    dateObj.getMonth() === m - 1 &&
    dateObj.getDate() === d
  );
}

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isPastDate(dateStr) {
  return dateStr < getTodayDateString();
}

function isPastSlot(dateStr, startTime) {
  const today = getTodayDateString();
  if (dateStr < today) return true;
  if (dateStr > today) return false;
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  return timeToMinutes(startTime) <= currentMinutes + 15;
}

function generateTimeSlots(startTime, endTime, durationMinutes = 30) {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  const step = Math.max(15, Number(durationMinutes) || 30);
  const slots = [];

  for (let current = start; current + step <= end; current += step) {
    slots.push({
      start_time: minutesToTime(current),
      end_time: minutesToTime(current + step),
    });
  }
  return slots;
}

function generateBookingReference() {
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  const stamp = Date.now().toString().slice(-4);
  return `MED-${stamp}-${rand}`;
}

module.exports = {
  VALID_STATUS_TRANSITIONS,
  canTransitionStatus,
  normalizeTime,
  timeToMinutes,
  minutesToTime,
  doTimesOverlap,
  isValidDateString,
  getTodayDateString,
  isPastDate,
  isPastSlot,
  generateTimeSlots,
  generateBookingReference,
};
