import rateLimit from 'express-rate-limit';

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10, // max 10 login attempts per IP per window
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many login attempts. Please wait 15 minutes and try again.',
  },
});

export const gameScoreRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  limit: 20, // generous for fun play, blocks spam
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many score submissions. Take a quick chai break and try again!',
  },
});
