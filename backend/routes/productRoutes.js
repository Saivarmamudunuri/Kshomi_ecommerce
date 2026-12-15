const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { protect, isAdmin, optionalAuth } = require('../middleware/auth');

// Public catalog routes (optionalAuth attaches user context for favorites/wishlist indicators)
router.get('/', optionalAuth, productController.getProducts);
router.get('/:id', optionalAuth, productController.getProductById);

// Public Amazon click tracking
router.post('/:id/track-click', productController.trackAmazonClick);

// Protected user interactions (favorites & wishlist)
router.post('/:id/like', protect, productController.toggleFavorite);
router.post('/:id/wishlist', protect, productController.toggleWishlist);

// Admin-only CRUD operations
router.post('/', protect, isAdmin, productController.createProduct);
router.put('/:id', protect, isAdmin, productController.updateProduct);
router.delete('/:id', protect, isAdmin, productController.deleteProduct);

module.exports = router;
