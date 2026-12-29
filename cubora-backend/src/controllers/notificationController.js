const mongoose = require('mongoose');
const Notification = require('../models/Notification');

// Late-bound socket emitter so CLI scripts and non-socket contexts never fail
function emitLiveNotification(userId, doc) {
  if (!userId || !doc) return;
  try {
    const mp = require('../services/multiplayerSocket');
    if (mp && typeof mp.emitToUser === 'function') {
      mp.emitToUser(String(userId), 'notification:new', {
        _id: String(doc._id),
        type: doc.type,
        title: doc.title,
        content: doc.content,
        route: doc.route || null,
        post: doc.post ? String(doc.post) : undefined,
        comment: doc.comment ? String(doc.comment) : undefined,
        unread: doc.unread !== false,
        createdAt: doc.createdAt || new Date().toISOString()
      });
    }
  } catch {
    // Non-blocking: socket may not be initialized in standalone scripts
  }
}

exports.getNotifications = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    // Daily streak warnings are strictly client-side ephemeral items in Navbar.tsx
    const notifications = await Notification.find({
      $or: [{ recipient: userId }, { user: userId }]
    })
      .populate('sender', 'username name avatar')
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({
      success: true,
      data: notifications
    });
  } catch (err) {
    next(err);
  }
};

exports.markRead = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, error: 'Invalid ID' });
    }
    const userId = req.user._id || req.user.id;
    const notification = await Notification.findOne({
      _id: req.params.id,
      $or: [{ recipient: userId }, { user: userId }]
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        error: 'Notification not found'
      });
    }

    notification.unread = !notification.unread;
    await notification.save();

    res.status(200).json({
      success: true,
      data: notification
    });
  } catch (err) {
    next(err);
  }
};

exports.markAllRead = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    await Notification.updateMany(
      { $or: [{ recipient: userId }, { user: userId }], unread: true },
      { $set: { unread: false } }
    );

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (err) {
    next(err);
  }
};

// Helper for internal use by controllers/services with DB-level dedupeKey safety + live push
exports.createNotification = async ({
  recipient,
  user,
  sender,
  type,
  title,
  content,
  dedupeKey,
  route,
  post,
  comment,
  solve,
  solveId,
  unread = true
}) => {
  try {
    const targetUser = recipient || user;
    if (!targetUser) return null;

    // Never notify a user about their own social action
    if (sender && targetUser.toString() === sender.toString()) {
      return null;
    }

    const payload = {
      recipient: targetUser,
      user: targetUser,
      type,
      title,
      content,
      unread
    };

    if (sender) payload.sender = sender;
    if (typeof dedupeKey === 'string' && dedupeKey.trim()) payload.dedupeKey = dedupeKey.trim();
    if (typeof route === 'string' && route.trim()) payload.route = route.trim();
    if (post) payload.post = post;
    if (comment) payload.comment = comment;
    if (solve || solveId) {
      payload.solve = solve || solveId;
      payload.solveId = solveId || solve;
    }

    const notification = await Notification.create(payload);
    emitLiveNotification(targetUser, notification);
    return notification;
  } catch (err) {
    if (err && err.code === 11000) {
      // Duplicate dedupeKey: silently ignore at DB constraint layer
      return null;
    }
    console.error('Failed to create notification in MongoDB database:', err.message);
    return null;
  }
};

exports.emitLiveNotification = emitLiveNotification;
