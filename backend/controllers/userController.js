const User = require('../models/User');
const Product = require('../models/Product');

// @desc    Get all registered users (Admin only)
// @route   GET /api/admin/users
// @access  Private/Admin
exports.getAllUsers = async (req, res) => {
  try {
    const { search } = req.query;
    const filter = {};

    if (search && search.trim() !== '') {
      const q = search.trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ];
    }

    const users = await User.find(filter).sort({ createdAt: -1 });

    const formattedUsers = users.map(u => {
      const plain = typeof u.toObject === 'function' ? u.toObject() : { ...u };
      delete plain.password;
      return {
        _id: plain._id,
        name: plain.name,
        email: plain.email,
        role: plain.role,
        createdAt: plain.createdAt,
        favoritesCount: Array.isArray(plain.favorites) ? plain.favorites.length : 0,
        wishlistCount: Array.isArray(plain.wishlist) ? plain.wishlist.length : 0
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
      message: err.message || 'Server error fetching user directory'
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

    res.status(200).json({
      success: true,
      user: {
        _id: plain._id,
        name: plain.name,
        email: plain.email,
        role: plain.role,
        createdAt: plain.createdAt,
        favorites: plain.favorites || [],
        wishlist: plain.wishlist || []
      }
    });
  } catch (err) {
    console.error('Error fetching user activity:', err);
    res.status(500).json({
      success: false,
      message: err.message || 'Server error fetching user activity'
    });
  }
};

// @desc    Update user role (Admin only)
// @route   PATCH /api/admin/users/:id/role
// @access  Private/Admin
exports.updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;

    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be either user or admin'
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
      message: err.message || 'Server error updating role'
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

    allProducts.forEach(p => {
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

    // Top Amazon Redirection sales
    const mostSales = [...allProducts]
      .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
      .slice(0, 6)
      .map(p => ({
        _id: p._id,
        title: p.title,
        category: p.category,
        price: p.price,
        imageUrl: p.imageUrl,
        salesCount: p.salesCount || 0,
        likesCount: p.likesCount || 0,
        amazonUrl: p.amazonUrl
      }));

    // Most Liked bags
    const mostLiked = [...allProducts]
      .sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0))
      .slice(0, 6)
      .map(p => ({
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
      message: err.message || 'Server error computing analytics'
    });
  }
};
