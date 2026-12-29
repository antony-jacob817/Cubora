const crypto = require('crypto');
const jwt = require('jsonwebtoken');

function getWcaBaseUrl() {
  return (process.env.WCA_BASE_URL || 'https://www.worldcubeassociation.org').replace(/\/+$/, '');
}

function getFrontendUrl() {
  return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function isWcaConfigured() {
  return Boolean(
    process.env.WCA_CLIENT_ID &&
    process.env.WCA_CLIENT_SECRET &&
    process.env.WCA_REDIRECT_URI
  );
}

function signWcaState({ mode = 'login', userId = null }) {
  return jwt.sign(
    {
      provider: 'wca',
      mode: mode === 'link' ? 'link' : 'login',
      userId: userId ? String(userId) : null,
      nonce: crypto.randomBytes(16).toString('hex')
    },
    process.env.JWT_SECRET,
    { expiresIn: '10m', algorithm: 'HS256' }
  );
}

function verifyWcaState(stateToken) {
  if (!stateToken) throw new Error('Missing WCA OAuth state.');
  const decoded = jwt.verify(stateToken, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  if (!decoded || decoded.provider !== 'wca') {
    throw new Error('Invalid WCA OAuth state provider.');
  }
  return decoded;
}

function buildWcaAuthUrl({ mode = 'login', userId = null }) {
  const scope = mode === 'link' ? 'public' : 'public email';
  const params = new URLSearchParams({
    client_id: process.env.WCA_CLIENT_ID.trim(),
    redirect_uri: process.env.WCA_REDIRECT_URI.trim(),
    response_type: 'code',
    scope,
    state: signWcaState({ mode, userId })
  });
  return `${getWcaBaseUrl()}/oauth/authorize?${params.toString()}`;
}

async function exchangeWcaCodeForMe(code) {
  const baseUrl = getWcaBaseUrl();
  const tokenRes = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: process.env.WCA_CLIENT_ID.trim(),
      client_secret: process.env.WCA_CLIENT_SECRET.trim(),
      redirect_uri: process.env.WCA_REDIRECT_URI.trim()
    })
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => '');
    throw new Error(`WCA token exchange failed (${tokenRes.status}): ${errText.slice(0, 120)}`);
  }

  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    throw new Error('WCA did not return an access token.');
  }

  const meRes = await fetch(`${baseUrl}/api/v0/me`, {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  });

  if (!meRes.ok) {
    throw new Error(`Failed to fetch WCA profile (${meRes.status}).`);
  }

  const meJson = await meRes.json();
  const me = meJson?.me || meJson;
  if (!me || !me.id) {
    throw new Error('Invalid WCA profile response.');
  }

  return {
    wcaUserId: Number(me.id),
    wcaId: me.wca_id ? String(me.wca_id).toUpperCase().trim() : null,
    name: me.name || 'WCA Cuber',
    email: me.email ? String(me.email).toLowerCase().trim() : null,
    countryIso2: me.country_iso2 || null,
    avatarUrl: me.avatar?.url || me.avatar?.thumb_url || null
  };
}

function csToMs(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10) : null;
}

const WCA_EVENT_ORDER = [
  '333',
  '222',
  '444',
  '555',
  '333oh',
  'pyram',
  'skewb',
  'minx',
  'sq1',
  'clock',
  '666',
  '777',
  '333bf',
  '444bf',
  '555bf',
  '333fm'
];

const WCA_EVENT_LABELS = {
  '333': '3×3',
  '222': '2×2',
  '444': '4×4',
  '555': '5×5',
  '666': '6×6',
  '777': '7×7',
  '333oh': '3×3 OH',
  '333bf': '3×3 BLD',
  '444bf': '4×4 BLD',
  '555bf': '5×5 BLD',
  '333fm': 'FMC',
  pyram: 'Pyraminx',
  skewb: 'Skewb',
  minx: 'Megaminx',
  sq1: 'Square-1',
  clock: 'Clock'
};

function sortWcaEvents(events) {
  return [...events].sort((a, b) => {
    const idxA = WCA_EVENT_ORDER.indexOf(a.eventId);
    const idxB = WCA_EVENT_ORDER.indexOf(b.eventId);
    if (idxA === -1 && idxB === -1) return a.eventId.localeCompare(b.eventId);
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });
}

function buildEventEntryFromV0(eventId, record) {
  if (!eventId || eventId === '333mbf' || !record) return null;
  const label = WCA_EVENT_LABELS[eventId] || eventId.toUpperCase();
  const single = record.single || null;
  const avg = record.average || null;
  const isFmc = eventId === '333fm';

  const singleMs = !isFmc && single ? csToMs(single.best) : null;
  const avgMs = !isFmc && avg ? csToMs(avg.best) : null;
  const singleMoves = isFmc && single && Number(single.best) > 0 ? Number(single.best) : null;
  const avgMoves =
    isFmc && avg && Number(avg.best) > 0 ? Math.round(Number(avg.best)) / 100 : null;

  if (singleMs === null && avgMs === null && singleMoves === null && avgMoves === null) {
    return null;
  }

  return {
    eventId,
    label,
    singleMs,
    avgMs,
    singleMoves,
    avgMoves,
    worldRankSingle: single?.world_rank ? Number(single.world_rank) : null,
    worldRankAvg: avg?.world_rank ? Number(avg.world_rank) : null,
    nationalRankSingle: single?.country_rank ? Number(single.country_rank) : null,
    nationalRankAvg: avg?.country_rank ? Number(avg.country_rank) : null
  };
}

function buildEventsFromMirror(rankObj) {
  const map = new Map();
  const ensure = (eventId) => {
    if (!eventId || eventId === '333mbf') return null;
    if (!map.has(eventId)) {
      map.set(eventId, {
        eventId,
        label: WCA_EVENT_LABELS[eventId] || eventId.toUpperCase(),
        singleMs: null,
        avgMs: null,
        singleMoves: null,
        avgMoves: null,
        worldRankSingle: null,
        worldRankAvg: null,
        nationalRankSingle: null,
        nationalRankAvg: null
      });
    }
    return map.get(eventId);
  };

  for (const s of Array.isArray(rankObj?.singles) ? rankObj.singles : []) {
    const entry = ensure(s?.eventId);
    if (!entry) continue;
    if (entry.eventId === '333fm') {
      entry.singleMoves = Number(s.best) > 0 ? Number(s.best) : null;
    } else {
      entry.singleMs = csToMs(s.best);
    }
    entry.worldRankSingle = s?.rank?.world ? Number(s.rank.world) : null;
    entry.nationalRankSingle = s?.rank?.country ? Number(s.rank.country) : null;
  }

  for (const a of Array.isArray(rankObj?.averages) ? rankObj.averages : []) {
    const entry = ensure(a?.eventId);
    if (!entry) continue;
    if (entry.eventId === '333fm') {
      entry.avgMoves = Number(a.best) > 0 ? Math.round(Number(a.best)) / 100 : null;
    } else {
      entry.avgMs = csToMs(a.best);
    }
    entry.worldRankAvg = a?.rank?.world ? Number(a.rank.world) : null;
    entry.nationalRankAvg = a?.rank?.country ? Number(a.rank.country) : null;
  }

  return sortWcaEvents(
    Array.from(map.values()).filter(
      (e) =>
        e.singleMs !== null || e.avgMs !== null || e.singleMoves !== null || e.avgMoves !== null
    )
  );
}

async function fetchOfficialWcaStats(wcaId) {
  if (!wcaId) return null;
  const cleanId = String(wcaId).toUpperCase().trim();
  const baseUrl = getWcaBaseUrl();

  // Primary: official WCA API v0
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(`${baseUrl}/api/v0/persons/${encodeURIComponent(cleanId)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'Cubora-App/1.0' }
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const personalRecords = data?.personal_records || {};
      const single = personalRecords['333']?.single || null;
      const avg = personalRecords['333']?.average || null;
      const events = sortWcaEvents(
        Object.keys(personalRecords)
          .map((evId) => buildEventEntryFromV0(evId, personalRecords[evId]))
          .filter(Boolean)
      );
      return {
        threeByThreeSingleMs: single ? csToMs(single.best) : null,
        threeByThreeAvgMs: avg ? csToMs(avg.best) : null,
        worldRankSingle: single?.world_rank ? Number(single.world_rank) : null,
        worldRankAvg: avg?.world_rank ? Number(avg.world_rank) : null,
        nationalRankSingle: single?.country_rank ? Number(single.country_rank) : null,
        nationalRankAvg: avg?.country_rank ? Number(avg.country_rank) : null,
        competitionsCount: Number.isFinite(Number(data?.competition_count)) ? Number(data.competition_count) : null,
        events,
        updatedAt: new Date()
      };
    }
  } catch (err) {
    console.warn(`Official WCA person lookup failed for ${cleanId}:`, err.message);
  }

  // Fallback: robiningelbrecht WCA REST API mirror
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(
      `https://raw.githubusercontent.com/robiningelbrecht/wca-rest-api/master/api/persons/${encodeURIComponent(cleanId)}.json`,
      { signal: controller.signal, headers: { Accept: 'application/json' } }
    );
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const events = buildEventsFromMirror(data?.rank);
      const three = events.find((e) => e.eventId === '333') || null;
      return {
        threeByThreeSingleMs: three?.singleMs ?? null,
        threeByThreeAvgMs: three?.avgMs ?? null,
        worldRankSingle: three?.worldRankSingle ?? null,
        worldRankAvg: three?.worldRankAvg ?? null,
        nationalRankSingle: three?.nationalRankSingle ?? null,
        nationalRankAvg: three?.nationalRankAvg ?? null,
        competitionsCount: Number.isFinite(Number(data?.numberOfCompetitions)) ? Number(data.numberOfCompetitions) : null,
        events,
        updatedAt: new Date()
      };
    }
  } catch (err) {
    console.warn(`Fallback WCA person lookup failed for ${cleanId}:`, err.message);
  }

  return null;
}

module.exports = {
  getWcaBaseUrl,
  getFrontendUrl,
  isWcaConfigured,
  buildWcaAuthUrl,
  verifyWcaState,
  exchangeWcaCodeForMe,
  fetchOfficialWcaStats
};
