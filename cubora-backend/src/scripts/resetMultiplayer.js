require('dotenv').config();
const mongoose = require('mongoose');
const Match = require('../models/Match');
const User = require('../models/User');
const Achievement = require('../models/Achievement');

async function resetMultiplayer() {
  if (!process.env.MONGO_URI) {
    console.error('Error: MONGO_URI is missing from .env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected to MongoDB: ${mongoose.connection.host}`);

  const matchResult = await Match.deleteMany({});
  const userResult = await User.updateMany(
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
  const achResult = await Achievement.deleteMany({
    badgeId: { $regex: /^gladiator-arena-/i }
  });

  console.log('Multiplayer reset complete:');
  console.log(`- Matches cleared: ${matchResult.deletedCount}`);
  console.log(`- Users reset: ${userResult.modifiedCount} (matched ${userResult.matchedCount})`);
  console.log(`- Gladiator Arena achievements cleared: ${achResult.deletedCount}`);

  await mongoose.disconnect();
  process.exit(0);
}

resetMultiplayer().catch(async (err) => {
  console.error('Multiplayer reset failed:', err);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
