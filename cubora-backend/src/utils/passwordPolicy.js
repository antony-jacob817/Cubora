const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const CONTROL_CHAR_RE = /[\x00-\x1F\x7F]/;
const LOWERCASE_RE = /[a-z]/;
const UPPERCASE_RE = /[A-Z]/;
const DIGIT_RE = /[0-9]/;
const SYMBOL_RE = /[^A-Za-z0-9\s]/;
const ALL_IDENTICAL_RE = /^(.)\1+$/;
const CONSECUTIVE_REPEAT_RE = /(.)\1{3,}/i;

const COMMON_WEAK_PATTERNS = [
  'password',
  'qwerty',
  '123456',
  '12345678',
  '111111',
  '000000',
  'admin123',
  'letmein',
  'welcome',
  'iloveyou',
  'cubora',
  'rubiks'
];

function hasSequentialRun(lowerPassword, runLength = 5) {
  if (lowerPassword.length < runLength) return false;
  let asc = 1;
  let desc = 1;

  for (let i = 1; i < lowerPassword.length; i += 1) {
    const prev = lowerPassword.charCodeAt(i - 1);
    const curr = lowerPassword.charCodeAt(i);

    const prevIsDigit = prev >= 48 && prev <= 57;
    const currIsDigit = curr >= 48 && curr <= 57;
    const prevIsAlpha = prev >= 97 && prev <= 122;
    const currIsAlpha = curr >= 97 && curr <= 122;
    const sameClass = (prevIsDigit && currIsDigit) || (prevIsAlpha && currIsAlpha);

    if (sameClass && curr - prev === 1) {
      asc += 1;
      desc = 1;
    } else if (sameClass && prev - curr === 1) {
      desc += 1;
      asc = 1;
    } else {
      asc = 1;
      desc = 1;
    }

    if (asc >= runLength || desc >= runLength) {
      return true;
    }
  }
  return false;
}

function containsPersonalInfo(lowerPassword, context = {}) {
  const email = typeof context.email === 'string' ? context.email.trim().toLowerCase() : '';
  const emailLocal = email.includes('@') ? email.split('@')[0] : email;
  const username = typeof context.username === 'string' ? context.username.trim().toLowerCase() : '';
  const name = typeof context.name === 'string' ? context.name.trim().toLowerCase() : '';

  const fullTerms = [emailLocal, username].filter((t) => t.length >= 4);
  for (const term of fullTerms) {
    if (lowerPassword.includes(term)) return true;
  }

  // Check split name/email/username tokens (>= 4 chars)
  const tokenCandidates = new Set();
  for (const source of [name, emailLocal, username]) {
    if (!source) continue;
    for (const part of source.split(/[^a-z0-9]+/)) {
      if (part.length >= 4) tokenCandidates.add(part);
    }
  }
  for (const part of tokenCandidates) {
    if (lowerPassword.includes(part)) return true;
  }

  // Catch personal name prefixes embedded inside concatenated email local-parts / usernames (e.g. "Antony123!" vs "antonyjacob817@gmail.com")
  const alphaChunks = lowerPassword.match(/[a-z]{4,}/g) || [];
  for (const chunk of alphaChunks) {
    for (const term of fullTerms) {
      if (term.includes(chunk)) return true;
    }
  }

  return false;
}

/**
 * Validate a newly created or updated password.
 * Never log raw password values in errors or console output.
 */
function validatePassword(password, context = {}) {
  const errors = [];

  if (typeof password !== 'string') {
    return {
      valid: false,
      errors: ['Password must be a valid string.'],
      message: 'Password must be a valid string.'
    };
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    errors.push(`Password cannot exceed ${MAX_PASSWORD_LENGTH} characters.`);
  }
  if (CONTROL_CHAR_RE.test(password)) {
    errors.push('Password cannot contain control characters.');
  }
  if (!LOWERCASE_RE.test(password)) {
    errors.push('Password must include at least one lowercase letter.');
  }
  if (!UPPERCASE_RE.test(password)) {
    errors.push('Password must include at least one uppercase letter.');
  }
  if (!DIGIT_RE.test(password)) {
    errors.push('Password must include at least one number.');
  }
  if (!SYMBOL_RE.test(password)) {
    errors.push('Password must include at least one special character.');
  }

  const lower = password.toLowerCase();
  const hasRepeat =
    password.length > 0 &&
    (ALL_IDENTICAL_RE.test(password) || CONSECUTIVE_REPEAT_RE.test(password));
  if (hasRepeat) {
    errors.push('Password cannot repeat the same character 4 or more times in a row.');
  }

  const hasCommonPattern = COMMON_WEAK_PATTERNS.some((p) => lower.includes(p));
  if (hasCommonPattern) {
    errors.push('Password contains a common or easily guessed pattern.');
  }

  if (hasSequentialRun(lower, 5)) {
    errors.push('Password cannot contain long sequential patterns (like 12345 or abcde).');
  }

  if (containsPersonalInfo(lower, context)) {
    errors.push('Password cannot contain your email name or username.');
  }

  return {
    valid: errors.length === 0,
    errors,
    message: errors.length === 0 ? '' : errors[0]
  };
}

module.exports = {
  validatePassword,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH
};
