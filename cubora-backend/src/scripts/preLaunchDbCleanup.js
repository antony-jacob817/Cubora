/**
 * Safe Pre-Launch MongoDB Tidy Script
 *
 * Default mode (non-destructive):
 *   node src/scripts/preLaunchDbCleanup.js
 *   - Drops legacy snake_case collections (cube_scans, learning_progress, solve_history, user_settings)
 *     ONLY if they have 0 documents.
 *   - Updates any legacy notification docs with route '/community?tab=profile' -> '/profile'.
 *
 * Optional destructive wipe (ONLY for resetting QA test matches before public launch):
 *   node src/scripts/preLaunchDbCleanup.js --wipe-test-data --confirm
 *   - Clears ALL documents in 'matches', resets Elo/W/L/streak on ALL users, and clears Gladiator Arena achievements.
 *   - Requires BOTH flags so it can never be triggered accidentally.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Match = require('../models/Match');
const Notification = require('../models/Notification');
const Achievement = require('../models/Achievement');

const LEGACY_EMPTY_COLLECTIONS = [
  'cube_scans',
  'learning_progress',
  'solve_history',
  'user_settings'
];

async function run() {
  const args = new Set(process.argv.slice(2));
  const wipeRequested = args.has('--wipe-test-data');
  const confirmed = args.has('--confirm');

  if (!process.env.MONGO_URI) {
    console.error('Error: MONGO_URI is missing from .env');
    process.exit(1);
  }

  if (wipeRequested && !confirmed) {
    console.error(
      'Safety stop: --wipe-test-data requires explicit --confirm flag.\n' +
        'Usage: node src/scripts/preLaunchDbCleanup.js --wipe-test-data --confirm'
    );
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  console.log(`Connected to MongoDB: ${mongoose.connection.host} (DB: ${db.databaseName})`);

  // 1. Safely drop empty legacy snake_case collections
  const existing = await db.listCollections().toArray();
  const existingNames = new Set(existing.map((c) => c.name));

  for (const name of LEGACY_EMPTY_COLLECTIONS) {
    if (!existingNames.has(name)) {
      console.log(`- Skip ${name}: collection does not exist.`);
      continue;
    }
    const count = await db.collection(name).countDocuments();
    if (count === 0) {
      await db.collection(name).drop();
      console.log(`- Dropped empty legacy collection: ${name}`);
    } else {
      console.log(`- Preserved ${name}: contains ${count} document(s) (non-empty).`);
    }
  }

  // 2. Migrate any legacy '/community?tab=profile' notification routes to '/profile'
  const notifRes = await Notification.updateMany(
    { route: '/community?tab=profile' },
    { $set: { route: '/profile' } }
  );
  console.log(`- Notification routes migrated to '/profile': ${notifRes.modifiedCount}`);

  // 3. Optional explicit test match/Elo wipe (NEVER runs in default mode)
  if (wipeRequested && confirmed) {
    const matchDel = await Match.deleteMany({});
    const userReset = await User.updateMany(
      {},
      {
        $set: {
          elo: 1200,
          bestElo: 1200,
          multiplayerWins: 0,
          multiplayerLosses: 0,
          multiplayerStreak: 0
        }
      }
    );
    const achDel = await Achievement.deleteMany({ badgeId: /^gladiator-arena-/i });
    console.log('Test multiplayer data wiped:');
    console.log(`  - Matches deleted: ${matchDel.deletedCount}`);
    console.log(`  - Users Elo/stats reset: ${userReset.modifiedCount}`);
    console.log(`  - Gladiator Arena achievements cleared: ${achDel.deletedCount}`);
  } else {
    console.log('- Test data wipe skipped (pass --wipe-test-data --confirm only if you want to clear test matches/Elo).');
  }

  await mongoose.disconnect();
  console.log('Pre-launch DB cleanup finished.');
  process.exit(0);
}

run().catch(async (err) => {
  console.error('preLaunchDbCleanup failed:', err);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
