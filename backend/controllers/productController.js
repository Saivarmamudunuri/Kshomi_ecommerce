const Product = require('../models/Product');
const User = require('../models/User');
const { escapeRegex } = require('../middleware/security');

const VALID_CATEGORIES = ['Hand Bags', 'Carry Bags', 'Lunch Bags', 'Large Carry Bags'];

// @desc    Get all products with search, filter, and sorting
// @route   GET /api/products
// @access  Public (optionalAuth attaches user if signed in)
exports.getProducts = async (req, res) => {
  try {
    const { category, search, sort, featured } = req.query;

    const filter = {};

    if (category && category !== 'All' && VALID_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    if (featured === 'true') {
      filter.isFeatured = true;
    }

    if (typeof search === 'string' && search.trim() !== '') {
      const safeSearch = escapeRegex(search.trim().slice(0, 80));
      filter.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    let sortObj = { createdAt: -1 };
    if (sort === 'price-low') {
      sortObj = { price: 1 };
    } else if (sort === 'price-high') {
      sortObj = { price: -1 };
    } else if (sort === 'popular') {
      sortObj = { salesCount: -1, likesCount: -1 };
    } else if (sort === 'likes') {
      sortObj = { likesCount: -1 };
    } else if (sort === 'newest') {
      sortObj = { createdAt: -1 };
    }

    const rawProducts = await Product.find(filter).sort(sortObj);

    const userFavorites = req.user?.favorites?.map((f) => (f._id || f).toString()) || [];
    const userWishlist = req.user?.wishlist?.map((w) => (w._id || w).toString()) || [];

    const products = rawProducts.map((p) => {
      const plain = typeof p.toObject === 'function' ? p.toObject() : { ...p };
      const idStr = plain._id.toString();
      return {
        ...plain,
        isFavorited: userFavorites.includes(idStr),
        isWishlisted: userWishlist.includes(idStr)
      };
    });

    res.status(200).json({
      success: true,
      count: products.length,
      products
    });
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch products.'
    });
  }
};

// @desc    Get single product by ID
// @route   GET /api/products/:id
// @access  Public
exports.getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const plain = typeof product.toObject === 'function' ? product.toObject() : { ...product };
    const idStr = plain._id.toString();

    const userFavorites = req.user?.favorites?.map((f) => (f._id || f).toString()) || [];
    const userWishlist = req.user?.wishlist?.map((w) => (w._id || w).toString()) || [];

    res.status(200).json({
      success: true,
      product: {
        ...plain,
        isFavorited: userFavorites.includes(idStr),
        isWishlisted: userWishlist.includes(idStr)
      }
    });
  } catch (err) {
    console.error('Error fetching product:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch product.'
    });
  }
};

// @desc    Create a new product (Admin only)
// @route   POST /api/products
// @access  Private/Admin
exports.createProduct = async (req, res) => {
  try {
    const { title, description, category, price, imageUrl, amazonUrl, isFeatured, badge } = req.body;

    // Server initializes likesCount and salesCount to 0 regardless of payload
    const product = await Product.create({
      title: title.trim(),
      description: description.trim(),
      category,
      price: Number(price),
      imageUrl: imageUrl.trim(),
      amazonUrl: amazonUrl.trim(),
      isFeatured: Boolean(isFeatured),
      badge: badge ? badge.trim() : '',
      likesCount: 0,
      salesCount: 0
    });

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product
    });
  } catch (err) {
    console.error('Create product error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to create product.'
    });
  }
};

// @desc    Update product (Admin only - whitelisted fields only)
// @route   PUT /api/products/:id
// @access  Private/Admin
exports.updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Strict allowlist prevents tampering with likesCount, salesCount, _id, or createdAt
    const updates = {};
    if (req.body.title !== undefined) updates.title = String(req.body.title).trim();
    if (req.body.description !== undefined) updates.description = String(req.body.description).trim();
    if (req.body.category !== undefined) updates.category = req.body.category;
    if (req.body.price !== undefined) updates.price = Number(req.body.price);
    if (req.body.imageUrl !== undefined) updates.imageUrl = String(req.body.imageUrl).trim();
    if (req.body.amazonUrl !== undefined) updates.amazonUrl = String(req.body.amazonUrl).trim();
    if (req.body.isFeatured !== undefined) updates.isFeatured = Boolean(req.body.isFeatured);
    if (req.body.badge !== undefined) updates.badge = String(req.body.badge).trim();

    const updatedProduct = await Product.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: 'after',
      runValidators: true
    });

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      product: updatedProduct
    });
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to update product.'
    });
  }
};

// @desc    Delete product (Admin only)
// @route   DELETE /api/products/:id
// @access  Private/Admin
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    await Product.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully',
      productId: req.params.id
    });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to delete product.'
    });
  }
};

// @desc    Track Amazon purchase click & increment salesCount
// @route   POST /api/products/:id/track-click
// @access  Public (rate-limited)
exports.trackAmazonClick = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      { $inc: { salesCount: 1 } },
      { returnDocument: 'after' }
    );

    res.status(200).json({
      success: true,
      message: 'Amazon redirection click recorded',
      salesCount: updated ? updated.salesCount : product.salesCount + 1,
      amazonUrl: product.amazonUrl
    });
  } catch (err) {
    console.error('Track click error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to record click.'
    });
  }
};

// @desc    Toggle product favorite for logged in user (syncs with likesCount)
// @route   POST /api/products/:id/like
// @access  Private
exports.toggleFavorite = async (req, res) => {
  try {
    const productId = req.params.id;
    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const user = await User.findById(req.user._id);
    const prodIdStr = productId.toString();
    const alreadyFavorited = user.favorites.some((f) => (f._id || f).toString() === prodIdStr);

    let isFavoritedNow = false;
    let likesDelta = 0;

    if (alreadyFavorited) {
      await User.findByIdAndUpdate(user._id, {
        $pull: { favorites: productId }
      });
      likesDelta = -1;
      isFavoritedNow = false;
    } else {
      await User.findByIdAndUpdate(user._id, {
        $addToSet: { favorites: productId }
      });
      likesDelta = 1;
      isFavoritedNow = true;
    }

    const newLikes = Math.max(0, (product.likesCount || 0) + likesDelta);
    await Product.findByIdAndUpdate(productId, { likesCount: newLikes });

    const updatedUser = await User.findById(user._id);

    res.status(200).json({
      success: true,
      isFavorited: isFavoritedNow,
      likesCount: newLikes,
      favoritesCount: updatedUser.favorites.length,
      message: isFavoritedNow ? 'Added to your favorites' : 'Removed from your favorites'
    });
  } catch (err) {
    console.error('Toggle favorite error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to update favorite.'
    });
  }
};

// @desc    Toggle wishlist item for logged in user
// @route   POST /api/products/:id/wishlist
// @access  Private
exports.toggleWishlist = async (req, res) => {
  try {
    const productId = req.params.id;
    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const user = await User.findById(req.user._id);
    const prodIdStr = productId.toString();
    const alreadyWishlisted = user.wishlist.some((w) => (w._id || w).toString() === prodIdStr);

    let isWishlistedNow = false;

    if (alreadyWishlisted) {
      await User.findByIdAndUpdate(user._id, {
        $pull: { wishlist: productId }
      });
      isWishlistedNow = false;
    } else {
      await User.findByIdAndUpdate(user._id, {
        $addToSet: { wishlist: productId }
      });
      isWishlistedNow = true;
    }

    const updatedUser = await User.findById(user._id);

    res.status(200).json({
      success: true,
      isWishlisted: isWishlistedNow,
      wishlistCount: updatedUser.wishlist.length,
      message: isWishlistedNow ? 'Added to your wishlist' : 'Removed from your wishlist'
    });
  } catch (err) {
    console.error('Toggle wishlist error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to update wishlist.'
    });
  }
};
