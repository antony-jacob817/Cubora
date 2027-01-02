const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const wcaEventStatSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true },
    label: { type: String, required: true },
    singleMs: { type: Number, default: null },
    avgMs: { type: Number, default: null },
    singleMoves: { type: Number, default: null },
    avgMoves: { type: Number, default: null },
    worldRankSingle: { type: Number, default: null },
    worldRankAvg: { type: Number, default: null },
    nationalRankSingle: { type: Number, default: null },
    nationalRankAvg: { type: Number, default: null }
  },
  { _id: false }
);

const wcaStatsSchema = new mongoose.Schema(
  {
    threeByThreeSingleMs: { type: Number, default: null },
    threeByThreeAvgMs: { type: Number, default: null },
    worldRankSingle: { type: Number, default: null },
    worldRankAvg: { type: Number, default: null },
    nationalRankSingle: { type: Number, default: null },
    nationalRankAvg: { type: Number, default: null },
    competitionsCount: { type: Number, default: null },
    events: { type: [wcaEventStatSchema], default: [] },
    updatedAt: { type: Date, default: null }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a name']
  },
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Please add a valid email']
  },
  username: {
    type: String,
    unique: true,
    sparse: true,
    lowercase: true,
    trim: true
  },
  about: {
    type: String,
    default: 'Speedcuber',
    maxlength: [30, 'About bio cannot exceed 30 characters']
  },
  password: {
    type: String,
    required: [true, 'Please add a password'],
    select: false
  },
  hasPassword: {
    type: Boolean,
    default: true
  },
  needsOnboarding: {
    type: Boolean,
    default: false
  },
  // Email OTP Verification
  emailVerified: {
    type: Boolean,
    default: false
  },
  emailOtpHash: {
    type: String,
    select: false
  },
  emailOtpExpiresAt: {
    type: Date,
    select: false
  },
  emailOtpAttempts: {
    type: Number,
    default: 0,
    select: false
  },
  emailOtpLastSentAt: {
    type: Date,
    select: false
  },
  // Password Reset OTP
  resetOtpHash: {
    type: String,
    select: false
  },
  resetOtpExpiresAt: {
    type: Date,
    select: false
  },
  resetOtpAttempts: {
    type: Number,
    default: 0,
    select: false
  },
  resetOtpLastSentAt: {
    type: Date,
    select: false
  },
  // OAuth Providers
  googleId: {
    type: String,
    sparse: true,
    unique: true
  },
  // WCA Identity & Cached Official PBs
  wcaUserId: {
    type: Number,
    sparse: true,
    unique: true
  },
  wcaId: {
    type: String,
    sparse: true,
    unique: true,
    uppercase: true,
    trim: true
  },
  wcaName: {
    type: String,
    default: null
  },
  wcaCountryIso2: {
    type: String,
    default: null
  },
  wcaAvatarUrl: {
    type: String,
    default: null
  },
  wcaVerified: {
    type: Boolean,
    default: false
  },
  wcaLinkedAt: {
    type: Date,
    default: null
  },
  wcaStats: {
    type: wcaStatsSchema,
    default: null
  },
  role: {
    type: String,
    enum: ['user', 'pro', 'admin'],
    default: 'user'
  },
  suspended: {
    type: Boolean,
    default: false
  },
  suspendedReason: {
    type: String,
    default: null,
    maxlength: 240
  },
  suspendedAt: {
    type: Date,
    default: null
  },
  avatar: {
    type: String,
    default: ''
  },
  name_updated_at: {
    type: Date,
    default: null
  },
  name_update_history: {
    type: [Date],
    default: []
  },
  username_update_history: {
    type: [Date],
    default: []
  },
  created_at: {
    type: Date,
    default: Date.now
  },
  lastLoginAt: {
    type: Date,
    default: null
  },
  elo: {
    type: Number,
    default: 1200
  },
  bestElo: {
    type: Number,
    default: 1200
  },
  multiplayerWins: {
    type: Number,
    default: 0
  },
  multiplayerLosses: {
    type: Number,
    default: 0
  },
  multiplayerStreak: {
    type: Number,
    default: 0
  },
  friends: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  equippedBadges: {
    type: [String],
    default: [null, null, null]
  }
});

userSchema.pre('save', async function() {
  if (!this.username) {
    this.username = this.email.split('@')[0].toLowerCase();
  }
  if (!this.isModified('password')) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
