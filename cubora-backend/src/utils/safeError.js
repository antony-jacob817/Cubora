function getPublicError(err, fallback = 'Internal server error') {
  if (process.env.NODE_ENV === 'production') {
    return fallback;
  }
  return (err && err.message) || fallback;
}

function getSafeOAuthErrorCode(err, defaultCode = 'oauth_failed') {
  const msg = String((err && err.message) || '').toLowerCase();
  if (msg.includes('cancel')) return 'cancelled';
  if (msg.includes('already linked')) return 'already_linked';
  if (msg.includes('email')) return 'email_error';
  if (msg.includes('state') || msg.includes('jwt') || msg.includes('expired')) return 'invalid_state';
  if (msg.includes('configured')) return 'not_configured';
  if (process.env.NODE_ENV === 'production') return defaultCode;
  return (err && err.message) || defaultCode;
}

module.exports = {
  getPublicError,
  getSafeOAuthErrorCode
};
