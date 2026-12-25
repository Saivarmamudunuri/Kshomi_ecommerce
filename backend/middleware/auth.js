const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ImpersonationSession = require('../models/ImpersonationSession');
const ImpersonationAuditLog = require('../models/ImpersonationAuditLog');

const IMPERSONATION_TTL_MS = 15 * 60 * 1000; // 15 minutes

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('FATAL: JWT_SECRET environment variable is not configured.');
  }
  return secret;
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function extractToken(req) {
  if (req.cookies?.kshoni_token) {
    return req.cookies.kshoni_token;
  }
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return req.headers.authorization.split(' ')[1];
  }
  if (req.headers['x-auth-token']) {
    return req.headers['x-auth-token'];
  }
  return null;
}

exports.IMPERSONATION_TTL_MS = IMPERSONATION_TTL_MS;
exports.hashToken = hashToken;
exports.getClientIp = getClientIp;

exports.setAuthCookie = (res, token) => {
  res.cookie('kshoni_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
};

exports.clearAuthCookie = (res) => {
  res.clearCookie('kshoni_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/'
  });
};

exports.setImpersonationCookie = (res, token) => {
  res.cookie('kshoni_impersonation', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: IMPERSONATION_TTL_MS
  });
};

exports.clearImpersonationCookie = (res) => {
  res.clearCookie('kshoni_impersonation', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/'
  });
};

exports.generateImpersonationToken = ({ sessionId, adminId, targetUserId, nonce }) => {
  return jwt.sign(
    {
      type: 'impersonation',
      sessionId: sessionId.toString(),
      adminId: adminId.toString(),
      targetUserId: targetUserId.toString(),
      nonce
    },
    getJwtSecret(),
    { expiresIn: '15m' }
  );
};

async function recordAuditEvent({
  sessionId,
  eventType,
  admin,
  targetUser,
  reason,
  method = '',
  path = '',
  statusCode = 200,
  detail = '',
  ipAddress = '',
  exitReason = null
}) {
  try {
    await ImpersonationAuditLog.create({
      sessionId,
      eventType,
      adminId: admin._id,
      adminEmail: admin.email,
      adminName: admin.name,
      targetUserId: targetUser._id,
      targetUserEmail: targetUser.email,
      targetUserName: targetUser.name,
      reason,
      method,
      path,
      statusCode,
      detail,
      ipAddress,
      exitReason
    });
  } catch (err) {
    console.error('[ImpersonationAuditLog Error]', err.message);
  }
}

exports.recordAuditEvent = recordAuditEvent;

/**
 * Middleware mounted on /api that resolves active impersonation sessions,
 * separates req.actor (admin) from req.impersonatedUser (customer),
 * enforces default read-only restrictions, and writes append-only audit events.
 */
exports.impersonationPolicyMiddleware = async (req, res, next) => {
  const impCookie = req.cookies?.kshoni_impersonation;
  if (!impCookie) {
    return next();
  }

  const primaryToken = extractToken(req);
  if (!primaryToken) {
    exports.clearImpersonationCookie(res);
    return next();
  }

  let primaryUser = null;
  try {
    const decodedPrimary = jwt.verify(primaryToken, getJwtSecret());
    primaryUser = await User.findById(decodedPrimary.id);
  } catch {
    exports.clearImpersonationCookie(res);
    return next();
  }

  if (!primaryUser || primaryUser.role !== 'admin') {
    exports.clearImpersonationCookie(res);
    return res.status(403).json({
      success: false,
      message: 'Impersonation session invalid for current account.'
    });
  }

  let decodedImp;
  try {
    decodedImp = jwt.verify(impCookie, getJwtSecret());
  } catch {
    exports.clearImpersonationCookie(res);
    if (req.originalUrl.startsWith('/api/auth/me')) {
      req.impersonationExpired = true;
      return next();
    }
    return res.status(401).json({
      success: false,
      code: 'IMPERSONATION_EXPIRED',
      message: 'Impersonation session expired or invalid. Administrator session preserved.'
    });
  }

  if (
    decodedImp.type !== 'impersonation' ||
    decodedImp.adminId !== primaryUser._id.toString()
  ) {
    exports.clearImpersonationCookie(res);
    return res.status(401).json({
      success: false,
      code: 'IMPERSONATION_INVALID',
      message: 'Impersonation session mismatch.'
    });
  }

  const session = await ImpersonationSession.findById(decodedImp.sessionId);
  if (
    !session ||
    session.status !== 'active' ||
    session.tokenHash !== hashToken(decodedImp.nonce) ||
    session.adminId.toString() !== primaryUser._id.toString()
  ) {
    exports.clearImpersonationCookie(res);
    if (req.originalUrl.startsWith('/api/auth/me')) {
      req.impersonationExpired = true;
      return next();
    }
    return res.status(401).json({
      success: false,
      code: 'IMPERSONATION_INVALID',
      message: 'Impersonation session is no longer active.'
    });
  }

  const targetUser = await User.findById(session.targetUserId);
  if (!targetUser || targetUser.role !== 'user') {
    await ImpersonationSession.findByIdAndUpdate(session._id, {
      status: 'ended',
      endedAt: new Date(),
      exitReason: 'target_invalid'
    });
    exports.clearImpersonationCookie(res);
    return res.status(403).json({
      success: false,
      message: 'Impersonation target is invalid or no longer a customer.'
    });
  }

  // Enforce server-side TTL expiration
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    await ImpersonationSession.findByIdAndUpdate(session._id, {
      status: 'expired',
      endedAt: new Date(),
      exitReason: 'session_expired'
    });
    await recordAuditEvent({
      sessionId: session._id,
      eventType: 'IMPERSONATION_EXPIRED',
      admin: primaryUser,
      targetUser,
      reason: session.reason,
      method: req.method,
      path: req.originalUrl,
      statusCode: 401,
      detail: 'Impersonation session reached 15-minute expiration limit.',
      ipAddress: getClientIp(req),
      exitReason: 'session_expired'
    });
    exports.clearImpersonationCookie(res);

    if (req.originalUrl.startsWith('/api/auth/me')) {
      req.impersonationExpired = true;
      return next();
    }
    return res.status(401).json({
      success: false,
      code: 'IMPERSONATION_EXPIRED',
      message: 'Impersonation session has expired. Your administrator session has been restored.'
    });
  }

  // Attach clearly separated actor vs impersonated customer identity
  req.actor = primaryUser;
  req.impersonatedUser = targetUser;
  req.impersonationSession = session;
  req.impersonation = {
    isImpersonating: true,
    sessionId: session._id,
    readOnly: Boolean(session.readOnly),
    admin: {
      _id: primaryUser._id,
      name: primaryUser.name,
      email: primaryUser.email
    },
    targetUser: {
      _id: targetUser._id,
      name: targetUser.name,
      email: targetUser.email,
      role: targetUser.role
    },
    reason: session.reason,
    startedAt: session.startedAt,
    expiresAt: session.expiresAt
  };

  const fullPath = req.originalUrl.split('?')[0];
  const isExitPath = fullPath === '/api/admin/impersonate/exit' && req.method === 'POST';
  const isLogoutPath = fullPath === '/api/auth/logout' && req.method === 'POST';
  const isCsrfPath = fullPath === '/api/auth/csrf-token' && req.method === 'GET';

  // Attach append-only audit logger on response finish (except exit/logout/csrf which log explicitly)
  if (!isExitPath && !isLogoutPath && !isCsrfPath) {
    res.on('finish', () => {
      const eventType =
        res.statusCode === 403 ? 'IMPERSONATION_BLOCKED_ACTION' : 'IMPERSONATION_ACTION';
      recordAuditEvent({
        sessionId: session._id,
        eventType,
        admin: primaryUser,
        targetUser,
        reason: session.reason,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        detail:
          eventType === 'IMPERSONATION_BLOCKED_ACTION'
            ? 'Blocked restricted or write action during read-only impersonation.'
            : 'Read-only view request while impersonating customer.',
        ipAddress: getClientIp(req)
      });
    });
  }

  // Enforce backend read-only mode & sensitive action blocking
  if (!isExitPath && !isLogoutPath && !isCsrfPath) {
    const isAdminEndpoint = fullPath.startsWith('/api/admin');
    const isSensitivePath = /\/(profile|password|role|payment|refund|security|delete|impersonate)/i.test(
      fullPath
    );
    const isWriteMethod = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());

    if (isAdminEndpoint) {
      return res.status(403).json({
        success: false,
        code: 'IMPERSONATION_READ_ONLY',
        message: 'Administrator endpoints are blocked while impersonating a customer. Exit impersonation first.'
      });
    }

    if (session.readOnly && (isWriteMethod || isSensitivePath)) {
      return res.status(403).json({
        success: false,
        code: 'IMPERSONATION_READ_ONLY',
        message: 'Impersonation sessions are read-only. Account changes, mutations, and sensitive actions are blocked.'
      });
    }
  }

  return next();
};

// Protect routes - requires valid JWT (HttpOnly cookie or Bearer header)
exports.protect = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please sign in.'
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const primaryUser = await User.findById(decoded.id);

    if (!primaryUser) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists.'
      });
    }

    if (req.impersonation?.isImpersonating && req.impersonatedUser) {
      req.actor = primaryUser;
      req.user = req.impersonatedUser;
    } else {
      req.actor = primaryUser;
      req.user = primaryUser;
    }

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.'
    });
  }
};

// Admin role guard - strictly blocks active impersonation sessions
exports.isAdmin = (req, res, next) => {
  if (req.impersonation?.isImpersonating) {
    return res.status(403).json({
      success: false,
      code: 'IMPERSONATION_READ_ONLY',
      message: 'Admin privileges are suspended during customer impersonation. Exit impersonation first.'
    });
  }
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied: Administrator privileges required.'
    });
  }
  next();
};

// Guard specifically for exiting impersonation: verifies the underlying actor is an admin
exports.requireImpersonatingAdmin = (req, res, next) => {
  if (!req.impersonation?.isImpersonating || !req.actor || req.actor.role !== 'admin') {
    return res.status(400).json({
      success: false,
      message: 'No active impersonation session found.'
    });
  }
  next();
};

// Optional auth - attaches req.user (or impersonated customer) if valid token is present
exports.optionalAuth = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const primaryUser = await User.findById(decoded.id);
    if (primaryUser) {
      if (req.impersonation?.isImpersonating && req.impersonatedUser) {
        req.actor = primaryUser;
        req.user = req.impersonatedUser;
      } else {
        req.actor = primaryUser;
        req.user = primaryUser;
      }
    }
  } catch {
    // Continue as guest
  }

  next();
};

// Helper to generate JWT token
exports.generateToken = (id, role) => {
  return jwt.sign({ id, role }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};
