const mongoose = require('mongoose');

const achievementSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  badgeId: { type: String, required: true },
  tier: { type: String },
  title: { type: String },
  category: { type: String },
  progress: { type: Number, default: 0 },
  unlockedAt: { type: Date, default: Date.now, required: true }
});

achievementSchema.index({ user: 1, badgeId: 1 }, { unique: true });

module.exports = mongoose.model('Achievement', achievementSchema);
