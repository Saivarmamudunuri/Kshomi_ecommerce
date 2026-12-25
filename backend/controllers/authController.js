const User = require('../models/User');
const ImpersonationSession = require('../models/ImpersonationSession');
const {
  generateToken,
  setAuthCookie,
  clearAuthCookie,
  clearImpersonationCookie,
  recordAuditEvent,
  getClientIp
} = require('../middleware/auth');
const { issueCsrfToken } = require('../middleware/security');
const bcrypt = require('bcryptjs');

// @desc    Issue CSRF token cookie for browser client
// @route   GET /api/auth/csrf-token
// @access  Public
exports.getCsrfToken = (req, res) => {
  const csrfToken = issueCsrfToken(req, res);
  res.status(200).json({ success: true, csrfToken });
};

// @desc    Register a new customer user (role is strictly 'user')
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Enforce 'user' role regardless of client payload to prevent privilege escalation
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: 'user',
      favorites: [],
      wishlist: []
    });

    const token = generateToken(user._id, user.role);
    setAuthCookie(res, token);
    issueCsrfToken(req, res);

    res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        favorites: user.favorites,
        wishlist: user.wishlist,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to complete registration at this time.'
    });
  }
};

// @desc    Login user & set HttpOnly session cookie
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const token = generateToken(user._id, user.role);
    setAuthCookie(res, token);
    issueCsrfToken(req, res);

    const populatedUser = await User.findById(user._id)
      .populate('favorites')
      .populate('wishlist');

    res.status(200).json({
      success: true,
      message: 'Signed in successfully',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        favorites: populatedUser?.favorites || user.favorites,
        wishlist: populatedUser?.wishlist || user.wishlist,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to complete sign in at this time.'
    });
  }
};

// @desc    Logout user & clear HttpOnly cookies (also ends active impersonation cleanly)
// @route   POST /api/auth/logout
// @access  Public
exports.logout = async (req, res) => {
  try {
    if (req.impersonation?.isImpersonating && req.impersonationSession) {
      await ImpersonationSession.findByIdAndUpdate(req.impersonationSession._id, {
        status: 'ended',
        endedAt: new Date(),
        exitReason: 'admin_logout'
      });
      await recordAuditEvent({
        sessionId: req.impersonationSession._id,
        eventType: 'IMPERSONATION_EXITED',
        admin: req.actor,
        targetUser: req.impersonatedUser,
        reason: req.impersonationSession.reason,
        method: req.method,
        path: req.originalUrl,
        statusCode: 200,
        detail: 'Administrator signed out while impersonating customer.',
        ipAddress: getClientIp(req),
        exitReason: 'admin_logout'
      });
    }
  } catch (err) {
    console.error('Logout impersonation cleanup error:', err.message);
  }

  clearImpersonationCookie(res);
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    message: 'Signed out successfully'
  });
};

// @desc    Get current logged in user profile (or impersonated customer + impersonation metadata)
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('favorites')
      .populate('wishlist');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      impersonation: req.impersonation || null,
      impersonationExpired: Boolean(req.impersonationExpired),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        favorites: user.favorites || [],
        wishlist: user.wishlist || [],
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to load user profile.'
    });
  }
};

// @desc    Update profile details (never modifies role)
// @route   PUT /api/auth/profile
// @access  Private
exports.updateProfile = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (name) {
      user.name = name.trim();
    }

    if (email) {
      const normalizedEmail = email.toLowerCase().trim();
      if (normalizedEmail !== user.email) {
        const duplicate = await User.findOne({ email: normalizedEmail });
        if (duplicate) {
          return res.status(409).json({
            success: false,
            message: 'Another account already uses this email address.'
          });
        }
        user.email = normalizedEmail;
      }
    }

    if (password) {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        favorites: user.favorites,
        wishlist: user.wishlist,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to update profile.'
    });
  }
};
