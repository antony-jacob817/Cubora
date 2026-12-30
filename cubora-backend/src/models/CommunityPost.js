const mongoose = require('mongoose');

const communityPostSchema = new mongoose.Schema({
  author: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  content: { 
    type: String, 
    required: true, 
    maxlength: 2000 
  },
  type: { 
    type: String, 
    enum: ['solve', 'algorithm', 'discussion'], 
    default: 'discussion' 
  },
  solveData: {
    time: String,
    method: String,
    scramble: String,
    alg: String,
    algType: String,
    phaseSplits: mongoose.Schema.Types.Mixed,
    verificationStatus: { type: String, enum: ['unverified', 'verified_phase', 'verified_session', 'flagged'] },
    isManual: { type: Boolean, default: false },
  },
  isPB: { type: Boolean, default: false },
  likes: { type: Number, default: 0 },
  likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  moderationStatus: {
    type: String,
    enum: ['clean', 'flagged', 'pending_review', 'removed'],
    default: 'clean',
    index: true
  },
  autoFlagged: { type: Boolean, default: false },
  flagSeverity: {
    type: String,
    enum: ['none', 'mild', 'moderate', 'severe', 'extreme'],
    default: 'none'
  },
  flagReasons: { type: [String], default: [] },
  flaggedTerms: { type: [String], default: [], select: false },
  reportStatus: {
    type: String,
    enum: ['none', 'open', 'resolved', 'dismissed'],
    default: 'none',
    index: true
  },
  moderationNote: { type: String, default: '', maxlength: 500 },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
  reports: [
    {
      reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      category: {
        type: String,
        enum: ['vulgar', 'harassment', 'spam', 'other'],
        default: 'vulgar'
      },
      reason: { type: String, default: '', maxlength: 500 },
      createdAt: { type: Date, default: Date.now }
    }
  ],
  createdAt: { type: Date, default: Date.now }
});

// Index for efficient feed queries (newest first)
communityPostSchema.index({ createdAt: -1 });

module.exports = mongoose.model('CommunityPost', communityPostSchema);
