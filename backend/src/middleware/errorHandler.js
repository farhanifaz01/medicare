function errorHandler(err, req, res, next) {
  if (process.env.NODE_ENV !== 'test') {
    console.error('[API ERROR]', err.message);
  }

  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
    return res.status(400).json({
      message: 'Malformed JSON request body.',
    });
  }

  if (err.code === 'ER_DUP_ENTRY' || String(err.message).includes('UNIQUE constraint failed')) {
    return res.status(409).json({
      message: 'A duplicate record or conflicting appointment slot already exists.',
    });
  }

  if (
    err.code === 'ER_ROW_IS_REFERENCED_2' ||
    String(err.message).includes('FOREIGN KEY constraint failed')
  ) {
    return res.status(400).json({
      message: 'Cannot complete this operation because related records still exist.',
    });
  }

  if (String(err.message).includes('CHECK constraint failed')) {
    return res.status(400).json({
      message: 'Submitted data violates database validation rules.',
    });
  }

  if (err.statusCode) {
    return res.status(err.statusCode).json({
      message: err.message,
      errors: err.errors || undefined,
    });
  }

  res.status(500).json({
    message: 'An unexpected server error occurred. Please try again later.',
  });
}

function notFoundHandler(req, res) {
  res.status(404).json({
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

module.exports = { errorHandler, notFoundHandler };
