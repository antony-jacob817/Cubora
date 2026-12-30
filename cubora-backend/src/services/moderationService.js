const { AllProfanity, ProfanitySeverity } = require('allprofanity');

const HOLD_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const HOLD_COOLDOWN_THRESHOLD = 3;
const MAX_TRACKED_USERS = 2000;
const MAX_MATCHED_TERMS = 20;
const MAX_TERM_LENGTH = 64;

const ALLOWLIST_TERMS = [
  'sexy move',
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
  'stopwatch',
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

// Safe words that legitimately contain a strong stem substring (never trigger stem escalation)
const SAFE_STEM_WORDS = new Set([
  'scunthorpe',
  'mishit',
  'mishits',
  'mishitting',
  'shitake',
  'shitakes',
  'shiitake',
  'shiitakes',
  'matsushita',
  'takeshita',
  'snigger',
  'sniggers',
  'sniggered',
  'sniggering'
]);

// Ambiguous 2–3 character strings excluded from 1-char-collapsed canonical lookup
const AMBIGUOUS_SHORT_EXCLUDES = new Set(['as', 'ho', 'tit', 'cum', 'hel', 'pis']);

const SEVERITY_MAP = {
  [ProfanitySeverity.NONE]: 'none',
  [ProfanitySeverity.MILD]: 'mild',
  [ProfanitySeverity.MODERATE]: 'moderate',
  [ProfanitySeverity.SEVERE]: 'severe',
  [ProfanitySeverity.EXTREME]: 'extreme'
};

// Invisible spam characters stripped globally (ZWJ/ZWNJ are handled contextually below)
const GLOBAL_INVISIBLE_RE = /[\u200B\uFEFF\u00AD\u2060\u180E]/g;
// Strip ZWJ/ZWNJ only when adjacent to ASCII/Latin characters (preserves Malayalam chillu & Indic forms)
const LATIN_ADJACENT_JOINER_RE = /(?<=[A-Za-z0-9])[\u200C\u200D]+|[\u200C\u200D]+(?=[A-Za-z0-9])/g;
const MASK_CHAR_RE = /[*#@$%]/;

// Cyrillic / Greek visual lookalikes folded to ASCII (Indic scripts untouched)
const HOMOGLYPH_MAP = {
  // Cyrillic lowercase & uppercase
  'а': 'a', 'А': 'a', 'в': 'b', 'В': 'b', 'е': 'e', 'Е': 'e',
  'к': 'k', 'К': 'k', 'м': 'm', 'М': 'm', 'н': 'h', 'Н': 'h',
  'о': 'o', 'О': 'o', 'р': 'p', 'Р': 'p', 'с': 'c', 'С': 'c',
  'т': 't', 'Т': 't', 'у': 'y', 'У': 'y', 'х': 'x', 'Х': 'x',
  'і': 'i', 'І': 'i', 'ј': 'j', 'Ј': 'j', 'ѕ': 's', 'Ѕ': 's',
  'ԁ': 'd', 'ԛ': 'q', 'ԝ': 'w',
  // Greek lowercase & uppercase
  'α': 'a', 'Α': 'a', 'β': 'b', 'Β': 'b', 'ε': 'e', 'Ε': 'e',
  'η': 'n', 'Η': 'n', 'ι': 'i', 'Ι': 'i', 'κ': 'k', 'Κ': 'k',
  'μ': 'm', 'Μ': 'm', 'ν': 'v', 'Ν': 'v', 'ο': 'o', 'Ο': 'o',
  'ρ': 'p', 'Ρ': 'p', 'σ': 's', 'Σ': 's', 'τ': 't', 'Τ': 't',
  'υ': 'u', 'Υ': 'u', 'χ': 'x', 'Χ': 'x', 'ω': 'w', 'Ω': 'w',
  // Non-decomposing Latin characters
  'ß': 'ss', 'ø': 'o', 'Ø': 'o', 'ł': 'l', 'Ł': 'l', 'đ': 'd', 'Đ': 'd'
};
const HOMOGLYPH_RE = new RegExp(`[${Object.keys(HOMOGLYPH_MAP).join('')}]`, 'g');

// Concise escalation list: a single match holds the submission for moderator review.
// Milder terms (e.g. damn, hell, crap, ass, piss) remain action: 'flag'.
const SEVERE_ESCALATION_TERMS = [
  // English explicit profanity & slurs
  'fuck', 'fucking', 'fucker', 'fucked', 'fucks', 'motherfucker', 'motherfucking',
  'shit', 'shitty', 'bullshit',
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
  // Malayalam (unambiguous severe transliterations commonly used across South India)
  'poorimon', 'poorimone', 'kunna', 'oomb', 'oombi', 'pundachi',
  'polayadi', 'pulayadi', 'nayintemone', 'kazhuveri',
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

// Unambiguous severe stems matched at word-start boundaries (e.g. fuck*, shit*, oomb*)
const SEVERE_STEMS = [
  'fuck', 'fuk', 'shit', 'bitch', 'cunt', 'whore', 'slut',
  'bhenchod', 'madarchod', 'chutiya', 'thayoli', 'poorimon',
  'kunna', 'oomb', 'pundachi', 'polayadi', 'pulayadi',
  'nayintemone', 'kazhuveri'
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function foldHomoglyphs(str) {
  return str.replace(HOMOGLYPH_RE, (ch) => HOMOGLYPH_MAP[ch] || ch);
}

// Fold diacritics on Latin runs only so Indic scripts (Malayalam/Hindi/Tamil/Telugu/Bengali) stay intact
function foldLatinDiacritics(str) {
  return str.replace(/\p{Script=Latin}[\p{Script=Latin}\p{M}]*/gu, (run) =>
    run.normalize('NFD').replace(/\p{Diacritic}/gu, '').normalize('NFC')
  );
}

function stripSafeInvisibles(str) {
  return String(str || '')
    .normalize('NFC')
    .replace(GLOBAL_INVISIBLE_RE, '')
    .replace(LATIN_ADJACENT_JOINER_RE, '');
}

function foldLeetspeakToken(token) {
  // Preserve cube-notation moves (e.g. R2, U', M2) and solve times (e.g. 12.4s)
  if (/^[RLUDFBrludfbMESxyz][2']?$/.test(token)) return token;
  if (/^\d+(?:\.\d+)?s$/i.test(token)) return token;
  if (!/[a-zA-Z]/.test(token) || !/[0134578!@$]/.test(token)) return token;
  return token
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/!/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/@/g, 'a')
    .replace(/5/g, 's')
    .replace(/\$/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b');
}

function foldLeetspeak(str) {
  return str.replace(/[^\s.,?;:()[\]{}"']+/gu, (tok) => foldLeetspeakToken(tok));
}

function collapseToDouble(str) {
  return str.replace(/(.)\1{2,}/gu, '$1$1');
}

function collapseToSingle(str) {
  return str.replace(/(.)\1+/gu, '$1');
}

function normalizeTerm(str) {
  return foldLatinDiacritics(foldHomoglyphs(stripSafeInvisibles(str)))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function preNormalizeText(str) {
  const safe = stripSafeInvisibles(str);
  const folded = foldLatinDiacritics(foldHomoglyphs(safe));
  const leeted = foldLeetspeak(folded);
  return leeted.toLowerCase();
}

// Mask allowlisted multi-word phrases (e.g. "sexy move") before running profanity passes
const ALLOWLIST_PHRASE_MATCHERS = ALLOWLIST_TERMS
  .filter((t) => t.includes(' '))
  .map((phrase) => {
    const pat = escapeRegex(normalizeTerm(phrase)).replace(/\s+/g, '\\s+');
    return new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])${pat}(?![\\p{L}\\p{N}\\p{M}])`, 'giu');
  });

function maskAllowlistPhrases(text) {
  let out = text;
  for (const re of ALLOWLIST_PHRASE_MATCHERS) {
    out = out.replace(re, (m) => ' '.repeat(m.length));
  }
  return out;
}

const SEVERE_ESCALATION_LIST = Array.from(
  new Set(SEVERE_ESCALATION_TERMS.map(normalizeTerm).filter(Boolean))
);
const SEVERE_ESCALATION_SET = new Set(SEVERE_ESCALATION_LIST);

// 1-char-collapsed canonical lookup (only terms with collapsed length >= 4, excluding ambiguous shorts)
function buildCollapsedSet(terms) {
  const set = new Set();
  for (const term of terms) {
    const collapsed = collapseToSingle(term);
    if (collapsed.length >= 4 && !AMBIGUOUS_SHORT_EXCLUDES.has(collapsed)) {
      set.add(collapsed);
    }
  }
  return set;
}

const SEVERE_COLLAPSED_LIST = Array.from(buildCollapsedSet(SEVERE_ESCALATION_LIST));
const SEVERE_COLLAPSED_SET = new Set(SEVERE_COLLAPSED_LIST);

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
const CUSTOM_COLLAPSED_LIST = Array.from(buildCollapsedSet(customBlockedWords));
const CUSTOM_COLLAPSED_SET = new Set(CUSTOM_COLLAPSED_LIST);
if (customBlockedWords.length > 0 && typeof filter.add === 'function') {
  filter.add(customBlockedWords);
}

// Unicode-safe boundary matchers for CUSTOM_BLOCKED_WORDS (handles Malayalam/Indic scripts & extra spaces)
function buildCustomMatchers(words) {
  return words.map((term) => {
    const pattern = escapeRegex(term).replace(/\s+/g, '\\s+');
    return {
      term,
      regex: new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])${pattern}(?![\\p{L}\\p{N}\\p{M}])`, 'iu')
    };
  });
}

const customBlockedMatchers = buildCustomMatchers(customBlockedWords);
const customCollapsedMatchers = buildCustomMatchers(CUSTOM_COLLAPSED_LIST);

// Word-start prefix stem matchers (unambiguous severe stems only)
function buildStemMatchers(stems) {
  return stems.map((stem) => ({
    stem,
    regex: new RegExp(`(?<![\\p{L}\\p{N}\\p{M}])(${escapeRegex(stem)}[\\p{L}\\p{M}]*)(?![\\p{L}\\p{N}\\p{M}])`, 'giu')
  }));
}

const SEVERE_STEM_MATCHERS = buildStemMatchers(SEVERE_STEMS);
const SEVERE_STEM_COLLAPSED_MATCHERS = buildStemMatchers(
  Array.from(buildCollapsedSet(SEVERE_STEMS))
);

// Matches 4+ single Latin letters separated by spaces, dots, underscores, hyphens, or asterisks
// Skips runs touching digits or prime quotes (preserves cube notation like F U R U' R' F', M2 U M2)
const SPACED_SINGLE_LETTERS_RE =
  /(?<![A-Za-z0-9'’])(?:[A-Za-z][._\-*\s]+){3,}[A-Za-z](?![A-Za-z0-9'’])/g;

function extractSafeTokenMatches(text, stemMatchers) {
  const hits = [];
  for (const matcher of stemMatchers) {
    matcher.regex.lastIndex = 0;
    let m;
    while ((m = matcher.regex.exec(text)) !== null) {
      const token = (m[1] || '').toLowerCase();
      if (!token || ALLOWLIST_SET.has(token) || SAFE_STEM_WORDS.has(token)) continue;
      hits.push(token);
      if (hits.length >= MAX_MATCHED_TERMS) return hits;
    }
  }
  return hits;
}

function findCustomMatchesInVariant(variantText, matchers) {
  if (matchers.length === 0) return [];
  const hits = [];
  for (const matcher of matchers) {
    if (matcher.regex.test(variantText)) {
      hits.push(matcher.term);
    }
  }
  return hits;
}

function matchesTermInTarget(rawTerm, targetSet, targetList) {
  if (!targetSet || targetSet.size === 0) return false;
  const norm = normalizeTerm(rawTerm);
  if (!norm) return false;

  const candidates = [
    norm,
    foldLeetspeak(norm),
    collapseToDouble(norm),
    collapseToSingle(norm),
    collapseToSingle(foldLeetspeak(norm))
  ];

  for (const c of candidates) {
    if (!c) continue;
    if (targetSet.has(c)) return true;
    const compact = c.replace(/\s+/g, '');
    if (compact.length >= 4 && !AMBIGUOUS_SHORT_EXCLUDES.has(compact) && targetSet.has(compact)) {
      return true;
    }
  }

  // Wildcard matching for masked characters (e.g. "f#ck", "f#ckkk" -> "f#ck" -> "fuck", "b#ench0d")
  if (MASK_CHAR_RE.test(norm)) {
    const maskVariants = [
      norm,
      collapseToDouble(norm),
      collapseToSingle(norm)
    ];
    for (const mv of maskVariants) {
      const nonMaskCount = mv.replace(/[*#@$%\s]/g, '').length;
      if (nonMaskCount < 2) continue;

      const leetMasked = foldLeetspeakToken(mv.replace(/[*#@$%]/g, '\u0000')).replace(/\u0000/g, '*');
      const patterns = [
        { str: leetMasked, re: new RegExp(`^${escapeRegex(leetMasked).replace(/\\\*/g, '.').replace(/\s+/g, '\\s+')}$`, 'iu') },
        { str: mv.replace(/[*#@$%]/g, '*'), re: new RegExp(`^${escapeRegex(mv.replace(/[*#@$%]/g, '*')).replace(/\\\*/g, '.').replace(/\s+/g, '\\s+')}$`, 'iu') }
      ];
      for (const p of patterns) {
        for (const entry of targetList) {
          if (entry.length === p.str.length && p.re.test(entry)) {
            return true;
          }
        }
      }
    }
  }

  return false;
}

function findTokenMatchesInSets(variantText, exactSet, exactList, collapsedSet, collapsedList) {
  const hits = [];
  const tokens = variantText.match(/[\p{L}\p{N}\p{M}*#@$%]+/gu) || [];
  for (const rawTok of tokens) {
    const tok = rawTok.toLowerCase();
    if (!tok || ALLOWLIST_SET.has(tok) || SAFE_STEM_WORDS.has(tok)) continue;
    if (matchesTermInTarget(tok, exactSet, exactList)) {
      hits.push(tok);
      continue;
    }
    if (tok.length >= 4 && !AMBIGUOUS_SHORT_EXCLUDES.has(tok) && matchesTermInTarget(tok, collapsedSet, collapsedList)) {
      hits.push(tok);
    }
  }
  return hits;
}

function checkSpacedSingleLetters(text) {
  const customHits = [];
  const severeHits = [];
  SPACED_SINGLE_LETTERS_RE.lastIndex = 0;
  let m;
  while ((m = SPACED_SINGLE_LETTERS_RE.exec(text)) !== null) {
    const rawRun = m[0];
    const joined = rawRun.replace(/[._\-*\s]+/g, '').toLowerCase();
    if (joined.length < 4 || ALLOWLIST_SET.has(joined) || SAFE_STEM_WORDS.has(joined)) continue;

    const joinedVariants = [joined, collapseToDouble(joined), collapseToSingle(joined)];
    let matchedCustom = false;
    for (const v of joinedVariants) {
      if (
        CUSTOM_BLOCKED_SET.has(v) ||
        (v.length >= 4 && !AMBIGUOUS_SHORT_EXCLUDES.has(v) && CUSTOM_COLLAPSED_SET.has(v))
      ) {
        customHits.push(rawRun);
        matchedCustom = true;
        break;
      }
    }
    if (matchedCustom) continue;

    let matchedSevere = false;
    for (const v of joinedVariants) {
      if (
        SEVERE_ESCALATION_SET.has(v) ||
        (v.length >= 4 && !AMBIGUOUS_SHORT_EXCLUDES.has(v) && SEVERE_COLLAPSED_SET.has(v)) ||
        extractSafeTokenMatches(v, SEVERE_STEM_MATCHERS).length > 0 ||
        (v.length >= 4 && extractSafeTokenMatches(v, SEVERE_STEM_COLLAPSED_MATCHERS).length > 0)
      ) {
        severeHits.push(rawRun);
        matchedSevere = true;
        break;
      }
    }
    if (matchedSevere) continue;

    const det = filter.detect(joined);
    if (det && det.hasProfanity) {
      severeHits.push(rawRun);
    }
  }
  return { customHits, severeHits };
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

  // Safe pre-normalization (preserves Malayalam/Indic scripts & cubing notation)
  const cleaned = maskAllowlistPhrases(preNormalizeText(input));
  const originalMasked = maskAllowlistPhrases(input);
  const collapsed2 = collapseToDouble(cleaned);
  const collapsed1 = collapseToSingle(cleaned);

  // Pass 1: Original + pre-normalized text
  const det1 = filter.detect(originalMasked);
  const det1Cleaned = cleaned !== originalMasked.toLowerCase() ? filter.detect(cleaned) : null;
  const customPass1 = findCustomMatchesInVariant(cleaned, customBlockedMatchers);

  // Pass 2: Collapse 3+ repeated chars -> 2
  const det2 = collapsed2 !== cleaned ? filter.detect(collapsed2) : null;
  const customPass2 = collapsed2 !== cleaned
    ? findCustomMatchesInVariant(collapsed2, customBlockedMatchers)
    : [];
  const stemPass1 = extractSafeTokenMatches(cleaned, SEVERE_STEM_MATCHERS);
  const stemPass2 = collapsed2 !== cleaned
    ? extractSafeTokenMatches(collapsed2, SEVERE_STEM_MATCHERS)
    : [];

  // Pass 3: Collapse 2+ repeated chars -> 1 (canonical length >= 4 only, ambiguous shorts excluded)
  const customPass3 = collapsed1 !== cleaned
    ? findCustomMatchesInVariant(collapsed1, customCollapsedMatchers)
    : [];
  const stemPass3 = extractSafeTokenMatches(collapsed1, SEVERE_STEM_COLLAPSED_MATCHERS);
  const tokenCustomHits = [
    ...findTokenMatchesInSets(cleaned, CUSTOM_BLOCKED_SET, customBlockedWords, CUSTOM_COLLAPSED_SET, CUSTOM_COLLAPSED_LIST),
    ...(collapsed1 !== cleaned
      ? findTokenMatchesInSets(collapsed1, CUSTOM_BLOCKED_SET, customBlockedWords, CUSTOM_COLLAPSED_SET, CUSTOM_COLLAPSED_LIST)
      : [])
  ];
  const tokenSevereHits = [
    ...findTokenMatchesInSets(cleaned, SEVERE_ESCALATION_SET, SEVERE_ESCALATION_LIST, SEVERE_COLLAPSED_SET, SEVERE_COLLAPSED_LIST),
    ...(collapsed1 !== cleaned
      ? findTokenMatchesInSets(collapsed1, SEVERE_ESCALATION_SET, SEVERE_ESCALATION_LIST, SEVERE_COLLAPSED_SET, SEVERE_COLLAPSED_LIST)
      : [])
  ];

  // Pass 4: Spaced / punctuated single-letter rejoin (skips cube notation with ' or 2)
  const spacedResult = checkSpacedSingleLetters(cleaned);

  const detectedFromFilter = [
    ...(det1 && det1.hasProfanity ? det1.detectedWords : []),
    ...(det1Cleaned && det1Cleaned.hasProfanity ? det1Cleaned.detectedWords : []),
    ...(det2 && det2.hasProfanity ? det2.detectedWords : [])
  ];

  const allCustomHits = [
    ...customPass1,
    ...customPass2,
    ...customPass3,
    ...tokenCustomHits,
    ...spacedResult.customHits
  ];

  const allSevereHits = [
    ...stemPass1,
    ...stemPass2,
    ...stemPass3,
    ...tokenSevereHits,
    ...spacedResult.severeHits
  ];

  const matchedTerms = sanitizeMatchedTerms([
    ...allCustomHits,
    ...allSevereHits,
    ...detectedFromFilter
  ]);

  if (matchedTerms.length === 0) {
    return { flagged: false, severity: 'none', action: 'allow', matchedTerms: [] };
  }

  const hasCustomMatch =
    allCustomHits.length > 0 ||
    matchedTerms.some((term) => matchesTermInTarget(term, CUSTOM_BLOCKED_SET, customBlockedWords)) ||
    matchedTerms.some((term) => matchesTermInTarget(term, CUSTOM_COLLAPSED_SET, CUSTOM_COLLAPSED_LIST));

  const hasSevereMatch =
    hasCustomMatch ||
    allSevereHits.length > 0 ||
    matchedTerms.some((term) => matchesTermInTarget(term, SEVERE_ESCALATION_SET, SEVERE_ESCALATION_LIST)) ||
    matchedTerms.some((term) => matchesTermInTarget(term, SEVERE_COLLAPSED_SET, SEVERE_COLLAPSED_LIST));

  const numericSeverity = Math.max(
    Number(det1?.severity) || 0,
    Number(det1Cleaned?.severity) || 0,
    Number(det2?.severity) || 0,
    ProfanitySeverity.MILD
  );
  let severity = SEVERITY_MAP[numericSeverity] || 'mild';

  if ((hasCustomMatch || hasSevereMatch) && numericSeverity < ProfanitySeverity.SEVERE) {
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
