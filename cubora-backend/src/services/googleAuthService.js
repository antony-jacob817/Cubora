const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const GOOGLE_FETCH_TIMEOUT_MS = 10_000;

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GOOGLE_FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function isGoogleConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REDIRECT_URI
  );
}

function getFrontendUrl() {
  return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function signGoogleState({ mode = 'login', userId = null } = {}) {
  return jwt.sign(
    {
      provider: 'google',
      mode: mode === 'link' ? 'link' : 'login',
      userId: userId ? String(userId) : null,
      nonce: crypto.randomBytes(16).toString('hex')
    },
    process.env.JWT_SECRET,
    { expiresIn: '10m', algorithm: 'HS256' }
  );
}

function verifyGoogleState(stateToken) {
  if (!stateToken) throw new Error('Missing OAuth state parameter.');
  const decoded = jwt.verify(stateToken, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  if (!decoded || decoded.provider !== 'google') {
    throw new Error('Invalid OAuth state provider.');
  }
  return decoded;
}

function buildGoogleAuthUrl({ mode = 'login', userId = null } = {}) {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID.trim(),
    redirect_uri: process.env.GOOGLE_REDIRECT_URI.trim(),
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state: signGoogleState({ mode, userId })
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

async function exchangeGoogleCodeForProfile(code) {
  const tokenRes = await fetchWithTimeout('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID.trim(),
      client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
      redirect_uri: process.env.GOOGLE_REDIRECT_URI.trim(),
      grant_type: 'authorization_code'
    })
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => '');
    throw new Error(`Google token exchange failed (${tokenRes.status}): ${errText.slice(0, 120)}`);
  }

  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    throw new Error('Google did not return an access token.');
  }

  const userInfoRes = await fetchWithTimeout('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  });

  if (!userInfoRes.ok) {
    throw new Error(`Failed to fetch Google user profile (${userInfoRes.status}).`);
  }

  const profile = await userInfoRes.json();
  if (!profile.email || !profile.email_verified) {
    throw new Error('Your Google account email must be verified to sign in.');
  }

  return {
    sub: String(profile.sub),
    email: String(profile.email).toLowerCase().trim(),
    name: String(profile.name || profile.email.split('@')[0]).trim(),
    picture: profile.picture || ''
  };
}

module.exports = {
  isGoogleConfigured,
  getFrontendUrl,
  buildGoogleAuthUrl,
  verifyGoogleState,
  exchangeGoogleCodeForProfile
};
