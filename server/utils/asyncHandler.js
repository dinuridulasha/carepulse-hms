/**
 * Wraps an async Express route handler to forward errors to Express error middleware.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * Creates a standardized Error with an HTTP status code.
 */
const createHttpError = (statusCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

module.exports = {
  asyncHandler,
  createHttpError,
};
