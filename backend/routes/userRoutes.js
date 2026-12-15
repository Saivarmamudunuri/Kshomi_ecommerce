const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { protect, isAdmin } = require('../middleware/auth');

// All admin routes require authentication and admin role
router.use(protect);
router.use(isAdmin);

router.get('/analytics', userController.getAnalytics);
router.get('/users', userController.getAllUsers);
router.get('/users/:id/activity', userController.getUserActivity);
router.patch('/users/:id/role', userController.updateUserRole);

module.exports = router;
