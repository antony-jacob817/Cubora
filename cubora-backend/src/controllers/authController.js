const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Achievement = require('../models/Achievement');
const DeletedAccount = require('../models/DeletedAccount');
const { createNotification } = require('./notificationController');
const { disconnectUserSockets } = require('../services/multiplayerSocket');
const {
  sendVerificationOtpEmail,
  sendPasswordResetOtpEmail
} = require('../services/emailService');
const { isAdminEmail } = require('../utils/adminConfig');
const { getPublicError, getSafeOAuthErrorCode } = require('../utils/safeError');
const { validatePassword } = require('../utils/passwordPolicy');
const {
  createExchangeCode,
  consumeExchangeCode,
  createPendingLink,
  peekPendingLink,
  consumePendingLink
} = require('../services/oauthExchangeStore');
const {
  isGoogleConfigured,
  getFrontendUrl,
  buildGoogleAuthUrl,
  verifyGoogleState,
  exchangeGoogleCodeForProfile
} = require('../services/googleAuthService');
const {
  isWcaConfigured,
  buildWcaAuthUrl,
  verifyWcaState,
  exchangeWcaCodeForMe,
  fetchOfficialWcaStats
} = require('../services/wcaService');

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com'
]);

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const MAX_PASSWORD_LENGTH = 128;
const WCA_ID_REGEX = /^\d{4}[A-Z]{4}\d{2}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;
const AVATAR_PATH_REGEX = /^\/Avatars\/[A-Za-z0-9 _.-]+\.(png|jpg|jpeg|webp)$/i;
const WCA_SYNC_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours
const DEFAULT_CUBORA_AVATAR = '/Avatars/Pixel Pal.png';

function isValidAvatarValue(rawAvatar, allowAdminLogo = false) {
  if (typeof rawAvatar !== 'string') return false;
  const trimmed = rawAvatar.trim();
  if (!trimmed) return false;
  if (allowAdminLogo && trimmed === '/favicon.png') return true;
  if (trimmed.includes('..')) return false;
  return AVATAR_PATH_REGEX.test(trimmed);
}

const generateToken = (id) => {
  const expiresIn = process.env.JWT_EXPIRES_IN || process.env.JWT_ACCESS_TOKEN_EXPIRES || '7d';
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: typeof expiresIn === 'number' || !isNaN(Number(expiresIn)) ? Number(expiresIn) : expiresIn
  });
};

function hashOtp(otp) {
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(String(otp))
    .digest('hex');
}

function generateNumericOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function isDisposableEmail(email) {
  const domain = String(email || '').split('@')[1]?.toLowerCase().trim();
  return Boolean(domain && DISPOSABLE_DOMAINS.has(domain));
}

function safeCompareHex(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== hexB.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(hexA, 'hex'), Buffer.from(hexB, 'hex'));
  } catch {
    return false;
  }
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function touchLastLogin(userId) {
  if (!userId) return;
  try {
    await User.updateOne({ _id: userId }, { $set: { lastLoginAt: new Date() } });
  } catch (err) {
    console.error('Non-blocking lastLoginAt update error:', err?.message || err);
  }
}

async function generateUniqueUsername(rawSeed) {
  const cleaned = String(rawSeed || 'cuber')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 18) || 'cuber';

  let candidate = cleaned;
  for (let i = 0; i < 12; i++) {
    const exists = await User.exists({ username: candidate });
    if (!exists) return candidate;
    candidate = `${cleaned.slice(0, 14)}${crypto.randomInt(100, 9999)}`;
  }
  return `cuber_${crypto.randomBytes(3).toString('hex')}`;
}

function serializeUser(user) {
  if (!user) return null;
  const obj = typeof user.toObject === 'function' ? user.toObject() : user;
  const isAdmin = Boolean(obj.emailVerified && isAdminEmail(obj.email));
  return {
    _id: obj._id,
    name: obj.name,
    email: obj.email,
    username: obj.username,
    about: obj.about,
    avatar: isAdmin ? '/favicon.png' : obj.avatar,
    role: obj.role,
    isAdmin,
    suspended: Boolean(obj.suspended),
    elo: obj.elo ?? 1200,
    bestElo: obj.bestElo ?? obj.elo ?? 1200,
    multiplayerWins: obj.multiplayerWins || 0,
    multiplayerLosses: obj.multiplayerLosses || 0,
    multiplayerStreak: obj.multiplayerStreak || 0,
    equippedBadges: obj.equippedBadges || [null, null, null],
    emailVerified: Boolean(obj.emailVerified),
    hasPassword: obj.hasPassword !== false,
    needsOnboarding: isAdmin ? false : Boolean(obj.needsOnboarding),
    googleLinked: Boolean(obj.googleId),
    wcaId: obj.wcaId || null,
    wcaVerified: Boolean(obj.wcaVerified),
    wcaName: obj.wcaName || null,
    wcaCountryIso2: obj.wcaCountryIso2 || null,
    wcaAvatarUrl: obj.wcaAvatarUrl || null,
    wcaLinkedAt: obj.wcaLinkedAt || null,
    wcaStats: obj.wcaStats || null,
    createdAt: obj.created_at || obj.createdAt
  };
}

// @desc    Register user with Email OTP verification
// @route   POST /api/auth/register (aliased as /api/auth/signup)
// @access  Public
exports.register = async (req, res) => {
  try {
    const rawName = String(req.body?.name || req.body?.username || '').trim();
    const rawUsername = String(req.body?.username || '').trim().toLowerCase();
    const email = String(req.body?.email || '').toLowerCase().trim();
    const password = String(req.body?.password || '');

    if (!email || !password || (!rawName && !rawUsername)) {
      return res.status(400).json({ success: false, error: 'Please provide username, email, and password.' });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    }
    if (isDisposableEmail(email)) {
      return res.status(400).json({ success: false, error: 'Disposable email addresses are not allowed.' });
    }
    const pwCheck = validatePassword(password, {
      email,
      username: rawUsername,
      name: rawName
    });
    if (!pwCheck.valid) {
      return res.status(400).json({
        success: false,
        error: pwCheck.message,
        errors: pwCheck.errors
      });
    }
    if (rawUsername && !USERNAME_REGEX.test(rawUsername)) {
      return res.status(400).json({
        success: false,
        error: 'Username must be 3–20 characters using lowercase letters, numbers, or underscores.'
      });
    }

    const existing = await User.findOne({ email }).select('+emailOtpLastSentAt');
    if (existing && existing.emailVerified) {
      return res.status(400).json({ success: false, error: 'An account with this email already exists.' });
    }

    const otp = generateNumericOtp();
    const otpHash = hashOtp(otp);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
    const displayName = rawName || rawUsername;

    let user;
    if (existing && !existing.emailVerified) {
      // Check username collision if user changed it
      if (rawUsername && rawUsername !== existing.username) {
        const taken = await User.findOne({ username: rawUsername, _id: { $ne: existing._id } });
        if (taken) {
          return res.status(400).json({ success: false, error: 'Username is already taken.' });
        }
        existing.username = rawUsername;
      }
      existing.name = displayName;
      existing.password = password;
      existing.hasPassword = true;
      existing.emailOtpHash = otpHash;
      existing.emailOtpExpiresAt = expiresAt;
      existing.emailOtpAttempts = 0;
      existing.emailOtpLastSentAt = new Date();
      user = await existing.save();
    } else {
      let desiredUsername = rawUsername;
      if (desiredUsername) {
        const taken = await User.exists({ username: desiredUsername });
        if (taken) {
          return res.status(400).json({ success: false, error: 'Username is already taken.' });
        }
      } else {
        desiredUsername = await generateUniqueUsername(displayName || email.split('@')[0]);
      }

      user = await User.create({
        name: displayName,
        username: desiredUsername,
        email,
        password,
        hasPassword: true,
        emailVerified: false,
        emailOtpHash: otpHash,
        emailOtpExpiresAt: expiresAt,
        emailOtpAttempts: 0,
        emailOtpLastSentAt: new Date()
      });
    }

    const delivery = await sendVerificationOtpEmail({ to: user.email, otp, name: user.name });

    return res.status(201).json({
      success: true,
      requiresVerification: true,
      email: user.email,
      devMode: process.env.NODE_ENV !== 'production' && delivery.mode === 'console'
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(400).json({ success: false, error: 'Email or username is already registered.' });
    }
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

exports.signup = exports.register;

// @desc    Verify 6-digit Email OTP
// @route   POST /api/auth/verify-email
// @access  Public
exports.verifyEmail = async (req, res) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const otp = String(req.body?.otp || '').replace(/\D/g, '');

    if (!email || otp.length !== 6) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email and 6-digit code.' });
    }

    const user = await User.findOne({ email }).select(
      '+emailOtpHash +emailOtpExpiresAt +emailOtpAttempts +emailOtpLastSentAt'
    );
    if (!user) {
      return res.status(404).json({ success: false, error: 'Account not found.' });
    }

    if (user.emailVerified) {
      await touchLastLogin(user._id);
      return res.status(200).json({
        success: true,
        token: generateToken(user._id),
        user: serializeUser(user)
      });
    }

    if (!user.emailOtpHash || !user.emailOtpExpiresAt || user.emailOtpExpiresAt.getTime() < Date.now()) {
      return res.status(400).json({
        success: false,
        code: 'OTP_EXPIRED',
        error: 'Verification code has expired. Request a new code.'
      });
    }

    if ((user.emailOtpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        code: 'OTP_MAX_ATTEMPTS',
        error: 'Too many incorrect attempts. Please request a new code.'
      });
    }

    const submittedHash = hashOtp(otp);
    if (!safeCompareHex(submittedHash, user.emailOtpHash)) {
      const updated = await User.findOneAndUpdate(
        { _id: user._id },
        { $inc: { emailOtpAttempts: 1 } },
        { returnDocument: 'after' }
      ).select('+emailOtpAttempts');
      const attempts = updated?.emailOtpAttempts || OTP_MAX_ATTEMPTS;
      if (attempts >= OTP_MAX_ATTEMPTS) {
        await User.updateOne(
          { _id: user._id },
          { $unset: { emailOtpHash: 1, emailOtpExpiresAt: 1 } }
        );
      }
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - attempts);
      return res.status(400).json({
        success: false,
        error: remaining > 0
          ? `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new code.'
      });
    }

    user.emailVerified = true;
    user.emailOtpHash = undefined;
    user.emailOtpExpiresAt = undefined;
    user.emailOtpAttempts = 0;
    user.emailOtpLastSentAt = undefined;
    user.lastLoginAt = new Date();
    await user.save();

    return res.status(200).json({
      success: true,
      token: generateToken(user._id),
      user: serializeUser(user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Resend 6-digit Email OTP (60s cooldown)
// @route   POST /api/auth/resend-otp
// @access  Public
exports.resendOtp = async (req, res) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    }

    const user = await User.findOne({ email }).select('+emailOtpLastSentAt');
    if (!user) {
      return res.status(404).json({ success: false, error: 'No pending account found for that email.' });
    }
    if (user.emailVerified) {
      return res.status(400).json({ success: false, error: 'This email is already verified. Please sign in.' });
    }

    if (user.emailOtpLastSentAt) {
      const elapsed = Date.now() - user.emailOtpLastSentAt.getTime();
      if (elapsed < OTP_COOLDOWN_MS) {
        const retryAfterSec = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          success: false,
          retryAfterSec,
          error: `Please wait ${retryAfterSec}s before requesting another code.`
        });
      }
    }

    const otp = generateNumericOtp();
    user.emailOtpHash = hashOtp(otp);
    user.emailOtpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
    user.emailOtpAttempts = 0;
    user.emailOtpLastSentAt = new Date();
    await user.save();

    const delivery = await sendVerificationOtpEmail({ to: user.email, otp, name: user.name });
    return res.status(200).json({
      success: true,
      email: user.email,
      devMode: process.env.NODE_ENV !== 'production' && delivery.mode === 'console'
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Flexible Login (Email, Username, or WCA ID + Password)
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const rawId = String(req.body?.identifier || req.body?.email || '').trim().slice(0, 100);
    const password = String(req.body?.password || '');

    if (!rawId || !password) {
      return res.status(400).json({ success: false, error: 'Please provide your login identifier and password.' });
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      return res.status(400).json({ success: false, error: 'Invalid credentials.' });
    }

    let query;
    if (WCA_ID_REGEX.test(rawId)) {
      query = { wcaId: rawId.toUpperCase() };
    } else if (rawId.includes('@')) {
      query = { email: rawId.toLowerCase() };
    } else {
      query = { username: new RegExp(`^${escapeRegex(rawId)}$`, 'i') };
    }

    const user = await User.findOne(query).select('+password +emailOtpLastSentAt');
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid credentials.' });
    }

    if (user.hasPassword === false) {
      return res.status(400).json({
        success: false,
        error: 'This account uses Google/WCA sign-in. Continue with Google/WCA or set a password in Settings.'
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, error: 'Invalid credentials.' });
    }

    if (user.suspended) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        error: 'This account has been suspended.'
      });
    }

    if (!user.emailVerified) {
      // Send a fresh OTP if outside cooldown
      const elapsed = user.emailOtpLastSentAt ? Date.now() - user.emailOtpLastSentAt.getTime() : Infinity;
      if (elapsed >= OTP_COOLDOWN_MS) {
        const otp = generateNumericOtp();
        user.emailOtpHash = hashOtp(otp);
        user.emailOtpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
        user.emailOtpAttempts = 0;
        user.emailOtpLastSentAt = new Date();
        await user.save();
        await sendVerificationOtpEmail({ to: user.email, otp, name: user.name }).catch(() => {});
      }
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email,
        message: 'Please verify your email to continue.'
      });
    }

    await touchLastLogin(user._id);
    return res.status(200).json({
      success: true,
      token: generateToken(user._id),
      user: serializeUser(user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Exchange one-time OAuth code for JWT + serialized user
// @route   POST /api/auth/oauth/exchange
// @access  Public
exports.oauthExchange = async (req, res) => {
  try {
    const code = String(req.body?.code || '').trim();
    const userId = consumeExchangeCode(code);
    if (!userId) {
      return res.status(400).json({ success: false, error: 'OAuth session expired or already used. Please sign in again.' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User account not found.' });
    }
    if (user.suspended) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        error: 'This account has been suspended.'
      });
    }

    await touchLastLogin(user._id);
    return res.status(200).json({
      success: true,
      token: generateToken(user._id),
      user: serializeUser(user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Inspect pending OAuth account-link prompt
// @route   GET /api/auth/oauth/pending-link/:token
// @access  Public
exports.getPendingLink = (req, res) => {
  const token = String(req.params?.token || '').trim();
  const entry = peekPendingLink(token);
  if (!entry) {
    return res.status(404).json({
      success: false,
      error: 'This link request has expired or was already used. Please sign in again.'
    });
  }
  return res.status(200).json({
    success: true,
    data: {
      provider: entry.provider,
      email: entry.email,
      existingUsername: entry.existingUsername,
      wcaId: entry.provider === 'wca' ? entry.providerData?.wcaId || null : null
    }
  });
};

// @desc    Confirm linking Google/WCA to an existing email-matched Cubora account
// @route   POST /api/auth/oauth/confirm-link
// @access  Public
exports.confirmPendingLink = async (req, res) => {
  try {
    const token = String(req.body?.token || '').trim();
    const entry = consumePendingLink(token);
    if (!entry) {
      return res.status(400).json({
        success: false,
        error: 'This link request has expired or was already used. Please sign in again.'
      });
    }

    const user = await User.findById(entry.existingUserId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'Matching Cubora account was not found.' });
    }
    if (user.suspended) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        error: 'This account has been suspended.'
      });
    }

    if (entry.provider === 'google') {
      const sub = String(entry.providerData?.sub || '');
      if (!sub) {
        return res.status(400).json({ success: false, error: 'Invalid Google profile payload.' });
      }
      const conflict = await User.findOne({ _id: { $ne: user._id }, googleId: sub });
      if (conflict) {
        return res.status(409).json({
          success: false,
          error: 'This Google account is already linked to another Cubora profile.'
        });
      }
      user.googleId = sub;
      user.emailVerified = true;
      if (!user.avatar) user.avatar = DEFAULT_CUBORA_AVATAR;
      await user.save();
    } else if (entry.provider === 'wca') {
      const profile = entry.providerData || {};
      const orConflicts = [{ wcaUserId: profile.wcaUserId }];
      if (profile.wcaId) orConflicts.push({ wcaId: profile.wcaId });
      const conflict = await User.findOne({ _id: { $ne: user._id }, $or: orConflicts });
      if (conflict) {
        return res.status(409).json({
          success: false,
          error: 'This WCA account is already linked to another Cubora profile.'
        });
      }
      user.wcaUserId = profile.wcaUserId;
      if (profile.wcaId) user.wcaId = profile.wcaId;
      user.wcaName = profile.name || user.wcaName;
      user.wcaCountryIso2 = profile.countryIso2 || user.wcaCountryIso2;
      user.wcaAvatarUrl = profile.avatarUrl || user.wcaAvatarUrl;
      user.wcaVerified = Boolean(profile.wcaId);
      user.wcaLinkedAt = user.wcaLinkedAt || new Date();
      user.emailVerified = true;
      if (profile.stats) user.wcaStats = profile.stats;
      if (!user.avatar) user.avatar = DEFAULT_CUBORA_AVATAR;
      await user.save();
    }

    await touchLastLogin(user._id);
    return res.status(200).json({
      success: true,
      token: generateToken(user._id),
      user: serializeUser(user)
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        error: 'That provider account is already linked to another Cubora profile.'
      });
    }
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Complete 1-step onboarding (Display Name, Username, Avatar) for new OAuth users
// @route   POST /api/auth/complete-onboarding
// @access  Private
exports.completeOnboarding = async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const rawUsername = String(req.body?.username || '').trim().toLowerCase();
    const rawAvatar = String(req.body?.avatar || '').trim();

    if (!rawName || rawName.length > 50) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a display name (1–50 characters).'
      });
    }
    if (!USERNAME_REGEX.test(rawUsername)) {
      return res.status(400).json({
        success: false,
        error: 'Username must be 3–20 characters using lowercase letters, numbers, or underscores.'
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found.' });

    const taken = await User.findOne({
      _id: { $ne: user._id },
      username: new RegExp(`^${escapeRegex(rawUsername)}$`, 'i')
    });
    if (taken) {
      return res.status(400).json({ success: false, error: 'That username is already taken.' });
    }

    if (rawAvatar && !isValidAvatarValue(rawAvatar, Boolean(user.emailVerified && isAdminEmail(user.email)))) {
      return res.status(400).json({ success: false, error: 'Please choose a valid Cubora avatar.' });
    }

    user.name = rawName;
    user.username = rawUsername;
    user.avatar = rawAvatar || user.avatar || DEFAULT_CUBORA_AVATAR;
    user.needsOnboarding = false;
    await user.save();

    return res.status(200).json({
      success: true,
      user: serializeUser(user)
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(400).json({ success: false, error: 'That username is already taken.' });
    }
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Start Google OAuth 2.0 login flow
// @route   GET /api/auth/google/start
// @access  Public
exports.googleStart = (req, res) => {
  if (!isGoogleConfigured()) {
    return res.status(503).json({
      success: false,
      error: 'Google OAuth is not configured on this server yet.'
    });
  }
  return res.redirect(buildGoogleAuthUrl({ mode: 'login' }));
};

// @desc    Generate authenticated Google link URL
// @route   POST /api/auth/google/link-url
// @access  Private
exports.googleLinkUrl = (req, res) => {
  if (!isGoogleConfigured()) {
    return res.status(503).json({
      success: false,
      error: 'Google OAuth is not configured on this server yet.'
    });
  }
  const url = buildGoogleAuthUrl({ mode: 'link', userId: req.user.id });
  return res.status(200).json({ success: true, url });
};

// @desc    Unlink Google account (guarded against lockout)
// @route   DELETE /api/auth/google/unlink
// @access  Private
exports.googleUnlink = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found.' });

    if (user.hasPassword === false && !user.wcaVerified) {
      return res.status(400).json({
        success: false,
        error: 'Set a password or link a verified WCA account before unlinking Google so you do not lose access.'
      });
    }

    user.googleId = undefined;
    await user.save();

    return res.status(200).json({ success: true, data: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Handle Google OAuth 2.0 callback (login & link modes, strict 1-to-1)
// @route   GET /api/auth/google/callback
// @access  Public
exports.googleCallback = async (req, res) => {
  const frontendUrl = getFrontendUrl();
  let mode = 'login';
  try {
    if (!isGoogleConfigured()) {
      return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent('Google sign-in is not configured.')}`);
    }
    if (req.query.error) {
      let errTarget = '/login?oauth_error=';
      try {
        const peek = jwt.decode(String(req.query.state || ''));
        if (peek && peek.mode === 'link') errTarget = '/settings?google_error=';
      } catch {
        // ignore decode errors
      }
      return res.redirect(`${frontendUrl}${errTarget}${encodeURIComponent('Google sign-in was cancelled.')}`);
    }

    const { code, state } = req.query;
    const decoded = verifyGoogleState(String(state || ''));
    mode = decoded.mode === 'link' ? 'link' : 'login';
    if (!code) {
      throw new Error('Missing authorization code from Google.');
    }

    const profile = await exchangeGoogleCodeForProfile(String(code));

    if (mode === 'link') {
      if (!decoded.userId) throw new Error('Missing Cubora account reference.');
      const user = await User.findById(decoded.userId);
      if (!user) throw new Error('Cubora account not found.');
      if (user.suspended) {
        return res.redirect(`${frontendUrl}/login?error=account_suspended`);
      }

      const googleConflict = await User.findOne({ _id: { $ne: user._id }, googleId: profile.sub });
      if (googleConflict) {
        return res.redirect(`${frontendUrl}/settings?google_error=already_linked`);
      }

      const emailConflict = await User.findOne({ _id: { $ne: user._id }, email: profile.email });
      if (emailConflict) {
        return res.redirect(`${frontendUrl}/settings?google_error=email_in_use`);
      }

      user.googleId = profile.sub;
      if (user.email.toLowerCase() === profile.email.toLowerCase()) {
        user.emailVerified = true;
      }
      await user.save();

      return res.redirect(`${frontendUrl}/settings?google=linked`);
    }

    // mode === 'login': 1) Match by googleId first
    let user = await User.findOne({ googleId: profile.sub });
    if (user) {
      if (user.suspended) {
        return res.redirect(`${frontendUrl}/login?error=account_suspended`);
      }
      user.emailVerified = true;
      if (!user.avatar) user.avatar = DEFAULT_CUBORA_AVATAR;
      await user.save();
      const exchangeCode = createExchangeCode(user._id);
      return res.redirect(`${frontendUrl}/auth/oauth-callback?code=${encodeURIComponent(exchangeCode)}`);
    }

    // 2) Match by email second — ask user before linking (never duplicate or silently link)
    const emailMatch = await User.findOne({ email: profile.email });
    if (emailMatch) {
      if (emailMatch.suspended) {
        return res.redirect(`${frontendUrl}/login?error=account_suspended`);
      }
      const pendingToken = createPendingLink({
        existingUserId: emailMatch._id,
        provider: 'google',
        providerData: profile,
        email: emailMatch.email,
        existingUsername: emailMatch.username || emailMatch.name
      });
      return res.redirect(`${frontendUrl}/auth/oauth-callback?pending_link=${encodeURIComponent(pendingToken)}`);
    }

    // 3) No match — create 1 brand-new verified account flagged for onboarding
    const uniqueUsername = await generateUniqueUsername(profile.name || profile.email.split('@')[0]);
    user = await User.create({
      name: profile.name,
      username: uniqueUsername,
      email: profile.email,
      password: crypto.randomBytes(24).toString('hex'),
      hasPassword: false,
      needsOnboarding: true,
      emailVerified: true,
      googleId: profile.sub,
      avatar: DEFAULT_CUBORA_AVATAR
    });

    const exchangeCode = createExchangeCode(user._id);
    return res.redirect(`${frontendUrl}/auth/oauth-callback?code=${encodeURIComponent(exchangeCode)}`);
  } catch (error) {
    console.error('Google OAuth callback error:', error.message);
    const safeErr = getSafeOAuthErrorCode(error, 'google_failed');
    if (mode === 'link') {
      return res.redirect(`${frontendUrl}/settings?google_error=${encodeURIComponent(safeErr)}`);
    }
    return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent(safeErr)}`);
  }
};

// @desc    Start WCA OAuth 2.0 login flow
// @route   GET /api/auth/wca/start?mode=login
// @access  Public
exports.wcaStart = (req, res) => {
  if (!isWcaConfigured()) {
    return res.status(503).json({
      success: false,
      error: 'WCA OAuth is not configured on this server yet.'
    });
  }
  return res.redirect(buildWcaAuthUrl({ mode: 'login' }));
};

// @desc    Generate authenticated WCA link URL
// @route   POST /api/auth/wca/link-url
// @access  Private
exports.wcaLinkUrl = (req, res) => {
  if (!isWcaConfigured()) {
    return res.status(503).json({
      success: false,
      error: 'WCA OAuth is not configured on this server yet.'
    });
  }
  const url = buildWcaAuthUrl({ mode: 'link', userId: req.user.id });
  return res.status(200).json({ success: true, url });
};

// @desc    Handle WCA OAuth 2.0 callback (login & link modes)
// @route   GET /api/auth/wca/callback
// @access  Public
exports.wcaCallback = async (req, res) => {
  const frontendUrl = getFrontendUrl();
  let mode = 'login';
  try {
    if (!isWcaConfigured()) {
      return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent('WCA OAuth is not configured.')}`);
    }
    if (req.query.error) {
      let target = '/login?oauth_error=';
      try {
        const peekState = verifyWcaState(String(req.query.state || ''));
        if (peekState && peekState.mode === 'link') target = '/settings?wca_error=';
      } catch {
        // invalid/missing state stays on login error redirect
      }
      return res.redirect(`${frontendUrl}${target}${encodeURIComponent('WCA authorization was cancelled.')}`);
    }

    const { code, state } = req.query;
    const decoded = verifyWcaState(String(state || ''));
    mode = decoded.mode === 'link' ? 'link' : 'login';
    if (!code) throw new Error('Missing authorization code from WCA.');

    const profile = await exchangeWcaCodeForMe(String(code));
    const stats = profile.wcaId ? await fetchOfficialWcaStats(profile.wcaId) : null;

    if (mode === 'link') {
      if (!decoded.userId) throw new Error('Missing Cubora account reference.');
      const user = await User.findById(decoded.userId);
      if (!user) throw new Error('Cubora account not found.');
      if (user.suspended) {
        return res.redirect(`${frontendUrl}/login?error=account_suspended`);
      }

      const orConflicts = [{ wcaUserId: profile.wcaUserId }];
      if (profile.wcaId) orConflicts.push({ wcaId: profile.wcaId });
      if (profile.email) orConflicts.push({ email: profile.email });
      const conflict = await User.findOne({ _id: { $ne: user._id }, $or: orConflicts });
      if (conflict) {
        return res.redirect(`${frontendUrl}/settings?wca_error=already_linked`);
      }

      user.wcaUserId = profile.wcaUserId;
      user.wcaId = profile.wcaId || user.wcaId;
      user.wcaName = profile.name;
      user.wcaCountryIso2 = profile.countryIso2;
      user.wcaAvatarUrl = profile.avatarUrl;
      user.wcaVerified = Boolean(profile.wcaId);
      user.wcaLinkedAt = new Date();
      if (stats) user.wcaStats = stats;
      await user.save();

      return res.redirect(`${frontendUrl}/settings?wca=linked`);
    }

    // mode === 'login': 1) Match by WCA provider ID or WCA ID first
    const providerLookup = [{ wcaUserId: profile.wcaUserId }];
    if (profile.wcaId) providerLookup.push({ wcaId: profile.wcaId });

    let user = await User.findOne({ $or: providerLookup });
    if (user) {
      if (user.suspended) {
        return res.redirect(`${frontendUrl}/login?error=account_suspended`);
      }
      user.wcaUserId = profile.wcaUserId;
      if (profile.wcaId) user.wcaId = profile.wcaId;
      user.wcaName = profile.name;
      user.wcaCountryIso2 = profile.countryIso2;
      user.wcaAvatarUrl = profile.avatarUrl;
      user.wcaVerified = Boolean(profile.wcaId);
      user.wcaLinkedAt = user.wcaLinkedAt || new Date();
      user.emailVerified = true;
      if (stats) user.wcaStats = stats;
      if (!user.avatar) user.avatar = DEFAULT_CUBORA_AVATAR;
      await user.save();
      const exchangeCode = createExchangeCode(user._id);
      return res.redirect(`${frontendUrl}/auth/oauth-callback?code=${encodeURIComponent(exchangeCode)}`);
    }

    // 2) Match by email second — ask user before linking (never duplicate or silently link)
    if (profile.email) {
      const emailMatch = await User.findOne({ email: profile.email });
      if (emailMatch) {
        if (emailMatch.suspended) {
          return res.redirect(`${frontendUrl}/login?error=account_suspended`);
        }
        const pendingToken = createPendingLink({
          existingUserId: emailMatch._id,
          provider: 'wca',
          providerData: { ...profile, stats },
          email: emailMatch.email,
          existingUsername: emailMatch.username || emailMatch.name
        });
        return res.redirect(`${frontendUrl}/auth/oauth-callback?pending_link=${encodeURIComponent(pendingToken)}`);
      }
    }

    // 3) No match — create 1 brand-new verified account flagged for onboarding
    const email = profile.email || `wca_${profile.wcaUserId}@users.cubora.local`;
    const uniqueUsername = await generateUniqueUsername(profile.wcaId || profile.name);
    user = await User.create({
      name: profile.name,
      username: uniqueUsername,
      email,
      password: crypto.randomBytes(24).toString('hex'),
      hasPassword: false,
      needsOnboarding: true,
      emailVerified: true,
      wcaUserId: profile.wcaUserId,
      wcaId: profile.wcaId || undefined,
      wcaName: profile.name,
      wcaCountryIso2: profile.countryIso2,
      wcaAvatarUrl: profile.avatarUrl,
      wcaVerified: Boolean(profile.wcaId),
      wcaLinkedAt: new Date(),
      wcaStats: stats,
      avatar: DEFAULT_CUBORA_AVATAR
    });

    const exchangeCode = createExchangeCode(user._id);
    return res.redirect(`${frontendUrl}/auth/oauth-callback?code=${encodeURIComponent(exchangeCode)}`);
  } catch (error) {
    console.error('WCA OAuth callback error:', error.message);
    const safeErr = getSafeOAuthErrorCode(error, 'wca_failed');
    if (mode === 'link') {
      return res.redirect(`${frontendUrl}/settings?wca_error=${encodeURIComponent(safeErr)}`);
    }
    return res.redirect(`${frontendUrl}/login?oauth_error=${encodeURIComponent(safeErr)}`);
  }
};

// @desc    Re-sync official WCA 3x3 PBs (6-hour rate limit)
// @route   POST /api/auth/wca/sync
// @access  Private
exports.wcaSync = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
    if (!user.wcaId) return res.status(400).json({ success: false, error: 'No WCA ID is linked to this account.' });

    if (user.wcaStats?.updatedAt) {
      const elapsed = Date.now() - new Date(user.wcaStats.updatedAt).getTime();
      if (elapsed < WCA_SYNC_COOLDOWN_MS) {
        const hrs = Math.ceil((WCA_SYNC_COOLDOWN_MS - elapsed) / (60 * 60 * 1000));
        return res.status(429).json({
          success: false,
          error: `WCA stats were synced recently. Please try again in ~${hrs}h.`
        });
      }
    }

    const stats = await fetchOfficialWcaStats(user.wcaId);
    if (!stats) {
      return res.status(502).json({ success: false, error: 'Could not reach WCA servers right now. Try again shortly.' });
    }

    user.wcaStats = stats;
    await user.save();
    return res.status(200).json({ success: true, data: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Unlink WCA account (guarded against lockout)
// @route   DELETE /api/auth/wca/unlink
// @access  Private
exports.wcaUnlink = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found.' });

    if (user.hasPassword === false && !user.googleId) {
      return res.status(400).json({
        success: false,
        error: 'Set a password or link Google first before unlinking WCA so you do not lose access to your account.'
      });
    }

    user.wcaUserId = undefined;
    user.wcaId = undefined;
    user.wcaName = null;
    user.wcaCountryIso2 = null;
    user.wcaAvatarUrl = null;
    user.wcaVerified = false;
    user.wcaLinkedAt = null;
    user.wcaStats = null;
    await user.save();

    return res.status(200).json({ success: true, data: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    return res.status(200).json({ success: true, data: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Update user avatar
// @route   PUT /api/auth/avatar
// @access  Private
exports.updateAvatar = async (req, res) => {
  try {
    const { avatar } = req.body;
    if (!avatar) {
      return res.status(400).json({ success: false, error: 'Please provide an avatar value' });
    }
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const isAdmin = Boolean(user.emailVerified && isAdminEmail(user.email));
    if (!isValidAvatarValue(avatar, isAdmin)) {
      return res.status(400).json({ success: false, error: 'Please choose a valid Cubora avatar.' });
    }

    user.avatar = String(avatar).trim();
    await user.save();
    return res.status(200).json({ success: true, data: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Update user display name
// @route   PUT /api/auth/name
// @access  Private
exports.updateName = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || name.trim() === '') {
      return res.status(400).json({ success: false, error: 'Please provide a valid display name' });
    }
    const trimmedName = name.trim();
    if (trimmedName.length > 50) {
      return res.status(400).json({ success: false, error: 'Display name cannot exceed 50 characters' });
    }
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    const limitDurationMs = 24 * 60 * 60 * 1000;
    if (user.name_updated_at) {
      const timeSinceLastUpdate = Date.now() - user.name_updated_at.getTime();
      if (timeSinceLastUpdate < limitDurationMs) {
        const nextAllowedChange = new Date(user.name_updated_at.getTime() + limitDurationMs);
        const remainingMs = nextAllowedChange - Date.now();
        const remainingHours = Math.floor(remainingMs / (60 * 60 * 1000));
        const remainingMinutes = Math.ceil((remainingMs % (60 * 60 * 1000)) / (60 * 1000));
        const hourStr = remainingHours > 0 ? `${remainingHours} hour${remainingHours > 1 ? 's' : ''}` : '';
        const minStr = remainingMinutes > 0 ? `${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''}` : '';
        const waitStr = [hourStr, minStr].filter(Boolean).join(' and ');
        return res.status(400).json({
          success: false,
          error: `You can only change your display name once every 24 hours. Please wait ${waitStr || 'a moment'}.`
        });
      }
    }

    user.name = trimmedName;
    user.name_updated_at = Date.now();
    await user.save();
    return res.status(200).json({ success: true, data: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Delete user account and all associated data
// @route   DELETE /api/auth/delete
// @access  Private
exports.deleteAccount = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId).select('+password');
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    if (user.hasPassword !== false) {
      const currentPassword = String(req.body?.currentPassword || '');
      if (!currentPassword) {
        return res.status(400).json({ success: false, error: 'Please enter your current password to delete your account.' });
      }
      if (currentPassword.length > MAX_PASSWORD_LENGTH) {
        return res.status(401).json({ success: false, error: 'Incorrect current password.' });
      }
      const isMatch = await user.matchPassword(currentPassword);
      if (!isMatch) {
        return res.status(401).json({ success: false, error: 'Incorrect current password.' });
      }
    } else {
      const confirmText = String(req.body?.confirmText || '').trim();
      if (confirmText !== 'DELETE') {
        return res.status(400).json({ success: false, error: 'Please type DELETE to confirm account deletion.' });
      }
    }

    const UserSettings = require('../models/UserSettings');
    const SolveHistory = require('../models/SolveHistory');
    const CommunityPost = require('../models/CommunityPost');
    const Comment = require('../models/Comment');
    const Notification = require('../models/Notification');
    const CubeScan = require('../models/CubeScan');
    const LearningProgress = require('../models/LearningProgress');

    const userPosts = await CommunityPost.find({ author: userId }).select('_id').lean();
    const postIds = userPosts.map((p) => p._id);

    try {
      const solvesCount = await SolveHistory.countDocuments({ user: userId, isDeleted: { $ne: true } });
      await DeletedAccount.create({
        originalUserId: String(user._id),
        name: user.name || user.username || 'User',
        username: user.username || '',
        email: user.email || '',
        avatar: user.avatar || '',
        googleLinked: Boolean(user.googleId),
        hasPassword: user.hasPassword !== false,
        wcaId: user.wcaId || null,
        wcaVerified: Boolean(user.wcaVerified),
        elo: user.elo ?? 1200,
        wins: user.multiplayerWins || 0,
        losses: user.multiplayerLosses || 0,
        solvesCount,
        joinedAt: user.created_at || user.createdAt || null,
        lastLoginAt: user.lastLoginAt || null,
        deletedAt: new Date(),
        deletedBy: 'self',
        deletedByEmail: user.email || null
      });
    } catch (archiveErr) {
      console.error('Failed to archive deleted account snapshot:', archiveErr?.message || archiveErr);
    }

    await Promise.all([
      UserSettings.findOneAndDelete({ user: userId }),
      SolveHistory.deleteMany({ user: userId }),
      Comment.deleteMany({
        $or: [{ author: userId }, ...(postIds.length > 0 ? [{ post: { $in: postIds } }] : [])]
      }),
      CommunityPost.deleteMany({ author: userId }),
      Notification.deleteMany({ $or: [{ recipient: userId }, { user: userId }, { sender: userId }] }),
      CubeScan.deleteMany({ user: userId }),
      LearningProgress.deleteMany({ user: userId }),
      Achievement.deleteMany({ user: userId }),
      User.updateMany({ friends: userId }, { $pull: { friends: userId } }),
      CommunityPost.updateMany({ likedBy: userId }, { $pull: { likedBy: userId } }),
      Comment.updateMany({ likedBy: userId }, { $pull: { likedBy: userId } })
    ]);

    await User.findByIdAndDelete(userId);
    disconnectUserSockets(userId, 'ACCOUNT_DELETED');

    return res.status(200).json({ success: true, message: 'Account and all associated records deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Change or set initial user password (supports OAuth-only accounts)
// @route   PUT /api/auth/change-password
// @access  Private
exports.changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body || {};
    if (typeof newPassword !== 'string' || !newPassword) {
      return res.status(400).json({ success: false, error: 'Please provide a new password.' });
    }
    if (newPassword.length > MAX_PASSWORD_LENGTH) {
      return res.status(400).json({ success: false, error: `Password cannot exceed ${MAX_PASSWORD_LENGTH} characters.` });
    }

    const user = await User.findById(req.user.id).select('+password');
    if (!user) return res.status(404).json({ success: false, error: 'User not found.' });

    const settingInitial = user.hasPassword === false;
    if (!settingInitial) {
      if (!oldPassword) {
        return res.status(400).json({ success: false, error: 'Please provide your current password.' });
      }
      if (String(oldPassword).length > MAX_PASSWORD_LENGTH) {
        return res.status(400).json({ success: false, error: 'Incorrect current password.' });
      }
      const isMatch = await user.matchPassword(oldPassword);
      if (!isMatch) {
        return res.status(400).json({ success: false, error: 'Incorrect current password.' });
      }
    }

    const pwCheck = validatePassword(newPassword, {
      email: user.email,
      username: user.username,
      name: user.name
    });
    if (!pwCheck.valid) {
      return res.status(400).json({
        success: false,
        error: pwCheck.message,
        errors: pwCheck.errors
      });
    }

    user.password = newPassword;
    user.hasPassword = true;
    await user.save();

    try {
      await createNotification({
        recipient: user._id,
        type: 'security',
        title: settingInitial ? 'Password Set' : 'Password Updated',
        content: settingInitial
          ? 'A password was added to your account for email login.'
          : 'Your account password was changed successfully.',
        route: '/settings',
        unread: true
      });
    } catch (notifErr) {
      console.error('Non-blocking security notification error:', notifErr.message);
    }

    return res.status(200).json({
      success: true,
      message: settingInitial ? 'Password set successfully.' : 'Password updated successfully.',
      data: serializeUser(user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
exports.updateProfile = async (req, res) => {
  try {
    const { name, username, about, avatar, equippedBadges } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    if (name && name.trim() !== '') {
      const trimmedName = name.trim();
      if (trimmedName.length > 50) {
        return res.status(400).json({ success: false, error: 'Display name cannot exceed 50 characters' });
      }
      if (trimmedName !== user.name) {
        const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
        const nameChangesInPeriod = (user.name_update_history || []).filter((date) => date >= fourteenDaysAgo);
        if (nameChangesInPeriod.length >= 2) {
          const oldestChange = nameChangesInPeriod.sort((a, b) => a - b)[0];
          const nextAllowed = new Date(oldestChange.getTime() + 14 * 24 * 60 * 60 * 1000);
          const remainingMs = nextAllowed - Date.now();
          const days = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
          const hours = Math.floor((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
          const minutes = Math.ceil((remainingMs % (60 * 60 * 1000)) / (60 * 1000));
          let waitStr = '';
          if (days > 0) waitStr += `${days} day${days > 1 ? 's' : ''}`;
          if (hours > 0) waitStr += `${waitStr ? ', ' : ''}${hours} hour${hours > 1 ? 's' : ''}`;
          if (minutes > 0) waitStr += `${waitStr ? ' and ' : ''}${minutes} minute${minutes > 1 ? 's' : ''}`;
          return res.status(400).json({
            success: false,
            error: `You can only change your display name twice within a 14-day period. Please wait ${waitStr || 'a moment'}.`
          });
        }
        user.name = trimmedName;
        user.name_update_history.push(new Date());
        user.name_updated_at = Date.now();
      }
    }

    if (username && username.trim() !== '') {
      const trimmedUsername = username.trim().toLowerCase();
      if (!USERNAME_REGEX.test(trimmedUsername)) {
        return res.status(400).json({
          success: false,
          error: 'Username must be 3–20 characters using lowercase letters, numbers, or underscores.'
        });
      }
      if (trimmedUsername !== user.username) {
        const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
        const usernameChangesInPeriod = (user.username_update_history || []).filter((date) => date >= fourteenDaysAgo);
        if (usernameChangesInPeriod.length >= 2) {
          const oldestChange = usernameChangesInPeriod.sort((a, b) => a - b)[0];
          const nextAllowed = new Date(oldestChange.getTime() + 14 * 24 * 60 * 60 * 1000);
          const remainingMs = nextAllowed - Date.now();
          const days = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
          const hours = Math.floor((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
          const minutes = Math.ceil((remainingMs % (60 * 60 * 1000)) / (60 * 1000));
          let waitStr = '';
          if (days > 0) waitStr += `${days} day${days > 1 ? 's' : ''}`;
          if (hours > 0) waitStr += `${waitStr ? ', ' : ''}${hours} hour${hours > 1 ? 's' : ''}`;
          if (minutes > 0) waitStr += `${waitStr ? ' and ' : ''}${minutes} minute${minutes > 1 ? 's' : ''}`;
          return res.status(400).json({
            success: false,
            error: `You can only change your username twice within a 14-day period. Please wait ${waitStr || 'a moment'}.`
          });
        }
        const existingUser = await User.findOne({ username: trimmedUsername, _id: { $ne: req.user.id } });
        if (existingUser) {
          return res.status(400).json({ success: false, error: 'Username is already taken' });
        }
        user.username = trimmedUsername;
        user.username_update_history.push(new Date());
      }
    }

    if (about !== undefined) {
      const trimmedAbout = about.trim();
      if (trimmedAbout.length > 30) {
        return res.status(400).json({ success: false, error: 'About bio cannot exceed 30 characters' });
      }
      user.about = trimmedAbout || 'Speedcuber';
    }

    if (avatar !== undefined) {
      const isAdmin = Boolean(user.emailVerified && isAdminEmail(user.email));
      if (!isValidAvatarValue(avatar, isAdmin)) {
        return res.status(400).json({ success: false, error: 'Please choose a valid Cubora avatar.' });
      }
      user.avatar = String(avatar).trim();
    }
    if (equippedBadges !== undefined && Array.isArray(equippedBadges) && equippedBadges.length === 3) {
      const nonNullIds = equippedBadges.filter((b) => b !== null && b !== '');
      if (nonNullIds.some((b) => typeof b !== 'string' || b.length > 80)) {
        return res.status(400).json({ success: false, error: 'Invalid badge selection.' });
      }
      if (nonNullIds.length > 0) {
        const unlocked = await Achievement.find({
          user: user._id,
          badgeId: { $in: nonNullIds }
        })
          .select('badgeId')
          .lean();
        const unlockedSet = new Set(unlocked.map((a) => a.badgeId));
        if (nonNullIds.some((id) => !unlockedSet.has(id))) {
          return res.status(400).json({ success: false, error: 'You can only equip badges you have unlocked.' });
        }
      }
      user.equippedBadges = equippedBadges.map((b) => (typeof b === 'string' && b.trim() ? b.trim() : null));
    }

    await user.save();
    return res.status(200).json({ success: true, data: serializeUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Request password reset 6-digit OTP (anti-enumeration generic 200)
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res) => {
  const genericMsg = 'If an account exists for that email, a 6-digit reset code has been sent.';
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email }).select('+resetOtpLastSentAt');
    if (!user) {
      return res.status(200).json({ success: true, message: genericMsg, devMode: false });
    }

    if (user.resetOtpLastSentAt && Date.now() - user.resetOtpLastSentAt.getTime() < OTP_COOLDOWN_MS) {
      return res.status(200).json({ success: true, message: genericMsg, devMode: false });
    }

    const otp = generateNumericOtp();
    user.resetOtpHash = hashOtp(otp);
    user.resetOtpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
    user.resetOtpAttempts = 0;
    user.resetOtpLastSentAt = new Date();
    await user.save();

    const delivery = await sendPasswordResetOtpEmail({ to: user.email, otp, name: user.name });
    return res.status(200).json({
      success: true,
      message: genericMsg,
      devMode: process.env.NODE_ENV !== 'production' && delivery.mode === 'console'
    });
  } catch (error) {
    console.error('forgotPassword error:', error?.message || error);
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Verify reset OTP and set new password
// @route   POST /api/auth/reset-password
// @access  Public
exports.resetPassword = async (req, res) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const otp = String(req.body?.otp || '').replace(/\D/g, '');
    const newPassword = String(req.body?.newPassword || '');

    if (!email || !EMAIL_REGEX.test(email) || otp.length !== 6) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email and 6-digit code.' });
    }
    const basicPwCheck = validatePassword(newPassword, { email });
    if (!basicPwCheck.valid) {
      return res.status(400).json({
        success: false,
        error: basicPwCheck.message,
        errors: basicPwCheck.errors
      });
    }

    const user = await User.findOne({ email }).select(
      '+resetOtpHash +resetOtpExpiresAt +resetOtpAttempts +resetOtpLastSentAt'
    );
    if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt || user.resetOtpExpiresAt.getTime() < Date.now()) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or expired reset code. Request a new code.'
      });
    }

    if ((user.resetOtpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        error: 'Too many incorrect attempts. Please request a new reset code.'
      });
    }

    const submittedHash = hashOtp(otp);
    if (!safeCompareHex(submittedHash, user.resetOtpHash)) {
      const updated = await User.findOneAndUpdate(
        { _id: user._id },
        { $inc: { resetOtpAttempts: 1 } },
        { returnDocument: 'after' }
      ).select('+resetOtpAttempts');
      const attempts = updated?.resetOtpAttempts || OTP_MAX_ATTEMPTS;
      if (attempts >= OTP_MAX_ATTEMPTS) {
        await User.updateOne(
          { _id: user._id },
          { $unset: { resetOtpHash: 1, resetOtpExpiresAt: 1 } }
        );
      }
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - attempts);
      return res.status(400).json({
        success: false,
        error: remaining > 0
          ? `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new reset code.'
      });
    }

    const fullPwCheck = validatePassword(newPassword, {
      email: user.email,
      username: user.username,
      name: user.name
    });
    if (!fullPwCheck.valid) {
      return res.status(400).json({
        success: false,
        error: fullPwCheck.message,
        errors: fullPwCheck.errors
      });
    }

    user.password = newPassword;
    user.hasPassword = true;
    user.emailVerified = true;
    user.resetOtpHash = undefined;
    user.resetOtpExpiresAt = undefined;
    user.resetOtpAttempts = 0;
    user.resetOtpLastSentAt = undefined;
    await user.save();

    try {
      await createNotification({
        recipient: user._id,
        type: 'security',
        title: 'Password Reset',
        content: 'Your account password was reset using a verified email code.',
        route: '/settings',
        unread: true
      });
    } catch (notifErr) {
      console.error('Non-blocking security notification error:', notifErr.message);
    }

    return res.status(200).json({
      success: true,
      message: 'Your password has been reset. You can now sign in.'
    });
  } catch (error) {
    console.error('resetPassword error:', error?.message || error);
    return res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

exports.serializeUser = serializeUser;
