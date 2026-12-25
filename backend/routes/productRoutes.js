const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { protect, isAdmin, optionalAuth } = require('../middleware/auth');
const {
  trackClickLimiter,
  productCreateValidation,
  productUpdateValidation
} = require('../middleware/security');

// Public catalog routes (optionalAuth attaches user context for favorites/wishlist indicators)
router.get('/', optionalAuth, productController.getProducts);
router.get('/:id', optionalAuth, productController.getProductById);

// Public Amazon click tracking (rate limited)
router.post('/:id/track-click', trackClickLimiter, productController.trackAmazonClick);

// Protected user interactions (favorites & wishlist)
router.post('/:id/like', protect, productController.toggleFavorite);
router.post('/:id/wishlist', protect, productController.toggleWishlist);

// Admin-only CRUD operations with strict input validation
router.post('/', protect, isAdmin, productCreateValidation, productController.createProduct);
router.put('/:id', protect, isAdmin, productUpdateValidation, productController.updateProduct);
router.delete('/:id', protect, isAdmin, productController.deleteProduct);

module.exports = router;
