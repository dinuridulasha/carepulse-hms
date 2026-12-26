const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

const ROLES = Object.freeze({
  ADMIN: 'Administrator',
  DOCTOR: 'Doctor',
  NURSE: 'Nurse',
  RECEPTIONIST: 'Receptionist',
  LAB: 'Laboratory Staff',
  PHARMACIST: 'Pharmacist',
  ACCOUNTANT: 'Accountant',
});

// In-memory revoked token store (token -> expiration timestamp in ms)
const revokedTokens = new Map();

function pruneExpiredTokens() {
  const now = Date.now();
  for (const [token, expMs] of revokedTokens.entries()) {
    if (expMs <= now) {
      revokedTokens.delete(token);
    }
  }
}

function revokeToken(token) {
  pruneExpiredTokens();
  const decoded = jwt.decode(token);
  const expMs = decoded && decoded.exp ? decoded.exp * 1000 : Date.now() + 8 * 60 * 60 * 1000;
  revokedTokens.set(token, expMs);
}

function isTokenRevoked(token) {
  pruneExpiredTokens();
  return revokedTokens.has(token);
}

/**
 * Verifies the Bearer JWT, checks logout revocation and expiry,
 * and confirms the user account remains active in MySQL.
 */
async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        code: 'MISSING_TOKEN',
        message: 'Authentication token is required.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token || isTokenRevoked(token)) {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_REVOKED',
        message: 'Session has been logged out or invalidated.',
      });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({
        success: false,
        message: 'Server JWT_SECRET is not configured.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          code: 'SESSION_EXPIRED',
          message: 'Your session has expired. Please sign in again.',
        });
      }
      return res.status(401).json({
        success: false,
        code: 'INVALID_TOKEN',
        message: 'Invalid authentication token.',
      });
    }

    // Confirm user still exists and is active
    const [rows] = await pool.query(
      `SELECT u.user_id, u.username, u.email, u.role_id, u.is_active, r.role_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.role_id
       WHERE u.user_id = ?
       LIMIT 1`,
      [decoded.user_id]
    );

    if (rows.length === 0 || !rows[0].is_active) {
      return res.status(401).json({
        success: false,
        code: 'ACCOUNT_INACTIVE',
        message: 'User account is inactive or no longer exists.',
      });
    }

    req.user = rows[0];
    req.token = token;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Role-Based Access Control (RBAC) middleware.
 * Restricts route access to users matching one of the allowed role names.
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role_name)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    return next();
  };
}

module.exports = {
  ROLES,
  verifyToken,
  authorizeRoles,
  revokeToken,
};
