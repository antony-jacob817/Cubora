const crypto = require('crypto');

const EXCHANGE_TTL_MS = 2 * 60 * 1000; // 2 minutes
const PENDING_LINK_TTL_MS = 5 * 60 * 1000; // 5 minutes
const SWEEP_INTERVAL_MS = 60 * 1000; // 60 seconds
const MAX_ENTRIES = 5000;

const exchangeCodes = new Map();
const pendingLinks = new Map();

function pruneMap(map) {
  const now = Date.now();
  for (const [key, entry] of map.entries()) {
    if (!entry || entry.expiresAt <= now) {
      map.delete(key);
    }
  }
}

function pruneExpired() {
  pruneMap(exchangeCodes);
  pruneMap(pendingLinks);
}

function enforceCap(map) {
  while (map.size >= MAX_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

const sweepTimer = setInterval(pruneExpired, SWEEP_INTERVAL_MS);
if (typeof sweepTimer.unref === 'function') {
  sweepTimer.unref();
}

function createExchangeCode(userId) {
  pruneMap(exchangeCodes);
  enforceCap(exchangeCodes);
  const code = crypto.randomBytes(32).toString('hex');
  exchangeCodes.set(code, {
    userId: String(userId),
    expiresAt: Date.now() + EXCHANGE_TTL_MS
  });
  return code;
}

function consumeExchangeCode(code) {
  pruneMap(exchangeCodes);
  if (!code || typeof code !== 'string') return null;
  const entry = exchangeCodes.get(code);
  if (!entry) return null;
  exchangeCodes.delete(code);
  if (entry.expiresAt <= Date.now()) return null;
  return entry.userId;
}

function createPendingLink({ existingUserId, provider, providerData, email, existingUsername }) {
  pruneMap(pendingLinks);
  enforceCap(pendingLinks);
  const token = crypto.randomBytes(32).toString('hex');
  pendingLinks.set(token, {
    existingUserId: String(existingUserId),
    provider: provider === 'wca' ? 'wca' : 'google',
    providerData,
    email: String(email || '').toLowerCase().trim(),
    existingUsername: String(existingUsername || 'cuber'),
    expiresAt: Date.now() + PENDING_LINK_TTL_MS
  });
  return token;
}

function peekPendingLink(token) {
  pruneMap(pendingLinks);
  if (!token || typeof token !== 'string') return null;
  const entry = pendingLinks.get(token);
  if (!entry || entry.expiresAt <= Date.now()) return null;
  return entry;
}

function consumePendingLink(token) {
  pruneMap(pendingLinks);
  if (!token || typeof token !== 'string') return null;
  const entry = pendingLinks.get(token);
  if (!entry) return null;
  pendingLinks.delete(token);
  if (entry.expiresAt <= Date.now()) return null;
  return entry;
}

module.exports = {
  createExchangeCode,
  consumeExchangeCode,
  createPendingLink,
  peekPendingLink,
  consumePendingLink
};
