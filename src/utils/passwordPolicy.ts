export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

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

export type PasswordStrength = 'weak' | 'fair' | 'good' | 'strong';

export interface PasswordContext {
  email?: string;
  username?: string;
  name?: string;
}

export interface PasswordRuleChecks {
  length: boolean;
  caseMix: boolean;
  number: boolean;
  symbol: boolean;
  noWeakPattern: boolean;
}

export interface PasswordEvaluation {
  valid: boolean;
  errors: string[];
  message: string;
  checks: PasswordRuleChecks;
  strength: PasswordStrength;
  score: number; // 0..4 segments
}

function hasSequentialRun(lowerPassword: string, runLength = 5): boolean {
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

function containsPersonalInfo(lowerPassword: string, context: PasswordContext = {}): boolean {
  const email = typeof context.email === 'string' ? context.email.trim().toLowerCase() : '';
  const emailLocal = email.includes('@') ? email.split('@')[0] : email;
  const username = typeof context.username === 'string' ? context.username.trim().toLowerCase() : '';
  const name = typeof context.name === 'string' ? context.name.trim().toLowerCase() : '';

  const fullTerms = [emailLocal, username].filter((t) => t.length >= 4);
  for (const term of fullTerms) {
    if (lowerPassword.includes(term)) return true;
  }

  const tokenCandidates = new Set<string>();
  for (const source of [name, emailLocal, username]) {
    if (!source) continue;
    for (const part of source.split(/[^a-z0-9]+/)) {
      if (part.length >= 4) tokenCandidates.add(part);
    }
  }
  for (const part of tokenCandidates) {
    if (lowerPassword.includes(part)) return true;
  }

  const alphaChunks = lowerPassword.match(/[a-z]{4,}/g) || [];
  for (const chunk of alphaChunks) {
    for (const term of fullTerms) {
      if (term.includes(chunk)) return true;
    }
  }

  return false;
}

export function evaluatePassword(
  password: string,
  context: PasswordContext = {}
): PasswordEvaluation {
  const errors: string[] = [];
  const lower = password.toLowerCase();

  const hasLength =
    password.length >= MIN_PASSWORD_LENGTH &&
    password.length <= MAX_PASSWORD_LENGTH &&
    !CONTROL_CHAR_RE.test(password);
  const hasLower = LOWERCASE_RE.test(password);
  const hasUpper = UPPERCASE_RE.test(password);
  const hasCaseMix = hasLower && hasUpper;
  const hasNumber = DIGIT_RE.test(password);
  const hasSymbol = SYMBOL_RE.test(password);

  const hasRepeat =
    password.length > 0 &&
    (ALL_IDENTICAL_RE.test(password) || CONSECUTIVE_REPEAT_RE.test(password));
  const hasCommon = COMMON_WEAK_PATTERNS.some((p) => lower.includes(p));
  const hasSeq = hasSequentialRun(lower, 5);
  const hasPersonal = password.length > 0 && containsPersonalInfo(lower, context);
  const noWeakPattern =
    password.length > 0 && !hasRepeat && !hasCommon && !hasSeq && !hasPersonal;

  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    errors.push(`Password cannot exceed ${MAX_PASSWORD_LENGTH} characters.`);
  }
  if (CONTROL_CHAR_RE.test(password)) {
    errors.push('Password cannot contain control characters.');
  }
  if (!hasLower) errors.push('Password must include at least one lowercase letter.');
  if (!hasUpper) errors.push('Password must include at least one uppercase letter.');
  if (!hasNumber) errors.push('Password must include at least one number.');
  if (!hasSymbol) errors.push('Password must include at least one special character.');
  if (hasRepeat) {
    errors.push('Password cannot repeat the same character 4 or more times in a row.');
  }
  if (hasCommon) {
    errors.push('Password contains a common or easily guessed pattern.');
  }
  if (hasSeq) {
    errors.push('Password cannot contain long sequential patterns (like 12345 or abcde).');
  }
  if (hasPersonal) {
    errors.push('Password cannot contain your email name or username.');
  }

  const passedCount = [hasLength, hasCaseMix, hasNumber, hasSymbol, noWeakPattern].filter(Boolean).length;
  let strength: PasswordStrength = 'weak';
  let score = 0;

  if (password.length === 0) {
    strength = 'weak';
    score = 0;
  } else if (errors.length === 0 && (password.length >= 10 || noWeakPattern)) {
    strength = password.length >= 10 ? 'strong' : 'good';
    score = password.length >= 10 ? 4 : 3;
  } else if (passedCount >= 4 && !hasCommon && !hasRepeat) {
    strength = 'good';
    score = 3;
  } else if (passedCount >= 3 && password.length >= MIN_PASSWORD_LENGTH) {
    strength = 'fair';
    score = 2;
  } else {
    strength = 'weak';
    score = 1;
  }

  return {
    valid: errors.length === 0,
    errors,
    message: errors.length === 0 ? '' : errors[0],
    checks: {
      length: hasLength,
      caseMix: hasCaseMix,
      number: hasNumber,
      symbol: hasSymbol,
      noWeakPattern
    },
    strength,
    score
  };
}
