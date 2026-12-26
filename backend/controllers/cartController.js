const User = require('../models/User');
const Product = require('../models/Product');
const {
  MAX_CART_ITEM_QTY,
  normalizeId,
  isValidProductIdFormat,
  buildHydratedCart,
  sanitizeAndSaveUserCart
} = require('../utils/cartHelper');

// @desc    Get authenticated user's individual shopping cart
// @route   GET /api/cart
// @access  Private
exports.getCart = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const cart = await buildHydratedCart(user.cart || []);
    res.status(200).json({
      success: true,
      cart
    });
  } catch (err) {
    console.error('Get cart error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to load shopping bag.'
    });
  }
};

// @desc    Add a product (or increment its quantity) in the authenticated user's cart
// @route   POST /api/cart/items
// @access  Private
exports.addCartItem = async (req, res) => {
  try {
    const productId = String(req.body.productId || '').trim();
    const incrementBy = Math.max(1, Math.min(MAX_CART_ITEM_QTY, parseInt(req.body.quantity, 10) || 1));

    if (!isValidProductIdFormat(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID.'
      });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    const nextCart = Array.isArray(user.cart)
      ? user.cart.map((entry) => ({
          product: normalizeId(entry?.product),
          quantity: parseInt(entry?.quantity, 10) || 1,
          addedAt: entry?.addedAt || new Date()
        }))
      : [];

    const existingIdx = nextCart.findIndex((entry) => entry.product === productId);
    if (existingIdx >= 0) {
      nextCart[existingIdx].quantity = Math.min(
        MAX_CART_ITEM_QTY,
        nextCart[existingIdx].quantity + incrementBy
      );
    } else {
      nextCart.push({
        product: productId,
        quantity: incrementBy,
        addedAt: new Date()
      });
    }

    const cart = await sanitizeAndSaveUserCart(user._id, nextCart);
    res.status(200).json({
      success: true,
      message: `Added "${product.title}" to your shopping bag.`,
      cart
    });
  } catch (err) {
    console.error('Add cart item error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to update shopping bag.'
    });
  }
};

// @desc    Set exact quantity for a product in the authenticated user's cart (0 removes it)
// @route   PUT /api/cart/items/:productId
// @access  Private
exports.updateCartItemQuantity = async (req, res) => {
  try {
    const productId = String(req.params.productId || '').trim();
    const quantity = parseInt(req.body.quantity, 10);

    if (!isValidProductIdFormat(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID.'
      });
    }

    if (!Number.isFinite(quantity) || quantity < 0 || quantity > MAX_CART_ITEM_QTY) {
      return res.status(400).json({
        success: false,
        message: `Quantity must be a whole number between 0 and ${MAX_CART_ITEM_QTY}.`
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    if (quantity > 0) {
      const product = await Product.findById(productId);
      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'Product not found.'
        });
      }
    }

    const nextCart = Array.isArray(user.cart)
      ? user.cart.map((entry) => ({
          product: normalizeId(entry?.product),
          quantity: parseInt(entry?.quantity, 10) || 1,
          addedAt: entry?.addedAt || new Date()
        }))
      : [];

    const existingIdx = nextCart.findIndex((entry) => entry.product === productId);

    if (quantity === 0) {
      if (existingIdx >= 0) {
        nextCart.splice(existingIdx, 1);
      }
    } else if (existingIdx >= 0) {
      nextCart[existingIdx].quantity = quantity;
    } else {
      nextCart.push({
        product: productId,
        quantity,
        addedAt: new Date()
      });
    }

    const cart = await sanitizeAndSaveUserCart(user._id, nextCart);
    res.status(200).json({
      success: true,
      message: quantity === 0 ? 'Item removed from your shopping bag.' : 'Shopping bag updated.',
      cart
    });
  } catch (err) {
    console.error('Update cart item error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to update item quantity.'
    });
  }
};

// @desc    Remove a single product from the authenticated user's cart
// @route   DELETE /api/cart/items/:productId
// @access  Private
exports.removeCartItem = async (req, res) => {
  try {
    const productId = String(req.params.productId || '').trim();

    if (!isValidProductIdFormat(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID.'
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    const nextCart = (Array.isArray(user.cart) ? user.cart : []).filter(
      (entry) => normalizeId(entry?.product) !== productId
    );

    const cart = await sanitizeAndSaveUserCart(user._id, nextCart);
    res.status(200).json({
      success: true,
      message: 'Item removed from your shopping bag.',
      cart
    });
  } catch (err) {
    console.error('Remove cart item error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to remove item from shopping bag.'
    });
  }
};

// @desc    Clear the authenticated user's shopping cart
// @route   DELETE /api/cart
// @access  Private
exports.clearCart = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    const cart = await sanitizeAndSaveUserCart(user._id, []);
    res.status(200).json({
      success: true,
      message: 'Shopping bag cleared.',
      cart
    });
  } catch (err) {
    console.error('Clear cart error:', err);
    res.status(500).json({
      success: false,
      message: 'Unable to clear shopping bag.'
    });
  }
};
