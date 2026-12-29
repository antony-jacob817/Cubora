const { isAdminEmail } = require('../utils/adminConfig');

const requireAdmin = (req, res, next) => {
  if (!req.user || !req.user.emailVerified || !isAdminEmail(req.user.email)) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden'
    });
  }
  return next();
};

module.exports = { requireAdmin };
