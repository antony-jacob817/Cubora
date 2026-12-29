const LearningProgress = require('../models/LearningProgress');
const academyCatalog = require('../utils/academyCatalog.json');
const { getPublicError } = require('../utils/safeError');
const { createNotification } = require('./notificationController');

// Helper to format progress object
const formatProgressResponse = (progress) => {
  return {
    completedLessons: progress.completedLessons || [],
    masteredAlgorithms: progress.masteredAlgorithms || [],
    masteredAlgsCount: (progress.masteredAlgorithms || []).length,
    currentPath: progress.currentPath || 'cfop',
    lastActiveLesson: progress.lastActiveLesson || ''
  };
};

// Check whether newly completing lessonId pushed an entire Phase or Method to 100%
async function evaluateAcademyMilestones(userId, lessonId, beforeSet, afterSet) {
  if (!lessonId || beforeSet.has(lessonId) || !afterSet.has(lessonId)) return [];
  const created = [];

  for (const method of academyCatalog) {
    const methodPhaseLessonIds = Array.from(
      new Set(method.phases.flatMap((p) => p.lessonIds))
    );
    if (!methodPhaseLessonIds.includes(lessonId)) continue;

    // 1. Check matching phase(s)
    for (const phase of method.phases) {
      if (!phase.lessonIds.length || !phase.lessonIds.includes(lessonId)) continue;
      const wasComplete = phase.lessonIds.every((id) => beforeSet.has(id));
      const isNowComplete = phase.lessonIds.every((id) => afterSet.has(id));
      if (!wasComplete && isNowComplete) {
        const methodRouteParam = method.id === 'cfop' ? 'full-cfop' : method.id;
        const notif = await createNotification({
          recipient: userId,
          type: 'academy_milestone',
          title: 'Phase Mastered',
          content: `Completed ${phase.title} in ${method.title}.`,
          dedupeKey: `academy_phase:${method.id}:${phase.id}`,
          route: `/learn?method=${methodRouteParam}&phase=${phase.id}`,
          unread: true
        });
        if (notif) created.push(notif);
      }
    }

    // 2. Check full method completion (all phase lessons done)
    const wasMethodComplete = methodPhaseLessonIds.every((id) => beforeSet.has(id));
    const isMethodNowComplete = methodPhaseLessonIds.every((id) => afterSet.has(id));
    if (!wasMethodComplete && isMethodNowComplete) {
      const methodRouteParam = method.id === 'cfop' ? 'full-cfop' : method.id;
      const notif = await createNotification({
        recipient: userId,
        type: 'academy_milestone',
        title: 'Method Mastered',
        content: `Completed all lessons in ${method.title}.`,
        dedupeKey: `academy_method:${method.id}`,
        route: `/learn?method=${methodRouteParam}`,
        unread: true
      });
      if (notif) created.push(notif);
    }
  }

  return created;
}

// @desc    Get user's learning progress
// @route   GET /api/learning/progress
// @access  Private
exports.getLearningProgress = async (req, res) => {
  try {
    let progress = await LearningProgress.findOne({ user: req.user.id });

    if (!progress) {
      progress = await LearningProgress.create({
        user: req.user.id,
        completedLessons: [],
        masteredAlgorithms: [],
        currentPath: 'cfop',
        lastActiveLesson: ''
      });
    }

    res.status(200).json({
      success: true,
      data: formatProgressResponse(progress)
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Mark or toggle a lesson as completed
// @route   POST /api/learning/complete-lesson
// @access  Private
const SAFE_ID_REGEX = /^[A-Za-z0-9_.:/-]{1,100}$/;
const MAX_LEARNING_ITEMS = 1000;

exports.completeLesson = async (req, res) => {
  try {
    const { lessonId, lastActiveLesson, isCompleted } = req.body;

    if (!lessonId || typeof lessonId !== 'string' || !SAFE_ID_REGEX.test(lessonId)) {
      return res.status(400).json({ success: false, error: 'Valid lessonId is required.' });
    }
    const cleanLastActive =
      typeof lastActiveLesson === 'string' && SAFE_ID_REGEX.test(lastActiveLesson)
        ? lastActiveLesson
        : lessonId;

    const existing = await LearningProgress.findOne({ user: req.user.id }).select('completedLessons').lean();
    const beforeSet = new Set(existing?.completedLessons || []);
    if (isCompleted !== false && !beforeSet.has(lessonId) && beforeSet.size >= MAX_LEARNING_ITEMS) {
      return res.status(400).json({ success: false, error: 'Lesson progress limit reached.' });
    }

    let update = {};
    if (isCompleted === false) {
      update = {
        $pull: { completedLessons: lessonId }
      };
    } else {
      update = {
        $addToSet: { completedLessons: lessonId },
        $set: { lastActiveLesson: cleanLastActive }
      };
    }

    const progress = await LearningProgress.findOneAndUpdate(
      { user: req.user.id },
      update,
      { returnDocument: 'after', upsert: true, runValidators: true }
    );

    let newNotifications = [];
    if (isCompleted !== false) {
      try {
        const afterSet = new Set(progress.completedLessons || []);
        newNotifications = await evaluateAcademyMilestones(req.user.id, lessonId, beforeSet, afterSet);
      } catch (notifErr) {
        console.error('Non-blocking academy milestone error:', notifErr.message);
      }
    }

    res.status(200).json({
      success: true,
      data: formatProgressResponse(progress),
      newNotifications
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Master or toggle an algorithm
// @route   POST /api/learning/master-algorithm
// @access  Private
exports.masterAlgorithm = async (req, res) => {
  try {
    const { algId, set, isMastered } = req.body;

    if (!algId || typeof algId !== 'string' || !SAFE_ID_REGEX.test(algId)) {
      return res.status(400).json({ success: false, error: 'Valid algId is required.' });
    }

    const algSet = typeof set === 'string' && SAFE_ID_REGEX.test(set) ? set : 'general';

    let progress = await LearningProgress.findOne({ user: req.user.id });
    if (!progress) {
      progress = new LearningProgress({ user: req.user.id });
    }

    const existingIndex = progress.masteredAlgorithms.findIndex(
      (item) => item.algId === algId && item.set === algSet
    );

    if (isMastered === false || (isMastered === undefined && existingIndex > -1)) {
      if (existingIndex > -1) {
        progress.masteredAlgorithms.splice(existingIndex, 1);
      }
    } else {
      if (existingIndex > -1) {
        progress.masteredAlgorithms[existingIndex].reviewCount = (progress.masteredAlgorithms[existingIndex].reviewCount || 1) + 1;
        progress.masteredAlgorithms[existingIndex].masteredAt = new Date();
      } else {
        if (progress.masteredAlgorithms.length >= MAX_LEARNING_ITEMS) {
          return res.status(400).json({ success: false, error: 'Mastered algorithms limit reached.' });
        }
        progress.masteredAlgorithms.push({
          algId,
          set: algSet,
          masteredAt: new Date(),
          reviewCount: 1
        });
      }
    }

    await progress.save();

    res.status(200).json({
      success: true,
      data: formatProgressResponse(progress)
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Update current learning path
// @route   POST /api/learning/path
// @access  Private
exports.updateCurrentPath = async (req, res) => {
  try {
    const { currentPath } = req.body;
    const validPaths = ['beginner', 'cfop', 'roux', 'zz'];

    if (!currentPath || !validPaths.includes(currentPath)) {
      return res.status(400).json({ success: false, error: 'Invalid learning path.' });
    }

    const progress = await LearningProgress.findOneAndUpdate(
      { user: req.user.id },
      { $set: { currentPath } },
      { returnDocument: 'after', upsert: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      data: formatProgressResponse(progress)
    });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};
