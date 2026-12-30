const { AllProfanity, ProfanitySeverity } = require('allprofanity');

const HOLD_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const HOLD_COOLDOWN_THRESHOLD = 3;
const MAX_TRACKED_USERS = 2000;
const MAX_MATCHED_TERMS = 20;
const MAX_TERM_LENGTH = 64;

const ALLOWLIST_TERMS = [
  'screw',
  'screws',
  'lube',
  'lubricant',
  'lubricants',
  'pop',
  'pops',
  'ball core',
  'ballcore',
  'shaft',
  'class',
  'button',
  'buttons',
  'hello',
  'assume',
  'assumed',
  'assumes',
  'assuming',
  'assess',
  'assessed',
  'assessment',
  'classic',
  'assistant',
  'pass',
  'passes',
  'bass'
];

const ALLOWLIST_SET = new Set(ALLOWLIST_TERMS.map((t) => t.toLowerCase()));

const SEVERITY_MAP = {
  [ProfanitySeverity.NONE]: 'none',
  [ProfanitySeverity.MILD]: 'mild',
  [ProfanitySeverity.MODERATE]: 'moderate',
  [ProfanitySeverity.SEVERE]: 'severe',
  [ProfanitySeverity.EXTREME]: 'extreme'
};

const INVISIBLE_CHARS_RE = /[\u200B-\u200D\uFEFF\u00AD\u2060\u180E]/g;
const MASK_CHAR_RE = /[*#@$%]/;

// Concise escalation list: a single match holds the submission for moderator review.
// Milder terms (e.g. damn, hell, crap, ass, piss, shit) remain action: 'flag'.
const SEVERE_ESCALATION_TERMS = [
  // English explicit profanity & slurs
  'fuck', 'fucking', 'fucker', 'fucked', 'fucks', 'motherfucker', 'motherfucking',
  'bitch', 'bitches', 'cunt', 'whore', 'slut', 'nigger', 'nigga', 'faggot', 'retard',
  'rape', 'rapist',
  // Hindi / Hinglish
  'bhenchod', 'behenchod', 'behanchod', 'bhanchod', 'bhnchd', 'bhenchood', 'behenchood',
  'madarchod', 'maderchod', 'madarchood', 'maachod', 'chod', 'chodu',
  'chutiya', 'chutiye', 'chootiya', 'chut', 'choot',
  'bhosda', 'bhosdi', 'bhosdike', 'bhosarike', 'randi', 'gandu', 'gaandu',
  'lund', 'lauda', 'lawda', 'loda',
  'भड़वा', 'भोसड़ी', 'बहन चोद', 'भेन चोद', 'चूतिया', 'लंड', 'लौड़ा', 'रंडी', 'मादरचोद',
  // Tamil
  'otha', 'oththa', 'thevidiya', 'thevdiya', 'thevadiya', 'koothi',
  'punda', 'pundai', 'pundamavaney', 'pundek', 'thayoli', 'sunni', 'oombu',
  'ஓத்தா', 'தேவடியா', 'கூதி', 'புண்ட', 'புண்டை', 'சுன்னி', 'தாயோளி', 'ஊம்பு',
  // Telugu
  'pooku', 'puku', 'puuku', 'dengu', 'dengey', 'dengay',
  'lanja', 'lanjodka', 'lanjkodka', 'lanjakodaka',
  'modda', 'gudda', 'sulli', 'lavada', 'lavda',
  'పూకు', 'దెంగు', 'లంజ', 'మొడ్డ', 'గుద్ద', 'సుల్లి', 'లవడా', 'ఎర్రిపూకు',
  // Bengali
  'haramjada', 'magi', 'beshya', 'khanki', 'khankimagi', 'khankirpola',
  'choda', 'chudi', 'chuda', 'bokachoda', 'kuttachoda', 'bhodai', 'bhoda',
  'হারামজাদা', 'মাগি', 'বেশ্যা', 'খানকি', 'চোদা', 'চুদি', 'চুদা', 'মাদারচোদ',
  'বোকাচোদা', 'গাণ্ডু', 'ভোদাই', 'ভোদা'
];

function normalizeTerm(str) {
  return String(str || '')
    .normalize('NFC')
    .replace(INVISIBLE_CHARS_RE, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function foldLeetspeak(str) {
  return str
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i');
}

const SEVERE_ESCALATION_LIST = SEVERE_ESCALATION_TERMS.map(normalizeTerm).filter(Boolean);
const SEVERE_ESCALATION_SET = new Set(SEVERE_ESCALATION_LIST);

function parseCustomBlockedWords() {
  const raw = process.env.CUSTOM_BLOCKED_WORDS || '';
  if (!raw || typeof raw !== 'string') return [];
  const seen = new Set();
  const parsed = [];
  for (const part of raw.split(',')) {
    const w = normalizeTerm(part);
    if (!w || ALLOWLIST_SET.has(w) || seen.has(w)) continue;
    seen.add(w);
    parsed.push(w);
  }
  return parsed;
}

const filter = new AllProfanity();
if (typeof filter.loadIndianLanguages === 'function') {
  filter.loadIndianLanguages();
}
if (typeof filter.addToWhitelist === 'function') {
  filter.addToWhitelist(ALLOWLIST_TERMS);
}
const customBlockedWords = parseCustomBlockedWords();
const CUSTOM_BLOCKED_SET = new Set(customBlockedWords);
if (customBlockedWords.length > 0 && typeof filter.add === 'function') {
  filter.add(customBlockedWords);
}

// Unicode-safe boundary matchers for CUSTOM_BLOCKED_WORDS (handles Malayalam/Indic scripts & extra spaces)
const customBlockedMatchers = customBlockedWords.map((term) => {
  const pattern = escapeRegex(term).replace(/\s+/g, '\\s+');
  return {
    term,
    regex: new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])${pattern}(?![\\p{L}\\p{N}\\p{M}])`, 'iu')
  };
});

function matchesTermInTarget(rawTerm, targetSet, targetList) {
  if (!targetSet || targetSet.size === 0) return false;
  const norm = normalizeTerm(rawTerm);
  if (!norm) return false;

  if (targetSet.has(norm)) return true;

  const leet = foldLeetspeak(norm);
  if (targetSet.has(leet)) return true;

  // Handle spaced-out letters (e.g. "f u c k" -> "fuck")
  const compact = norm.replace(/\s+/g, '');
  if (targetSet.has(compact) || targetSet.has(foldLeetspeak(compact))) return true;

  // Handle masked characters (e.g. "f#ck", "b#ench0d") via exact-length wildcard match
  if (MASK_CHAR_RE.test(norm)) {
    const nonMaskCount = norm.replace(/[*#@$%\s]/g, '').length;
    if (nonMaskCount >= 2) {
      const candidate = foldLeetspeak(
        norm.replace(/[*#@$%]/g, '\u0000')
      ).replace(/\u0000/g, '*');
      const wildcardPattern = escapeRegex(candidate)
        .replace(/\\\*/g, '.')
        .replace(/\s+/g, '\\s+');
      const wildcardRe = new RegExp(`^${wildcardPattern}$`, 'iu');
      for (const entry of targetList) {
        if (entry.length === candidate.length && wildcardRe.test(entry)) {
          return true;
        }
      }
      // Also test against the un-folded norm in case '@' / '$' was a wildcard rather than a/s
      const rawWildcardPattern = escapeRegex(norm.replace(/[*#@$%]/g, '*'))
        .replace(/\\\*/g, '.')
        .replace(/\s+/g, '\\s+');
      const rawWildcardRe = new RegExp(`^${rawWildcardPattern}$`, 'iu');
      for (const entry of targetList) {
        if (entry.length === norm.length && rawWildcardRe.test(entry)) {
          return true;
        }
      }
    }
  }

  return false;
}

function findCustomBlockedMatches(text) {
  if (customBlockedMatchers.length === 0) return [];
  const normalizedInput = String(text || '')
    .normalize('NFC')
    .replace(INVISIBLE_CHARS_RE, '')
    .toLowerCase();
  const hits = [];
  for (const matcher of customBlockedMatchers) {
    if (matcher.regex.test(normalizedInput)) {
      hits.push(matcher.term);
    }
  }
  return hits;
}

// Rolling in-memory tracker for repeat-offender hold events (capped size)
const holdHistoryByUser = new Map();

function pruneHoldMap(now) {
  for (const [uid, timestamps] of holdHistoryByUser.entries()) {
    const recent = timestamps.filter((ts) => now - ts < HOLD_WINDOW_MS);
    if (recent.length === 0) {
      holdHistoryByUser.delete(uid);
    } else if (recent.length !== timestamps.length) {
      holdHistoryByUser.set(uid, recent);
    }
  }
}

function getRecentHoldCount(userId) {
  if (!userId) return 0;
  const uid = String(userId);
  const now = Date.now();
  const list = holdHistoryByUser.get(uid);
  if (!list) return 0;
  const recent = list.filter((ts) => now - ts < HOLD_WINDOW_MS);
  if (recent.length === 0) {
    holdHistoryByUser.delete(uid);
    return 0;
  }
  holdHistoryByUser.set(uid, recent);
  return recent.length;
}

function isHoldCooldownActive(userId) {
  return getRecentHoldCount(userId) >= HOLD_COOLDOWN_THRESHOLD;
}

function recordHoldEvent(userId) {
  if (!userId) return 0;
  const uid = String(userId);
  const now = Date.now();

  if (holdHistoryByUser.size >= MAX_TRACKED_USERS && !holdHistoryByUser.has(uid)) {
    pruneHoldMap(now);
    while (holdHistoryByUser.size >= MAX_TRACKED_USERS) {
      const oldestKey = holdHistoryByUser.keys().next().value;
      if (oldestKey === undefined) break;
      holdHistoryByUser.delete(oldestKey);
    }
  }

  const existing = holdHistoryByUser.get(uid) || [];
  const recent = existing.filter((ts) => now - ts < HOLD_WINDOW_MS);
  recent.push(now);
  holdHistoryByUser.set(uid, recent);
  return recent.length;
}

function sanitizeMatchedTerms(rawWords) {
  if (!Array.isArray(rawWords)) return [];
  const seen = new Set();
  const result = [];
  for (const w of rawWords) {
    const normalized = String(w || '').trim().toLowerCase().slice(0, MAX_TERM_LENGTH);
    if (!normalized || ALLOWLIST_SET.has(normalized) || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
    if (result.length >= MAX_MATCHED_TERMS) break;
  }
  return result;
}

/**
 * Analyze user-submitted text for profanity across English + Indian languages.
 * Never leak `matchedTerms` in public API responses (store as select: false for /admin only).
 */
function analyzeText(text) {
  const input = typeof text === 'string' ? text.trim() : '';
  if (!input) {
    return { flagged: false, severity: 'none', action: 'allow', matchedTerms: [] };
  }

  const result = filter.detect(input);
  const detectedFromFilter = result && result.hasProfanity ? result.detectedWords : [];
  const directCustomHits = findCustomBlockedMatches(input);

  const matchedTerms = sanitizeMatchedTerms([...directCustomHits, ...detectedFromFilter]);
  if (matchedTerms.length === 0) {
    return { flagged: false, severity: 'none', action: 'allow', matchedTerms: [] };
  }

  const hasCustomMatch =
    directCustomHits.length > 0 ||
    matchedTerms.some((term) => matchesTermInTarget(term, CUSTOM_BLOCKED_SET, customBlockedWords));

  const hasSevereMatch =
    hasCustomMatch ||
    matchedTerms.some((term) =>
      matchesTermInTarget(term, SEVERE_ESCALATION_SET, SEVERE_ESCALATION_LIST)
    );

  const numericSeverity = Number(result?.severity) || ProfanitySeverity.MILD;
  let severity = SEVERITY_MAP[numericSeverity] || 'mild';

  if (hasCustomMatch && numericSeverity < ProfanitySeverity.SEVERE) {
    severity = 'severe';
  } else if (hasSevereMatch && numericSeverity < ProfanitySeverity.SEVERE) {
    severity = 'severe';
  }

  const action = hasSevereMatch || severity !== 'mild' ? 'hold' : 'flag';

  return {
    flagged: true,
    severity,
    action,
    matchedTerms
  };
}

module.exports = {
  analyzeText,
  isHoldCooldownActive,
  recordHoldEvent,
  getRecentHoldCount,
  HOLD_COOLDOWN_THRESHOLD,
  HOLD_WINDOW_MS
};
