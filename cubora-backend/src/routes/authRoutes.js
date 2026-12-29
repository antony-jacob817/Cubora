const express = require('express');
const {
  register,
  signup,
  verifyEmail,
  resendOtp,
  forgotPassword,
  resetPassword,
  login,
  oauthExchange,
  getPendingLink,
  confirmPendingLink,
  completeOnboarding,
  googleStart,
  googleLinkUrl,
  googleUnlink,
  googleCallback,
  wcaStart,
  wcaLinkUrl,
  wcaCallback,
  wcaSync,
  wcaUnlink,
  getMe,
  updateAvatar,
  updateName,
  deleteAccount,
  changePassword,
  updateProfile
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authLimiter, otpResendLimiter, oauthLimiter, writeLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

// Email + OTP Auth & Password Reset
router.post('/register', authLimiter, register);
router.post('/signup', authLimiter, signup);
router.post('/verify-email', authLimiter, verifyEmail);
router.post('/resend-otp', otpResendLimiter, resendOtp);
router.post('/forgot-password', otpResendLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);
router.post('/login', authLimiter, login);

// Unified one-time OAuth code exchange & ask-before-linking
router.post('/oauth/exchange', oauthLimiter, oauthExchange);
router.get('/oauth/pending-link/:token', oauthLimiter, getPendingLink);
router.post('/oauth/confirm-link', oauthLimiter, confirmPendingLink);
router.post('/complete-onboarding', protect, writeLimiter, completeOnboarding);

// Google OAuth 2.0 (Login + Authenticated Link / Unlink)
router.get('/google/start', oauthLimiter, googleStart);
router.get('/google/callback', oauthLimiter, googleCallback);
router.post('/google/link-url', protect, oauthLimiter, googleLinkUrl);
router.delete('/google/unlink', protect, writeLimiter, googleUnlink);

// WCA OAuth 2.0 (Login + Authenticated Link / Sync / Unlink)
router.get('/wca/start', oauthLimiter, wcaStart);
router.get('/wca/callback', oauthLimiter, wcaCallback);
router.post('/wca/link-url', protect, oauthLimiter, wcaLinkUrl);
router.post('/wca/sync', protect, writeLimiter, wcaSync);
router.delete('/wca/unlink', protect, writeLimiter, wcaUnlink);

// Protected Account Management
router.get('/me', protect, getMe);
router.put('/avatar', protect, writeLimiter, updateAvatar);
router.put('/name', protect, writeLimiter, updateName);
router.put('/profile', protect, writeLimiter, updateProfile);
router.put('/change-password', protect, authLimiter, changePassword);
router.delete('/delete', protect, authLimiter, deleteAccount);

module.exports = router;
