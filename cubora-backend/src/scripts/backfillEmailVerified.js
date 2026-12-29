require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function backfillEmailVerified() {
  if (!process.env.MONGO_URI) {
    console.error('Error: MONGO_URI is missing from .env');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected to MongoDB: ${mongoose.connection.host} (DB: ${mongoose.connection.name})`);

  const res = await User.updateMany(
    {
      $or: [
        { emailVerified: { $exists: false } },
        { emailVerified: null },
        { emailVerified: false }
      ]
    },
    {
      $set: { emailVerified: true }
    }
  );

  console.log(`Backfill complete: ${res.modifiedCount} user(s) marked emailVerified: true (matched ${res.matchedCount}).`);
  await mongoose.disconnect();
  process.exit(0);
}

backfillEmailVerified().catch(async (err) => {
  console.error('Backfill failed:', err);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
