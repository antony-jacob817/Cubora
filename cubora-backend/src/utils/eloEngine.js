const FACES = ['U', 'D', 'R', 'L', 'F', 'B'];
const MODIFIERS = ['', "'", '2'];
const AXIS_BY_FACE = {
  U: 0,
  D: 0,
  R: 1,
  L: 1,
  F: 2,
  B: 2
};

function getRankTier(elo = 1200) {
  if (elo < 1100) return 'Bronze';
  if (elo < 1300) return 'Silver';
  if (elo < 1500) return 'Gold';
  if (elo < 1700) return 'Platinum';
  if (elo < 1900) return 'Diamond';
  return 'Grandmaster';
}

function calculateEloDelta({ playerElo, opponentElo, score, totalMatches = 0, cap = null }) {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const kFactor = totalMatches < 30 ? 32 : 24;
  let delta = Math.round(kFactor * (score - expected));

  if (score === 1 && delta < 1) delta = 1;
  if (score === 0 && delta > -1) delta = -1;

  if (cap !== null) {
    delta = Math.max(-cap, Math.min(cap, delta));
  }

  const nextElo = Math.max(100, playerElo + delta);
  return {
    eloBefore: playerElo,
    eloAfter: nextElo,
    eloDelta: nextElo - playerElo,
    expected
  };
}

function generateWcaScramble(length = 20) {
  const moves = [];
  let lastFace = null;
  let prevAxis = -1;
  let lastAxis = -1;

  while (moves.length < length) {
    const face = FACES[Math.floor(Math.random() * FACES.length)];
    const axis = AXIS_BY_FACE[face];

    // Disallow consecutive same-face turns (e.g. R R') and redundant opposite-face triplets (e.g. R L R)
    if (face === lastFace) continue;
    if (axis === lastAxis && axis === prevAxis) continue;

    const mod = MODIFIERS[Math.floor(Math.random() * MODIFIERS.length)];
    moves.push(`${face}${mod}`);
    prevAxis = lastAxis;
    lastAxis = axis;
    lastFace = face;
  }

  return moves.join(' ');
}

function generateRoomCode(existingSet) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let attempt = 0; attempt < 25; attempt++) {
    code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!existingSet || !existingSet.has(code)) return code;
  }
  return `${Date.now().toString(36).slice(-6).toUpperCase()}`;
}

function targetWinsForFormat(format) {
  if (format === 'bo1') return 1;
  if (format === 'bo5') return 3;
  return 2; // bo3 default
}

module.exports = {
  getRankTier,
  calculateEloDelta,
  generateWcaScramble,
  generateRoomCode,
  targetWinsForFormat
};
