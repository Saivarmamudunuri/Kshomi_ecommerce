const Product = require('../models/Product');
const User = require('../models/User');

// @desc    Get all products with search, filter, and sorting
// @route   GET /api/products
// @access  Public (optionalAuth attaches user if signed in)
exports.getProducts = async (req, res) => {
  try {
    const { category, search, sort, featured } = req.query;

    const filter = {};

    // Category filter
    if (category && category !== 'All') {
      filter.category = category;
    }

    // Featured filter
    if (featured === 'true') {
      filter.isFeatured = true;
    }

    // Text search in title and description
    if (search && search.trim() !== '') {
      const cleanSearch = search.trim();
      filter.$or = [
        { title: { $regex: cleanSearch, $options: 'i' } },
        { description: { $regex: cleanSearch, $options: 'i' } }
      ];
    }

    // Determine sort order
    let sortObj = { createdAt: -1 }; // default newest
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

    // If user is logged in, attach isFavorited & isWishlisted status
    const userFavorites = req.user?.favorites?.map(f => (f._id || f).toString()) || [];
    const userWishlist = req.user?.wishlist?.map(w => (w._id || w).toString()) || [];

    const products = rawProducts.map(p => {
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
      message: err.message || 'Server error fetching products'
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

    const userFavorites = req.user?.favorites?.map(f => (f._id || f).toString()) || [];
    const userWishlist = req.user?.wishlist?.map(w => (w._id || w).toString()) || [];

    res.status(200).json({
      success: true,
      product: {
        ...plain,
        isFavorited: userFavorites.includes(idStr),
        isWishlisted: userWishlist.includes(idStr)
      }
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || 'Server error fetching product'
    });
  }
};

// @desc    Create a new product (Admin only)
// @route   POST /api/products
// @access  Private/Admin
exports.createProduct = async (req, res) => {
  try {
    const { title, description, category, price, imageUrl, amazonUrl, isFeatured, badge } = req.body;

    if (!title || !description || !category || price === undefined || !imageUrl || !amazonUrl) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields: title, description, category, price, imageUrl, and amazonUrl.'
      });
    }

    const validCategories = ['Hand Bags', 'Carry Bags', 'Lunch Bags', 'Large Carry Bags'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `Category must be one of: ${validCategories.join(', ')}`
      });
    }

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
      message: err.message || 'Server error creating product'
    });
  }
};

// @desc    Update product (Admin only)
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

    const updates = { ...req.body };
    if (updates.price !== undefined) updates.price = Number(updates.price);
    if (updates.isFeatured !== undefined) updates.isFeatured = Boolean(updates.isFeatured);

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
      message: err.message || 'Server error updating product'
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
      message: err.message || 'Server error deleting product'
    });
  }
};

// @desc    Track Amazon purchase click & increment salesCount
// @route   POST /api/products/:id/track-click
// @access  Public
exports.trackAmazonClick = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Increment salesCount metric
    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      { $inc: { salesCount: 1 } },
      { returnDocument: 'after' }
    );

    res.status(200).json({
      success: true,
      message: 'Amazon redirection click recorded',
      salesCount: updated ? updated.salesCount : (product.salesCount + 1),
      amazonUrl: product.amazonUrl
    });
  } catch (err) {
    console.error('Track click error:', err);
    res.status(500).json({
      success: false,
      message: err.message || 'Server error tracking click'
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
    const alreadyFavorited = user.favorites.some(f => (f._id || f).toString() === prodIdStr);

    let isFavoritedNow = false;
    let likesDelta = 0;

    if (alreadyFavorited) {
      // Remove from favorites
      await User.findByIdAndUpdate(user._id, {
        $pull: { favorites: productId }
      });
      likesDelta = -1;
      isFavoritedNow = false;
    } else {
      // Add to favorites
      await User.findByIdAndUpdate(user._id, {
        $addToSet: { favorites: productId }
      });
      likesDelta = 1;
      isFavoritedNow = true;
    }

    // Update product likesCount (ensure not negative)
    const newLikes = Math.max(0, (product.likesCount || 0) + likesDelta);
    await Product.findByIdAndUpdate(productId, { likesCount: newLikes });

    // Refresh user to get updated count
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
      message: err.message || 'Server error toggling favorite'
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
    const alreadyWishlisted = user.wishlist.some(w => (w._id || w).toString() === prodIdStr);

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
      message: err.message || 'Server error toggling wishlist'
    });
  }
};
