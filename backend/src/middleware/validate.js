const { sanitizeObjectStrings } = require('../utils/sanitize');

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const sanitized = source === 'body' ? sanitizeObjectStrings(req[source]) : req[source];
    const result = schema.safeParse(sanitized);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return res.status(400).json({
        message: errors[0]?.message || 'Validation failed.',
        errors,
      });
    }
    req[source] = result.data;
    next();
  };
}

module.exports = { validate };
