const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  post: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'CommunityPost', 
    required: true 
  },
  author: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  content: { 
    type: String, 
    required: true, 
    maxlength: 1000 
  },
  parentId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Comment', 
    default: null 
  },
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

// Indexes for fast retrieval
commentSchema.index({ post: 1, createdAt: 1 });
commentSchema.index({ parentId: 1 });

module.exports = mongoose.model('Comment', commentSchema);
