// Limits how many requests one IP address can send, to slow down password guessing and abuse.
// The numbers can be changed in .env (the automated tests raise them).
const rateLimit = require('express-rate-limit');
const { TooManyRequestsError } = require('../errors/AppError');

function createLimiter(windowMinutes, max, message) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-7', // sends the RateLimit-* headers
    legacyHeaders: false,
    handler: (req, res, next) => next(new TooManyRequestsError(message)),
  });
}

// Login and register: strict, because this is where passwords are guessed
const authLimiter = createLimiter(
  15,
  Number(process.env.AUTH_RATE_LIMIT_MAX) || 30,
  'Too many login attempts. Please wait a few minutes and try again'
);

// Everything else under /api: generous, only stops runaway scripts
const apiLimiter = createLimiter(
  1,
  Number(process.env.API_RATE_LIMIT_MAX) || 300,
  'Too many requests. Please slow down'
);

module.exports = { authLimiter, apiLimiter };
