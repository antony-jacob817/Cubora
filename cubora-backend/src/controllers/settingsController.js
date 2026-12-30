const UserSettings = require('../models/UserSettings');
const { getPublicError } = require('../utils/safeError');

const ALLOWED_GUIDES_SEEN = new Set([
  'welcome',
  'dashboard',
  'practice',
  'scanner',
  'solver',
  'multiplayer',
  'community'
]);

function sanitizeGuidesSeen(raw) {
  if (!Array.isArray(raw)) return null;
  const seen = new Set();
  const result = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const key = item.trim().toLowerCase();
    if (!ALLOWED_GUIDES_SEEN.has(key) || seen.has(key)) continue;
    seen.add(key);
    result.push(key);
    if (result.length >= 10) break;
  }
  return result;
}

// @desc    Get user dashboard and timer settings
// @route   GET /api/settings
// @access  Private
exports.getSettings = async (req, res) => {
  try {
    let settings = await UserSettings.findOne({ user: req.user.id });

    if (!settings) {
      // Create defaults if not exists
      settings = await UserSettings.create({
        user: req.user.id,
        preferredMethod: 'CFOP',
        theme: 'dark',
        timerInspection: true,
        smartCubeConnected: false,
        accent: 'graphite',
        hasSeenGuide: false,
        guidesSeen: []
      });
    }

    res.status(200).json({ success: true, data: settings });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};

// @desc    Update user settings
// @route   PUT /api/settings
// @access  Private
exports.updateSettings = async (req, res) => {
  try {
    const {
      preferredMethod,
      theme,
      timerInspection,
      smartCubeConnected,
      accent,
      hasSeenGuide,
      guidesSeen
    } = req.body || {};

    let settings = await UserSettings.findOne({ user: req.user.id });

    if (!settings) {
      settings = new UserSettings({ user: req.user.id });
    }

    if (preferredMethod !== undefined) settings.preferredMethod = preferredMethod;
    if (theme !== undefined) settings.theme = theme;
    if (timerInspection !== undefined) settings.timerInspection = timerInspection;
    if (smartCubeConnected !== undefined) settings.smartCubeConnected = smartCubeConnected;
    if (accent !== undefined) settings.accent = accent;
    if (typeof hasSeenGuide === 'boolean') settings.hasSeenGuide = hasSeenGuide;
    if (guidesSeen !== undefined) {
      const sanitized = sanitizeGuidesSeen(guidesSeen);
      if (sanitized !== null) {
        settings.guidesSeen = sanitized;
      }
    }
    settings.updatedAt = Date.now();

    await settings.save();

    res.status(200).json({ success: true, data: settings });
  } catch (error) {
    res.status(500).json({ success: false, error: getPublicError(error) });
  }
};
