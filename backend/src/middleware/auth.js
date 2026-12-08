const jwt = require('jsonwebtoken');
const { getFirebaseAuth } = require('../config/firebase');
const { User } = require('../models');
const logger = require('../utils/logger');

/**
 * Authentication middleware.
 * Supports both Firebase ID tokens and local JWT tokens.
 * Sets req.user = { id, email, role, name } on success.
 */
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    const token = authHeader.split(' ')[1];
    let user;
    let firebaseUser;
    const attributes = ['id', 'email', 'role', 'name', 'department', 'institution_id',
      'is_active', 'session_version', 'sessions_revoked_at'];
    const firebaseAuth = getFirebaseAuth();
    if (firebaseAuth) {
      try {
        firebaseUser = await firebaseAuth.verifyIdToken(token, true);
      } catch {
        logger.debug('Trying local token verification');
      }
    }
    if (firebaseUser) {
      user = await User.findOne({ where: { firebase_uid: firebaseUser.uid }, attributes });
      if (!user || (user.sessions_revoked_at &&
          firebaseUser.auth_time * 1000 <= user.sessions_revoked_at.getTime())) {
        return res.status(401).json({ error: 'Session expired. Please login again.' });
      }
    } else {
      let decoded;
      try {
        decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      } catch (error) {
        return res.status(401).json({ error: error.name === 'TokenExpiredError'
          ? 'Token expired. Please refresh.' : 'Invalid token.' });
      }
      user = await User.findByPk(decoded.id, { attributes });
      if (!user || (decoded.sv ?? 0) !== user.session_version) {
        return res.status(401).json({ error: 'Session expired. Please login again.' });
      }
    }
    if (!user.is_active) return res.status(403).json({ error: 'Account is deactivated.' });
    const { id, email, role, name, department, institution_id } = user;
    if (!institution_id && req.baseUrl !== '/api/auth') {
      return res.status(403).json({ code:'INSTITUTION_REQUIRED', error:'Join your institution before opening the workspace.' });
    }
    req.user = { id, email, role, name, department, institution_id };
    next();
  } catch (error) {
    logger.error('Auth middleware error:', error);
    return res.status(500).json({ error: 'Authentication failed.' });
  }
};

/**
 * Optional auth — sets req.user if token is present, but doesn't block.
 */
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  return verifyToken(req, res, next);
};

module.exports = { verifyToken, optionalAuth };
