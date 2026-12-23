function stripHtml(value) {
  if (typeof value !== 'string') return value;
  return value
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function sanitizeObjectStrings(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeObjectStrings);
  const cleaned = {};
  for (const [key, val] of Object.entries(obj)) {
    if (key.toLowerCase().includes('password')) {
      cleaned[key] = val;
    } else if (typeof val === 'string') {
      cleaned[key] = stripHtml(val);
    } else if (val && typeof val === 'object') {
      cleaned[key] = sanitizeObjectStrings(val);
    } else {
      cleaned[key] = val;
    }
  }
  return cleaned;
}

function isValidPhone(phone) {
  if (!phone) return true;
  return /^[+\d][\d\s\-()]{5,24}$/.test(phone.trim());
}

function parsePositiveIntId(raw) {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

module.exports = {
  stripHtml,
  sanitizeObjectStrings,
  isValidPhone,
  parsePositiveIntId,
};
