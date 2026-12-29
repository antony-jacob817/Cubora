require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Achievement = require('../models/Achievement');
const Notification = require('../models/Notification');
const { computeEarnedBadges, collapseHighestPerTrack } = require('../controllers/achievementsController');

async function migrate() {
  if (!process.env.MONGO_URI) {
    console.error('Error: MONGO_URI is missing from .env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  console.log(`Connected to MongoDB: ${mongoose.connection.host} (DB: ${mongoose.connection.name})`);

  // 1. Reconcile MongoDB $jsonSchema validator on achievements to camelCase
  let validatorUpdated = false;
  try {
    const existingCol = await db.listCollections({ name: 'achievements' }).toArray();
    if (existingCol.length > 0) {
      await db.command({
        collMod: 'achievements',
        validator: {
          $jsonSchema: {
            bsonType: 'object',
            required: ['user', 'badgeId', 'unlockedAt'],
            properties: {
              user: { bsonType: 'objectId' },
              badgeId: { bsonType: 'string' },
              unlockedAt: { bsonType: 'date' }
            }
          }
        },
        validationLevel: 'moderate',
        validationAction: 'error'
      });
      validatorUpdated = true;
    } else {
      await db.createCollection('achievements', {
        validator: {
          $jsonSchema: {
            bsonType: 'object',
            required: ['user', 'badgeId', 'unlockedAt'],
            properties: {
              user: { bsonType: 'objectId' },
              badgeId: { bsonType: 'string' },
              unlockedAt: { bsonType: 'date' }
            }
          }
        },
        validationLevel: 'moderate',
        validationAction: 'error'
      });
      validatorUpdated = true;
    }
  } catch (err) {
    console.error('Failed updating achievements validator:', err.message);
    throw err;
  }

  // 2. Fix indexes on achievements & notifications
  const achCol = db.collection('achievements');
  const achIndexes = await achCol.indexes().catch(() => []);
  let droppedLegacyUserIdIdx = false;
  if (achIndexes.some((idx) => idx.name === 'user_id_1')) {
    await achCol.dropIndex('user_id_1');
    droppedLegacyUserIdIdx = true;
  }
  await achCol.createIndex({ user: 1, badgeId: 1 }, { unique: true });

  const notifCol = db.collection('notifications');
  const notifIndexes = await notifCol.indexes().catch(() => []);
  const existingDedupeIdx = notifIndexes.find(
    (idx) => idx.key && idx.key.recipient === 1 && idx.key.dedupeKey === 1
  );
  if (existingDedupeIdx && !existingDedupeIdx.partialFilterExpression) {
    await notifCol.dropIndex(existingDedupeIdx.name);
  }
  await notifCol.createIndex(
    { recipient: 1, dedupeKey: 1 },
    {
      unique: true,
      partialFilterExpression: { dedupeKey: { $type: 'string' } }
    }
  );

  // 3. Silently seed currently earned achievements (no replay notifications)
  const users = await User.find({}).select('_id username').lean();
  let seededCount = 0;
  const userEarnedMap = new Map();

  for (const u of users) {
    const { qualifyingBadges } = await computeEarnedBadges(u._id, null, 0.20);
    userEarnedMap.set(String(u._id), qualifyingBadges);

    for (const badge of qualifyingBadges) {
      const res = await Achievement.updateOne(
        { user: u._id, badgeId: badge.id },
        {
          $setOnInsert: {
            user: u._id,
            badgeId: badge.id,
            tier: badge.tier,
            title: badge.title,
            category: badge.category || 'General',
            progress: badge.target || 1,
            unlockedAt: new Date()
          }
        },
        { upsert: true }
      );
      if (res && res.upsertedCount > 0) seededCount++;
    }
  }

  // 4. Clean up dead type:'streak' rows & duplicate type:'achievement' rows
  const streakDelRes = await notifCol.deleteMany({ type: 'streak' });
  const achNotifs = await notifCol
    .find({ type: 'achievement' })
    .sort({ createdAt: -1 })
    .toArray();

  const groupedByUser = new Map();
  for (const n of achNotifs) {
    const uid = String(n.recipient || n.user || '');
    if (!uid) continue;
    const list = groupedByUser.get(uid) || [];
    list.push(n);
    groupedByUser.set(uid, list);
  }

  let deletedDuplicateNotifs = 0;
  let normalizedNotifs = 0;

  for (const [uid, list] of groupedByUser.entries()) {
    // Keep only the single most recent achievement notification per user when duplicates share content
    const keepDoc = list[0];
    const toDeleteIds = list.slice(1).map((doc) => doc._id);
    if (toDeleteIds.length > 0) {
      const delRes = await notifCol.deleteMany({ _id: { $in: toDeleteIds } });
      deletedDuplicateNotifs += delRes.deletedCount || 0;
    }

    // Normalize kept row to clean Title Case, concise copy, unread:false, route, and deterministic dedupeKey
    const earned = userEarnedMap.get(uid) || [];
    const collapsed = collapseHighestPerTrack(
      earned.map((b) => ({ id: b.id, tier: b.tier, trackName: b.trackName }))
    );

    const updateFields = {
      unread: false,
      route: '/community?tab=profile'
    };

    if (collapsed.length === 1) {
      updateFields.title = 'Trophy Unlocked';
      updateFields.content = `Reached ${collapsed[0].tier} in ${collapsed[0].trackName}.`;
      updateFields.dedupeKey = `ach:${collapsed[0].id}`;
    } else if (collapsed.length > 1) {
      const sortedIds = collapsed.map((c) => c.id).sort();
      const n = collapsed.length;
      updateFields.title = `${n} Trophies Unlocked`;
      updateFields.content =
        n === 2
          ? `${collapsed[0].trackName} and ${collapsed[1].trackName} unlocked — view in Trophy Case.`
          : `${collapsed[0].trackName}, ${collapsed[1].trackName} + ${n - 2} more unlocked — view in Trophy Case.`;
      updateFields.dedupeKey = `ach_batch:${sortedIds.join(',')}`;
    }

    await notifCol.updateOne({ _id: keepDoc._id }, { $set: updateFields });
    normalizedNotifs++;
  }

  // Also ensure Mongoose models reflect synced state without throwing
  await Promise.allSettled([Achievement.init(), Notification.init()]);

  console.log('Migration complete:');
  console.log(`- Achievements validator updated (camelCase): ${validatorUpdated}`);
  console.log(`- Legacy user_id_1 index dropped: ${droppedLegacyUserIdIdx}`);
  console.log(`- Users scanned: ${users.length}`);
  console.log(`- Newly seeded achievements (silent): ${seededCount}`);
  console.log(`- Dead streak notifications deleted: ${streakDelRes.deletedCount || 0}`);
  console.log(`- Duplicate achievement notifications deleted: ${deletedDuplicateNotifs}`);
  console.log(`- Kept achievement notifications normalized: ${normalizedNotifs}`);

  await mongoose.disconnect();
  process.exit(0);
}

migrate().catch(async (err) => {
  console.error('Migration failed:', err);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
