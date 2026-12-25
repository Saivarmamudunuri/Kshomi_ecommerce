const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const {
  authRateLimiter,
  registerValidation,
  loginValidation,
  profileValidation
} = require('../middleware/security');

router.get('/csrf-token', authController.getCsrfToken);
router.post('/register', authRateLimiter, registerValidation, authController.register);
router.post('/login', authRateLimiter, loginValidation, authController.login);
router.post('/logout', authController.logout);
router.get('/me', protect, authController.getMe);
router.put('/profile', protect, profileValidation, authController.updateProfile);

module.exports = router;
