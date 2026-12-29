const mongoose = require('mongoose');

const adminLogSchema = new mongoose.Schema(
  {
    adminEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    action: {
      type: String,
      required: true,
      trim: true
    },
    targetType: {
      type: String,
      enum: ['match', 'user', 'post', 'comment', 'system'],
      required: true
    },
    targetId: {
      type: String,
      default: ''
    },
    targetLabel: {
      type: String,
      default: ''
    },
    note: {
      type: String,
      default: '',
      maxlength: 500
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  { versionKey: false }
);

adminLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AdminLog', adminLogSchema);
