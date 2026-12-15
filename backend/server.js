const express = require('express');
const cors = require('cors');
const path = require('path');
const morgan = require('morgan');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { connectDB, getDBStatus } = require('./config/db');
const seedDatabase = require('./utils/seeder');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const userRoutes = require('./routes/userRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Serve Static Frontend Assets (allowing .gemini parent folder)
app.use(express.static(FRONTEND_DIR, { dotfiles: 'allow' }));

// API Status & System Info
app.get('/api/status', (req, res) => {
  res.status(200).json({
    success: true,
    name: 'Kshoni Eco-Friendly Bags API',
    version: '1.0.0',
    db: getDBStatus(),
    whatsappSupport: process.env.WHATSAPP_PHONE || '919494241460',
    timestamp: new Date().toISOString()
  });
});

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/admin', userRoutes);

// Direct Route for Admin Dashboard
app.get('/admin', (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'admin.html'), { dotfiles: 'allow' });
});

// Fallback for SPA routing if needed
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, message: 'API endpoint not found' });
  }
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'), { dotfiles: 'allow' });
});

// Central Error Handler
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error'
  });
});

// Boot Server
const startServer = async () => {
  try {
    await connectDB();
    await seedDatabase();

    app.listen(PORT, () => {
      console.log(`=================================================`);
      console.log(`  🌿 KSHONI ECO-LUXURY E-COMMERCE SERVER RUNNING`);
      console.log(`  Port:      http://localhost:${PORT}`);
      console.log(`  Admin UI:  http://localhost:${PORT}/admin`);
      console.log(`  Database:  ${getDBStatus().mode}`);
      console.log(`=================================================`);
    });
  } catch (err) {
    console.error('Fatal initialization error:', err);
    process.exit(1);
  }
};

startServer();
