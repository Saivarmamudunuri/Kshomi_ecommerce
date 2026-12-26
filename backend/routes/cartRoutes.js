const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const { protect } = require('../middleware/auth');
const {
  cartAddValidation,
  cartUpdateValidation,
  cartItemParamValidation
} = require('../middleware/security');

// All cart operations are strictly scoped to the authenticated user (req.user._id)
router.use(protect);

router.get('/', cartController.getCart);
router.post('/items', cartAddValidation, cartController.addCartItem);
router.put('/items/:productId', cartUpdateValidation, cartController.updateCartItemQuantity);
router.delete('/items/:productId', cartItemParamValidation, cartController.removeCartItem);
router.delete('/', cartController.clearCart);

module.exports = router;
