const mongoose = require('mongoose');

const deletedAccountSchema = new mongoose.Schema(
  {
    originalUserId: {
      type: String,
      required: true,
      index: true
    },
    name: {
      type: String,
      default: ''
    },
    username: {
      type: String,
      default: ''
    },
    email: {
      type: String,
      default: '',
      lowercase: true,
      trim: true
    },
    avatar: {
      type: String,
      default: ''
    },
    googleLinked: {
      type: Boolean,
      default: false
    },
    hasPassword: {
      type: Boolean,
      default: true
    },
    wcaId: {
      type: String,
      default: null
    },
    wcaVerified: {
      type: Boolean,
      default: false
    },
    elo: {
      type: Number,
      default: 1200
    },
    wins: {
      type: Number,
      default: 0
    },
    losses: {
      type: Number,
      default: 0
    },
    solvesCount: {
      type: Number,
      default: 0
    },
    joinedAt: {
      type: Date,
      default: null
    },
    lastLoginAt: {
      type: Date,
      default: null
    },
    deletedAt: {
      type: Date,
      default: Date.now,
      index: true
    },
    deletedBy: {
      type: String,
      enum: ['self', 'admin'],
      required: true
    },
    deletedByEmail: {
      type: String,
      default: null
    }
  },
  { versionKey: false }
);

deletedAccountSchema.index({ deletedAt: -1 });

module.exports = mongoose.model('DeletedAccount', deletedAccountSchema);
