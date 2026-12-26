const { pool } = require('../config/db');

/**
 * Persists an entry in the audit_logs table without crashing the primary request
 * if audit insertion fails.
 */
async function logAudit({ userId = null, action, module }) {
  try {
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, module) VALUES (?, ?, ?)',
      [userId, String(action).slice(0, 255), String(module).slice(0, 100)]
    );
  } catch (error) {
    console.error('Audit log write failed:', error.message);
  }
}

const METHOD_ACTION_MAP = {
  POST: 'CREATE',
  PUT: 'UPDATE',
  PATCH: 'UPDATE',
  DELETE: 'DELETE',
};

/**
 * Middleware that automatically records successful create, update, delete,
 * and login actions for a given module when the HTTP response finishes.
 */
function auditLogger(moduleName) {
  return (req, res, next) => {
    const baseAction = METHOD_ACTION_MAP[req.method];
    if (!baseAction) {
      return next();
    }

    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 400) {
        const userId = req.auditUserId || (req.user ? req.user.user_id : null);
        const actionLabel = req.auditAction || `${baseAction} ${req.baseUrl}${req.path}`;
        logAudit({
          userId,
          action: actionLabel,
          module: moduleName,
        });
      }
    });

    return next();
  };
}

module.exports = {
  logAudit,
  auditLogger,
};
