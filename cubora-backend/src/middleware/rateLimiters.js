const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = rateLimit;

const makeJsonHandler = (message) => (req, res) => {
  const resetTime = req.rateLimit?.resetTime;
  const retryAfterSec =
    resetTime instanceof Date
      ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
      : undefined;

  res.status(429).json({
    success: false,
    error: message,
    ...(retryAfterSec !== undefined ? { retryAfterSec } : {})
  });
};

const adminKeyGenerator = (req) => {
  const uid = req.user?.id || req.user?._id;
  if (uid) return `admin:${String(uid)}`;
  return ipKeyGenerator(req.ip || 'unknown');
};

function getRateLimitKey(req) {
  const uid = req.user?.id || req.user?._id;
  if (uid) return `user:${String(uid)}`;

  const authHeader = req.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token && process.env.JWT_SECRET) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
        if (decoded && decoded.id) {
          return `user:${String(decoded.id)}`;
        }
      } catch {
        // Invalid or expired token — fall back to normalized IP key
      }
    }
  }

  return `ip:${ipKeyGenerator(req.ip || 'unknown')}`;
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeJsonHandler('Too many attempts. Please try again later.')
});

const otpResendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeJsonHandler('Too many verification code requests. Please wait before trying again.')
});

const oauthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeJsonHandler('Too many sign-in requests. Please try again later.')
});

const communityWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeJsonHandler('You are performing actions too quickly. Please slow down.')
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getRateLimitKey,
  skip: (req) => req.method === 'OPTIONS' || req.path === '/health' || req.path === '/api/health',
  handler: makeJsonHandler('Too many requests. Please slow down.')
});

const solverLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getRateLimitKey,
  handler: makeJsonHandler('Too many solve requests. Please wait a moment.')
});

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: getRateLimitKey,
  handler: makeJsonHandler('Too many updates. Please slow down.')
});

const adminReadLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 180,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: adminKeyGenerator,
  skip: (req) => req.method !== 'GET' && req.method !== 'HEAD',
  handler: makeJsonHandler('Rate limit reached. Try again in a moment.')
});

const adminWriteLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: adminKeyGenerator,
  skip: (req) => req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS',
  handler: makeJsonHandler('Rate limit reached. Try again in a moment.')
});

// Backward-compatible export alias
const adminLimiter = adminReadLimiter;

module.exports = {
  apiLimiter,
  solverLimiter,
  writeLimiter,
  authLimiter,
  otpResendLimiter,
  oauthLimiter,
  communityWriteLimiter,
  adminLimiter,
  adminReadLimiter,
  adminWriteLimiter
};
