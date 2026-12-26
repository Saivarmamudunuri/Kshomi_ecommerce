const crypto = require('crypto');
const User = require('../models/User');
const Product = require('../models/Product');
const ImpersonationSession = require('../models/ImpersonationSession');
const ImpersonationAuditLog = require('../models/ImpersonationAuditLog');
const {
  IMPERSONATION_TTL_MS,
  hashToken,
  getClientIp,
  generateImpersonationToken,
  setImpersonationCookie,
  clearImpersonationCookie,
  recordAuditEvent
} = require('../middleware/auth');
const { escapeRegex } = require('../middleware/security');
const { buildHydratedCart, countRawCartUnits } = require('../utils/cartHelper');

// @desc    Get all registered users (Admin only)
// @route   GET /api/admin/users
// @access  Private/Admin
exports.getAllUsers = async (req, res) => {
  try {
    const { search } = req.query;
    const filter = {};

    if (typeof search === 'string' && search.trim() !== '') {
      const q = escapeRegex(search.trim().slice(0, 80));
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ];
    }

    const users = await User.find(filter).sort({ createdAt: -1 });

    const formattedUsers = users.map((u) => {
      const plain = typeof u.toObject === 'function' ? u.toObject() : { ...u };
      delete plain.password;
      return {
        _id: plain._id,
        name: plain.name,
        email: plain.email,
        role: plain.role,
        createdAt: plain.createdAt,
        favoritesCount: Array.isArray(plain.favorites) ? plain.favorites.length : 0,
        wishlistCount: Array.isArray(plain.wishlist) ? plain.wishlist.length : 0,
        cartCount: countRawCartUnits(plain.cart)
      };
    });

    res.status(200).json({
      success: true,
      count: formattedUsers.length,
      users: formattedUsers
    });
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch user directory.'
    });
  }
};

// @desc    Get user activity summary (Admin only)
// @route   GET /api/admin/users/:id/activity
// @access  Private/Admin
exports.getUserActivity = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('favorites')
      .populate('wishlist');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const plain = typeof user.toObject === 'function' ? user.toObject() : { ...user };
    delete plain.password;
    const cart = await buildHydratedCart(plain.cart || []);

    res.status(200).json({
      success: true,
      user: {
        _id: plain._id,
        name: plain.name,
        email: plain.email,
        role: plain.role,
        createdAt: plain.createdAt,
        favorites: plain.favorites || [],
        wishlist: plain.wishlist || [],
        cart
      }
    });
  } catch (err) {
    console.error('Error fetching user activity:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch user activity.'
    });
  }
};

// @desc    Update user role (Admin only)
// @route   PATCH /api/admin/users/:id/role
// @access  Private/Admin
exports.updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;

    if (req.params.id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Administrators cannot modify their own role.'
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.role = role;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User role updated to ${role}`,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    console.error('Error updating role:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to update user role.'
    });
  }
};

// @desc    Get dashboard analytics & performance tracking (Admin only)
// @route   GET /api/admin/analytics
// @access  Private/Admin
exports.getAnalytics = async (req, res) => {
  try {
    const allProducts = await Product.find({});
    const totalUsers = await User.countDocuments({});

    const totalProducts = allProducts.length;
    let totalClicks = 0;
    let totalLikes = 0;

    const categoryStats = {
      'Hand Bags': { count: 0, clicks: 0, likes: 0 },
      'Carry Bags': { count: 0, clicks: 0, likes: 0 },
      'Lunch Bags': { count: 0, clicks: 0, likes: 0 },
      'Large Carry Bags': { count: 0, clicks: 0, likes: 0 }
    };

    allProducts.forEach((p) => {
      const sales = Number(p.salesCount) || 0;
      const likes = Number(p.likesCount) || 0;
      totalClicks += sales;
      totalLikes += likes;

      if (categoryStats[p.category]) {
        categoryStats[p.category].count += 1;
        categoryStats[p.category].clicks += sales;
        categoryStats[p.category].likes += likes;
      }
    });

    const mostSales = [...allProducts]
      .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
      .slice(0, 6)
      .map((p) => ({
        _id: p._id,
        title: p.title,
        category: p.category,
        price: p.price,
        imageUrl: p.imageUrl,
        salesCount: p.salesCount || 0,
        likesCount: p.likesCount || 0,
        amazonUrl: p.amazonUrl
      }));

    const mostLiked = [...allProducts]
      .sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0))
      .slice(0, 6)
      .map((p) => ({
        _id: p._id,
        title: p.title,
        category: p.category,
        price: p.price,
        imageUrl: p.imageUrl,
        likesCount: p.likesCount || 0,
        salesCount: p.salesCount || 0
      }));

    res.status(200).json({
      success: true,
      analytics: {
        overview: {
          totalProducts,
          totalUsers,
          totalClicks,
          totalLikes,
          avgClicksPerProduct: totalProducts > 0 ? (totalClicks / totalProducts).toFixed(1) : 0
        },
        mostSales,
        mostLiked,
        categoryStats
      }
    });
  } catch (err) {
    console.error('Error calculating analytics:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to compute analytics.'
    });
  }
};

// @desc    Start short-lived, read-only admin impersonation of a customer
// @route   POST /api/admin/impersonate
// @access  Private/Admin (requires password reauthentication)
exports.startImpersonation = async (req, res) => {
  try {
    if (req.impersonation?.isImpersonating) {
      return res.status(403).json({
        success: false,
        message: 'Nested impersonation is not permitted. Exit the current session first.'
      });
    }

    const { targetUserId, reason, adminPassword } = req.body;
    const adminUser = await User.findById(req.user._id);

    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Administrator privileges required.'
      });
    }

    // Require admin password reauthentication
    const passwordValid = await adminUser.matchPassword(adminPassword);
    if (!passwordValid) {
      return res.status(401).json({
        success: false,
        message: 'Administrator reauthentication failed. Incorrect password.'
      });
    }

    if (targetUserId.toString() === adminUser._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot impersonate your own administrator account.'
      });
    }

    const targetUser = await User.findById(targetUserId)
      .populate('favorites')
      .populate('wishlist');

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Target customer account not found.'
      });
    }

    // Strictly forbid impersonating another administrator
    if (targetUser.role !== 'user') {
      return res.status(403).json({
        success: false,
        message: 'Security policy forbids impersonating administrator accounts.'
      });
    }

    // Close any prior active impersonation session for this admin
    await ImpersonationSession.updateMany(
      { adminId: adminUser._id, status: 'active' },
      { status: 'ended', endedAt: new Date(), exitReason: 'superseded' }
    );

    const nonce = crypto.randomBytes(32).toString('hex');
    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + IMPERSONATION_TTL_MS);
    const cleanReason = reason.trim();
    const ipAddress = getClientIp(req);

    const session = await ImpersonationSession.create({
      adminId: adminUser._id,
      targetUserId: targetUser._id,
      tokenHash: hashToken(nonce),
      reason: cleanReason,
      readOnly: true,
      status: 'active',
      ipAddress,
      userAgent: String(req.headers['user-agent'] || '').slice(0, 250),
      startedAt,
      expiresAt
    });

    await recordAuditEvent({
      sessionId: session._id,
      eventType: 'IMPERSONATION_STARTED',
      admin: adminUser,
      targetUser,
      reason: cleanReason,
      method: req.method,
      path: req.originalUrl,
      statusCode: 200,
      detail: 'Read-only customer impersonation session started (15-minute TTL).',
      ipAddress
    });

    const impJwt = generateImpersonationToken({
      sessionId: session._id,
      adminId: adminUser._id,
      targetUserId: targetUser._id,
      nonce
    });
    setImpersonationCookie(res, impJwt);

    res.status(200).json({
      success: true,
      message: `Now viewing storefront as ${targetUser.name} (Read-Only).`,
      impersonation: {
        isImpersonating: true,
        sessionId: session._id,
        readOnly: true,
        admin: {
          _id: adminUser._id,
          name: adminUser.name,
          email: adminUser.email
        },
        targetUser: {
          _id: targetUser._id,
          name: targetUser.name,
          email: targetUser.email,
          role: targetUser.role
        },
        reason: cleanReason,
        startedAt,
        expiresAt
      },
      user: {
        _id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        role: targetUser.role,
        favorites: targetUser.favorites || [],
        wishlist: targetUser.wishlist || [],
        createdAt: targetUser.createdAt
      }
    });
  } catch (err) {
    console.error('Start impersonation error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to start impersonation session.'
    });
  }
};

// @desc    Exit active impersonation session and restore original admin session
// @route   POST /api/admin/impersonate/exit
// @access  Private (must hold valid admin actor + impersonation session)
exports.exitImpersonation = async (req, res) => {
  try {
    const adminUser = req.actor;
    const targetUser = req.impersonatedUser;
    const session = req.impersonationSession;
    const exitReason =
      typeof req.body?.exitReason === 'string' && req.body.exitReason.trim()
        ? req.body.exitReason.trim().slice(0, 120)
        : 'manual_exit';

    await ImpersonationSession.findByIdAndUpdate(session._id, {
      status: 'ended',
      endedAt: new Date(),
      exitReason
    });

    await recordAuditEvent({
      sessionId: session._id,
      eventType: 'IMPERSONATION_EXITED',
      admin: adminUser,
      targetUser,
      reason: session.reason,
      method: req.method,
      path: req.originalUrl,
      statusCode: 200,
      detail: 'Administrator exited impersonation and restored admin session.',
      ipAddress: getClientIp(req),
      exitReason
    });

    clearImpersonationCookie(res);

    const freshAdmin = await User.findById(adminUser._id)
      .populate('favorites')
      .populate('wishlist');

    res.status(200).json({
      success: true,
      message: 'Exited impersonation. Administrator session restored.',
      impersonation: null,
      user: {
        _id: freshAdmin._id,
        name: freshAdmin.name,
        email: freshAdmin.email,
        role: freshAdmin.role,
        favorites: freshAdmin.favorites || [],
        wishlist: freshAdmin.wishlist || [],
        createdAt: freshAdmin.createdAt
      }
    });
  } catch (err) {
    console.error('Exit impersonation error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to exit impersonation cleanly.'
    });
  }
};

// @desc    Retrieve append-only impersonation audit log entries (Admin only)
// @route   GET /api/admin/impersonate/audit-logs
// @access  Private/Admin
exports.getImpersonationAuditLogs = async (req, res) => {
  try {
    const logs = await ImpersonationAuditLog.find({})
      .sort({ createdAt: -1 })
      .limit(100);

    res.status(200).json({
      success: true,
      count: logs.length,
      logs
    });
  } catch (err) {
    console.error('Audit logs fetch error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to load impersonation audit logs.'
    });
  }
};
