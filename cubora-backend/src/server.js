const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET is not set');
  process.exit(1);
}
if (isProduction && process.env.JWT_SECRET.length < 32) {
  console.error('FATAL: JWT_SECRET must be at least 32 characters in production');
  process.exit(1);
}

const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const solverRoutes = require('./routes/solverRoutes');
const solvesRoutes = require('./routes/solvesRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const achievementsRoutes = require('./routes/achievementsRoutes');
const communityRoutes = require('./routes/communityRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const learningRoutes = require('./routes/learningRoutes');
const multiplayerRoutes = require('./routes/multiplayerRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { apiLimiter } = require('./middleware/rateLimiters');
const { initMultiplayerSocket } = require('./services/multiplayerSocket');

const app = express();
app.set('trust proxy', 1);

const httpServer = http.createServer(app);

// Build exact origin allowlist from CLIENT_URL + FRONTEND_URL
const rawOrigins = [
  ...(process.env.CLIENT_URL || '').split(','),
  ...(process.env.FRONTEND_URL || '').split(',')
]
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set(
    rawOrigins.length > 0
      ? rawOrigins
      : isProduction
        ? []
        : ['http://localhost:5173', 'http://localhost:5174']
  )
);

function corsOriginValidator(origin, cb) {
  // Allow non-browser / same-origin health checks & curl without Origin header
  if (!origin) return cb(null, true);
  const normalized = String(origin).trim().replace(/\/+$/, '');
  if (allowedOrigins.includes(normalized)) return cb(null, true);
  if (
    !isProduction &&
    (normalized.startsWith('http://localhost:') || normalized.startsWith('http://127.0.0.1:'))
  ) {
    return cb(null, true);
  }
  return cb(new Error('CORS blocked for origin'));
}

// Express-5-safe recursive NoSQL operator & prototype-pollution sanitizer
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isUnsafeKey(key) {
  return UNSAFE_KEYS.has(key) || key.startsWith('$') || key.includes('[$') || key.includes('.');
}

function stripUnsafeKeys(obj) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) stripUnsafeKeys(obj[i]);
    return;
  }
  for (const key of Object.getOwnPropertyNames(obj)) {
    if (isUnsafeKey(key)) {
      delete obj[key];
    } else {
      stripUnsafeKeys(obj[key]);
    }
  }
}

function hasUnsafeKey(obj) {
  if (!obj || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      if (hasUnsafeKey(obj[i])) return true;
    }
    return false;
  }
  for (const key of Object.getOwnPropertyNames(obj)) {
    if (isUnsafeKey(key)) return true;
    if (hasUnsafeKey(obj[key])) return true;
  }
  return false;
}

function noSqlSanitizer(req, res, next) {
  stripUnsafeKeys(req.body);
  stripUnsafeKeys(req.params);
  if (hasUnsafeKey(req.query)) {
    return res.status(400).json({
      success: false,
      error: 'Invalid query parameters'
    });
  }
  return next();
}

const io = new Server(httpServer, {
  cors: {
    origin: corsOriginValidator,
    credentials: true
  }
});

// Initialize Database Connection & Socket.IO Multiplayer Engine
connectDB();
initMultiplayerSocket(io);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.use(cors({ origin: corsOriginValidator, credentials: true }));
app.use(express.json({ limit: '256kb' }));
app.use(noSqlSanitizer);

// Lightweight Health Check Endpoint for uptime monitors & deploy probes
app.get('/api/health', (_req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  return res.status(dbConnected ? 200 : 503).json({
    ok: dbConnected,
    db: dbConnected ? 'connected' : 'disconnected',
    uptimeSec: Math.floor(process.uptime())
  });
});

// Global fallback API rate limiter (skips /api/health)
app.use('/api', apiLimiter);

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/solver', solverRoutes);
app.use('/api/solves', solvesRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/achievements', achievementsRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/learning', learningRoutes);
app.use('/api/multiplayer', multiplayerRoutes);
app.use('/api/admin', adminRoutes);

// Global Error Handler Middleware (sanitizes 500 leaks in production)
app.use((err, _req, res, _next) => {
  console.error('SERVER_ERROR_CAUGHT:', err);
  const status = err.status || (err.message === 'CORS blocked for origin' ? 403 : 500);
  const message =
    status >= 500 && isProduction
      ? 'Internal server error'
      : err.message || 'An internal server error occurred';
  res.status(status).json({
    success: false,
    error: message
  });
});

const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
  console.log(`Cubora Backend running on port ${PORT} (${isProduction ? 'production' : 'development'})`);
});

// Graceful shutdown for zero-downtime redeploys
let shuttingDown = false;
function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error('Forced exit after shutdown timeout.');
    process.exit(1);
  }, 10000);
  if (typeof forceTimer.unref === 'function') forceTimer.unref();

  io.close(() => {
    httpServer.close(() => {
      mongoose.connection
        .close(false)
        .then(() => {
          clearTimeout(forceTimer);
          console.log('Shutdown complete.');
          process.exit(0);
        })
        .catch(() => {
          clearTimeout(forceTimer);
          process.exit(1);
        });
    });
  });
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
