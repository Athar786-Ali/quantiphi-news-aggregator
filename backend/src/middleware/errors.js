export class AppError extends Error {
  constructor(status, message, code = 'REQUEST_FAILED') {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function errorHandler(error, req, res, next) {
  if (error.name === 'ZodError')
    return res
      .status(400)
      .json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request.',
          details: error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
        },
      });
  if (error.type === 'entity.parse.failed')
    return res
      .status(400)
      .json({ error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' } });
  if (error.type === 'entity.too.large')
    return res
      .status(413)
      .json({ error: { code: 'BODY_TOO_LARGE', message: 'Request body exceeds 16 KB.' } });
  const status = error.status || 500;
  if (status === 500) console.error('Request failed:', error.name); // Never log upstream URLs or secrets.
  res
    .status(status)
    .json({
      error: {
        code: error.code || 'INTERNAL_ERROR',
        message: status === 500 ? 'Something went wrong. Please retry.' : error.message,
      },
    });
}
