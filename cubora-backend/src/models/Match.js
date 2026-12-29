const mongoose = require('mongoose');

const matchPlayerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    playerKey: {
      type: String,
      required: true
    },
    username: {
      type: String,
      required: true
    },
    avatar: {
      type: String,
      default: ''
    },
    isBot: {
      type: Boolean,
      default: false
    },
    eloBefore: {
      type: Number,
      default: 1200
    },
    eloAfter: {
      type: Number,
      default: 1200
    },
    eloDelta: {
      type: Number,
      default: 0
    },
    eloWithheld: {
      type: Boolean,
      default: false
    },
    cheatFlags: {
      type: [String],
      default: []
    },
    focusLosses: {
      type: Number,
      default: 0
    },
    roundsWon: {
      type: Number,
      default: 0
    },
    bestTimeMs: {
      type: Number,
      default: null
    },
    avgTimeMs: {
      type: Number,
      default: null
    }
  },
  { _id: false }
);

const roundResultSchema = new mongoose.Schema(
  {
    playerId: {
      type: String,
      required: true
    },
    timeMs: {
      type: Number,
      default: 0
    },
    penalty: {
      type: String,
      enum: ['NONE', '+2', 'DNF'],
      default: 'NONE'
    },
    effectiveTimeMs: {
      type: Number,
      default: null
    },
    cheatFlags: {
      type: [String],
      default: []
    },
    serverDriftMs: {
      type: Number,
      default: 0
    },
    focusLosses: {
      type: Number,
      default: 0
    }
  },
  { _id: false }
);

const matchReportSchema = new mongoose.Schema(
  {
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reason: {
      type: String,
      default: 'Suspicious solve time',
      maxlength: 240
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const matchRoundSchema = new mongoose.Schema(
  {
    roundNumber: {
      type: Number,
      required: true
    },
    scramble: {
      type: String,
      required: true
    },
    results: {
      type: [roundResultSchema],
      default: []
    },
    winnerPlayerId: {
      type: String,
      default: null
    }
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      index: true
    },
    mode: {
      type: String,
      enum: ['ranked', 'private', 'ghost'],
      required: true
    },
    format: {
      type: String,
      enum: ['bo1', 'bo3', 'bo5'],
      default: 'bo3'
    },
    status: {
      type: String,
      enum: ['completed', 'forfeited', 'flagged'],
      default: 'completed'
    },
    flagged: {
      type: Boolean,
      default: false
    },
    flagReason: {
      type: String,
      default: null
    },
    flagCodes: {
      type: [String],
      default: []
    },
    eloVoided: {
      type: Boolean,
      default: false
    },
    reportStatus: {
      type: String,
      enum: ['open', 'resolved', 'dismissed'],
      default: 'open',
      index: true
    },
    moderationNote: {
      type: String,
      default: '',
      maxlength: 500
    },
    reviewedAt: {
      type: Date,
      default: null
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    reports: {
      type: [matchReportSchema],
      default: []
    },
    players: {
      type: [matchPlayerSchema],
      default: []
    },
    rounds: {
      type: [matchRoundSchema],
      default: []
    },
    winnerId: {
      type: String,
      default: null
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  { versionKey: false }
);

matchSchema.index({ 'players.userId': 1, createdAt: -1 });

module.exports = mongoose.model('Match', matchSchema);
