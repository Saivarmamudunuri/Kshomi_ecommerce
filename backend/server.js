const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const morgan = require('morgan');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { connectDB, getDBStatus } = require('./config/db');
const seedDatabase = require('./utils/seeder');
const { sanitizeRequest, csrfProtection } = require('./middleware/security');
const { impersonationPolicyMiddleware } = require('./middleware/auth');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const userRoutes = require('./routes/userRoutes');
const cartRoutes = require('./routes/cartRoutes');

function createApp() {
  const app = express();
  const FRONTEND_DIST_DIR = path.join(__dirname, '..', 'frontend', 'dist');

  // Security headers via Helmet
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"]
        }
      }
    })
  );

  // Restricted CORS with credentials enabled for HttpOnly cookies
  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173,http://localhost:5000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS policy'));
      },
      credentials: true
    })
  );

  // Body & cookie parsing with strict payload size limits
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));

  // Sanitize input against NoSQL operator injection
  app.use(sanitizeRequest);

  if (process.env.NODE_ENV !== 'production') {
    app.use(morgan('dev'));
  }

  // API Status & System Info (never expose DB URI or internal secrets)
  app.get('/api/status', (req, res) => {
    const dbStatus = getDBStatus();
    res.status(200).json({
      success: true,
      name: 'Kshoni Eco-Friendly Bags API',
      version: '2.0.0',
      db: {
        isConnected: dbStatus.isConnected,
        mode: dbStatus.mode
      },
      timestamp: new Date().toISOString()
    });
  });

  // CSRF double-submit verification for cookie-authenticated API mutations
  app.use('/api', csrfProtection);

  // Enforce dual-session impersonation policy, read-only guards, and audit logging
  app.use('/api', impersonationPolicyMiddleware);

  // Mount API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/admin', userRoutes);

  // Serve built React frontend assets (allowing .gemini parent directory)
  if (fs.existsSync(FRONTEND_DIST_DIR)) {
    app.use(express.static(FRONTEND_DIST_DIR, { dotfiles: 'allow' }));
  }

  // SPA fallback for React Router routes (/admin, /login, /register, etc.)
  app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ success: false, message: 'API endpoint not found' });
    }
    const indexHtml = path.join(FRONTEND_DIST_DIR, 'index.html');
    if (fs.existsSync(indexHtml)) {
      return res.sendFile(indexHtml, { dotfiles: 'allow' });
    }
    return res.status(503).send('Frontend build not found. Run "npm run build:frontend" first.');
  });

  // Centralized Error Handler (safe client error messages)
  app.use((err, req, res, next) => {
    console.error('[Server Error]', err);
    if (err.message === 'Not allowed by CORS policy') {
      return res.status(403).json({ success: false, message: 'Origin not permitted by CORS policy.' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ success: false, message: 'Request payload too large.' });
    }
    res.status(err.status || 500).json({
      success: false,
      message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error'
    });
  });

  return app;
}

// Boot Server when run directly
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  const startServer = async () => {
    try {
      await connectDB();
      await seedDatabase();
      const app = createApp();

      const server = app.listen(PORT, () => {
        console.log(`=================================================`);
        console.log(`  🌿 KSHONI ECO-LUXURY SERVER RUNNING`);
        console.log(`  Port:      http://localhost:${PORT}`);
        console.log(`  Admin UI:  http://localhost:${PORT}/admin`);
        console.log(`  Database:  ${getDBStatus().mode}`);
        console.log(`=================================================`);
      });

      server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
          console.error(
            `[Server Error] Port ${PORT} is already in use. Stop the existing process on port ${PORT} or change PORT in backend/.env.`
          );
          process.exit(1);
        }
        throw err;
      });
    } catch (err) {
      console.error('Fatal initialization error:', err);
      process.exit(1);
    }
  };

  startServer();
}

module.exports = { createApp };
