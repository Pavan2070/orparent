const db = require('../db/database');

function logAudit(userId, action, entityType, entityId, details) {
  db.prepare(
    'INSERT INTO audit_log (user_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, action, entityType || null, entityId || null, details || null);
}

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  res.locals.currentUser = req.session.user;
  next();
}

// Only allow specific roles (e.g. ['admin','operations'])
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user) return res.redirect('/login');
    if (!roles.includes(req.session.user.role)) {
      return res.status(403).render('error', {
        title: 'Access Denied',
        message: "You don't have permission to view this page.",
      });
    }
    next();
  };
}

module.exports = { requireLogin, requireRole, logAudit };
