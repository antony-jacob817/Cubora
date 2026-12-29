const mongoose = require('mongoose');

const solveHistorySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  sessionId: { type: String, default: 'main', maxlength: 100 }, // NEW: Multi-session support
  timeMs: { type: Number, required: true, min: 0, max: 3600000 }, // Solve time in milliseconds
  scramble: { type: String, required: true, maxlength: 300 },
  method: { type: String, enum: ['Beginner', 'CFOP', 'Simplified CFOP', 'Roux', 'ZZ', 'Other'], default: 'CFOP' },
  penalty: { type: String, enum: ['None', '+2', 'DNF'], default: 'None' },
  comments: { type: String, default: '', maxlength: 500 }, // NEW: Solve notes/comments
  isManual: { type: Boolean, default: false }, // NEW: Tracks if time was typed manually
  phaseSplits: { type: Object, default: {} },
  verificationStatus: {
    type: String,
    enum: ['unverified', 'verified_phase', 'verified_session', 'flagged'],
    default: 'unverified'
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  date: { type: Date, default: Date.now }
});

module.exports = mongoose.model('SolveHistory', solveHistorySchema);