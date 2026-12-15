const express = require('express');
const http = require('http');

async function testHttpEndpoints() {
  console.log('--- Running Kshoni Full HTTP Integration Test Suite ---');

  // Launch express app from server module
  const cors = require('cors');
  const path = require('path');
  require('dotenv').config({ path: path.join(__dirname, '.env') });
  const { connectDB } = require('./config/db');
  const seedDatabase = require('./utils/seeder');

  const authRoutes = require('./routes/authRoutes');
  const productRoutes = require('./routes/productRoutes');
  const userRoutes = require('./routes/userRoutes');

  await connectDB();
  await seedDatabase();

  const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(express.static(FRONTEND_DIR, { dotfiles: 'allow' }));

  app.get('/api/status', (req, res) => res.json({ success: true, name: 'Kshoni API' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/admin', userRoutes);
  app.get('/admin', (req, res) => res.sendFile(path.join(FRONTEND_DIR, 'admin.html'), { dotfiles: 'allow' }));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ success: false, message: 'Not found' });
    }
    res.sendFile(path.join(FRONTEND_DIR, 'index.html'), { dotfiles: 'allow' });
  });

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(5055, resolve));
  console.log('[PASS] Test server listening on http://localhost:5055');

  const BASE = 'http://localhost:5055';

  // Helper fetch
  async function api(path, opts = {}) {
    const res = await fetch(`${BASE}${path}`, opts);
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return { status: res.status, data: await res.json() };
    }
    return { status: res.status, text: await res.text() };
  }

  // 1. Health/Status Check
  const statusRes = await api('/api/status');
  if (statusRes.status !== 200 || !statusRes.data.success) throw new Error('Status failed');
  console.log('[PASS] GET /api/status -> 200 OK');

  // 2. Customer Login
  const userLogin = await api('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'priya@example.com', password: 'user123' })
  });
  if (userLogin.status !== 200 || !userLogin.data.token) throw new Error('Customer login failed');
  const userToken = userLogin.data.token;
  console.log(`[PASS] Customer login successful: ${userLogin.data.user.name} (Role: ${userLogin.data.user.role})`);

  // 3. Admin Login
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@kshoni.com', password: 'admin123' })
  });
  if (adminLogin.status !== 200 || !adminLogin.data.token) throw new Error('Admin login failed');
  const adminToken = adminLogin.data.token;
  console.log(`[PASS] Admin login successful: ${adminLogin.data.user.name} (Role: ${adminLogin.data.user.role})`);

  // 4. Products Catalog with Category & Search Filtering
  const catalog = await api('/api/products?category=Hand%20Bags');
  if (catalog.status !== 200 || !Array.isArray(catalog.data.products)) throw new Error('Catalog failed');
  console.log(`[PASS] GET /api/products?category=Hand Bags -> Found ${catalog.data.products.length} hand bags`);

  const sampleBag = catalog.data.products[0];
  const sampleId = sampleBag._id || sampleBag.id;

  // 5. Amazon Purchase Click Tracking
  const trackRes = await api(`/api/products/${sampleId}/track-click`, { method: 'POST' });
  if (trackRes.status !== 200 || !trackRes.data.success) throw new Error('Click tracking failed');
  console.log(`[PASS] POST /api/products/:id/track-click -> Sales count updated to ${trackRes.data.salesCount}`);

  // 6. User Toggle Favorite
  const likeRes = await api(`/api/products/${sampleId}/like`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${userToken}` }
  });
  if (likeRes.status !== 200) throw new Error('Like toggle failed');
  console.log(`[PASS] POST /api/products/:id/like -> isFavorited: ${likeRes.data.isFavorited}, likesCount: ${likeRes.data.likesCount}`);

  // 7. Get Customer Profile with Populated Favorites
  const meRes = await api('/api/auth/me', {
    headers: { 'Authorization': `Bearer ${userToken}` }
  });
  if (meRes.status !== 200 || !meRes.data.user) throw new Error('Profile fetch failed');
  console.log(`[PASS] GET /api/auth/me -> Successfully populated ${meRes.data.user.favorites.length} favorite(s)`);

  // 8. Admin Analytics
  const analyticsRes = await api('/api/admin/analytics', {
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  if (analyticsRes.status !== 200 || !analyticsRes.data.analytics) throw new Error('Analytics failed');
  console.log(`[PASS] GET /api/admin/analytics -> Overview: ${analyticsRes.data.analytics.overview.totalProducts} products, ${analyticsRes.data.analytics.overview.totalClicks} clicks`);
  console.log(`       Most sales leader: "${analyticsRes.data.analytics.mostSales[0]?.title}" (${analyticsRes.data.analytics.mostSales[0]?.salesCount} clicks)`);

  // 9. Admin User Management Directory
  const usersRes = await api('/api/admin/users', {
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  if (usersRes.status !== 200 || !Array.isArray(usersRes.data.users)) throw new Error('Users fetch failed');
  console.log(`[PASS] GET /api/admin/users -> Listed ${usersRes.data.users.length} registered users`);

  // 10. Role Guard Check: Ensure regular customer CANNOT access /api/admin/analytics
  const forbiddenRes = await api('/api/admin/analytics', {
    headers: { 'Authorization': `Bearer ${userToken}` }
  });
  if (forbiddenRes.status !== 403) throw new Error('RBAC security bypass detected!');
  console.log(`[PASS] RBAC Security Guard: Customer accessing /api/admin correctly blocked with 403 Forbidden.`);

  // 11. Storefront & Admin HTML Serving
  const homeHtml = await api('/');
  if (homeHtml.status !== 200 || !homeHtml.text.includes('KSHONI')) throw new Error('Home HTML serving failed');
  console.log('[PASS] GET / -> Successfully served Storefront HTML');

  const adminHtml = await api('/admin');
  if (adminHtml.status !== 200 || !adminHtml.text.includes('ADMIN')) throw new Error('Admin HTML serving failed');
  console.log('[PASS] GET /admin -> Successfully served Admin Dashboard HTML');

  server.close();
  console.log('\n======================================================');
  console.log('  🎉 ALL 11 HTTP & RBAC INTEGRATION TESTS PASSED 100%! ');
  console.log('======================================================\n');
  process.exit(0);
}

testHttpEndpoints().catch(err => {
  console.error('[FAIL] HTTP test error:', err);
  process.exit(1);
});
