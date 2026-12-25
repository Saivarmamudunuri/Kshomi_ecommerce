const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { protect, isAdmin, requireImpersonatingAdmin } = require('../middleware/auth');
const {
  roleUpdateValidation,
  impersonationRateLimiter,
  impersonateStartValidation
} = require('../middleware/security');

// Requires authenticated user (impersonation exit validates req.actor === admin)
router.use(protect);

// Exit impersonation must run before isAdmin because req.user is temporarily the customer
router.post('/impersonate/exit', requireImpersonatingAdmin, userController.exitImpersonation);

// All remaining admin routes require active non-impersonating admin role
router.use(isAdmin);

router.post(
  '/impersonate',
  impersonationRateLimiter,
  impersonateStartValidation,
  userController.startImpersonation
);
router.get('/impersonate/audit-logs', userController.getImpersonationAuditLogs);

router.get('/analytics', userController.getAnalytics);
router.get('/users', userController.getAllUsers);
router.get('/users/:id/activity', userController.getUserActivity);
router.patch('/users/:id/role', roleUpdateValidation, userController.updateUserRole);

module.exports = router;
