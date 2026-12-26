const crypto = require('crypto');
const { rateLimit } = require('express-rate-limit');
const { body, param, validationResult } = require('express-validator');

const VALID_CATEGORIES = ['Hand Bags', 'Carry Bags', 'Lunch Bags', 'Large Carry Bags'];

/**
 * Recursively remove keys starting with '$' or containing '.' to prevent MongoDB operator injection.
 */
function stripDangerousKeys(value) {
  if (Array.isArray(value)) {
    return value.map(stripDangerousKeys);
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = stripDangerousKeys(val);
    }
    return clean;
  }
  return value;
}

exports.sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = stripDangerousKeys(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const cleanedQuery = stripDangerousKeys(req.query);
    for (const key of Object.keys(req.query)) {
      if (!(key in cleanedQuery)) {
        delete req.query[key];
      } else {
        req.query[key] = cleanedQuery[key];
      }
    }
  }
  if (req.params && typeof req.params === 'object') {
    const cleanedParams = stripDangerousKeys(req.params);
    for (const key of Object.keys(req.params)) {
      req.params[key] = cleanedParams[key];
    }
  }
  next();
};

exports.escapeRegex = (value = '') => {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/**
 * Issue a double-submit CSRF token cookie readable by same-origin JS.
 */
exports.issueCsrfToken = (req, res) => {
  const existing = req.cookies?.kshoni_csrf;
  const token = existing || crypto.randomBytes(32).toString('hex');

  res.cookie('kshoni_csrf', token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000
  });

  return token;
};

/**
 * Enforce double-submit CSRF token on state-changing requests authenticated via cookies.
 */
exports.csrfProtection = (req, res, next) => {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    return next();
  }

  // Enforce CSRF whenever cookie-based auth is active on the request
  if (!req.cookies?.kshoni_token) {
    return next();
  }

  const cookieToken = req.cookies?.kshoni_csrf;
  const headerToken = req.headers['x-csrf-token'];

  if (!cookieToken || !headerToken || typeof headerToken !== 'string') {
    return res.status(403).json({
      success: false,
      message: 'CSRF validation failed. Please refresh and try again.'
    });
  }

  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({
      success: false,
      message: 'Invalid CSRF token.'
    });
  }

  return next();
};

exports.authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please wait 15 minutes and try again.'
  }
});

exports.trackClickLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please slow down.'
  }
});

exports.validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const firstError = errors.array()[0];
    return res.status(400).json({
      success: false,
      message: firstError.msg,
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};

const safeHttpUrlRule = (field, label) =>
  body(field)
    .trim()
    .notEmpty()
    .withMessage(`${label} is required.`)
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage(`${label} must be a valid http:// or https:// URL.`);

exports.registerValidation = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters long.')
    .matches(/[A-Za-z]/)
    .withMessage('Password must contain at least one letter.')
    .matches(/[0-9]/)
    .withMessage('Password must contain at least one number.'),
  exports.validateRequest
];

exports.loginValidation = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required.'),
  exports.validateRequest
];

exports.profileValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail(),
  body('password')
    .optional({ values: 'falsy' })
    .isLength({ min: 8, max: 128 })
    .withMessage('New password must be at least 8 characters.')
    .matches(/[A-Za-z]/)
    .withMessage('New password must contain a letter.')
    .matches(/[0-9]/)
    .withMessage('New password must contain a number.'),
  exports.validateRequest
];

exports.productCreateValidation = [
  body('title')
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage('Product title must be between 3 and 120 characters.'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters.'),
  body('category')
    .isIn(VALID_CATEGORIES)
    .withMessage(`Category must be one of: ${VALID_CATEGORIES.join(', ')}`),
  body('price')
    .isFloat({ min: 1, max: 1000000 })
    .withMessage('Price must be a valid positive number.'),
  safeHttpUrlRule('imageUrl', 'Image URL'),
  safeHttpUrlRule('amazonUrl', 'Amazon URL'),
  body('badge')
    .optional()
    .trim()
    .isLength({ max: 40 })
    .withMessage('Badge cannot exceed 40 characters.'),
  body('isFeatured')
    .optional()
    .isBoolean()
    .withMessage('isFeatured must be a boolean.'),
  exports.validateRequest
];

exports.productUpdateValidation = [
  param('id').trim().notEmpty().withMessage('Product ID is required.'),
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage('Product title must be between 3 and 120 characters.'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters.'),
  body('category')
    .optional()
    .isIn(VALID_CATEGORIES)
    .withMessage(`Category must be one of: ${VALID_CATEGORIES.join(', ')}`),
  body('price')
    .optional()
    .isFloat({ min: 1, max: 1000000 })
    .withMessage('Price must be a valid positive number.'),
  body('imageUrl')
    .optional()
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Image URL must be a valid http:// or https:// URL.'),
  body('amazonUrl')
    .optional()
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Amazon URL must be a valid http:// or https:// URL.'),
  body('badge')
    .optional()
    .trim()
    .isLength({ max: 40 })
    .withMessage('Badge cannot exceed 40 characters.'),
  body('isFeatured')
    .optional()
    .isBoolean()
    .withMessage('isFeatured must be a boolean.'),
  exports.validateRequest
];

exports.roleUpdateValidation = [
  param('id').trim().notEmpty().withMessage('User ID is required.'),
  body('role')
    .isIn(['user', 'admin'])
    .withMessage('Role must be either user or admin.'),
  exports.validateRequest
];

exports.impersonationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many impersonation attempts. Please wait 15 minutes and try again.'
  }
});

exports.impersonateStartValidation = [
  body('targetUserId').trim().notEmpty().withMessage('Target customer ID is required.'),
  body('confirmed')
    .custom((val) => val === true)
    .withMessage('Explicit confirmation is required before starting impersonation.'),
  body('reason')
    .trim()
    .isLength({ min: 10, max: 500 })
    .withMessage('A mandatory impersonation reason (10 to 500 characters) is required.'),
  body('adminPassword')
    .notEmpty()
    .withMessage('Administrator password reauthentication is required.'),
  exports.validateRequest
];

exports.cartAddValidation = [
  body('productId').trim().notEmpty().withMessage('Product ID is required.'),
  body('quantity')
    .optional()
    .isInt({ min: 1, max: 99 })
    .withMessage('Quantity must be a whole number between 1 and 99.'),
  exports.validateRequest
];

exports.cartUpdateValidation = [
  param('productId').trim().notEmpty().withMessage('Product ID is required.'),
  body('quantity')
    .isInt({ min: 0, max: 99 })
    .withMessage('Quantity must be a whole number between 0 and 99.'),
  exports.validateRequest
];

exports.cartItemParamValidation = [
  param('productId').trim().notEmpty().withMessage('Product ID is required.'),
  exports.validateRequest
];
