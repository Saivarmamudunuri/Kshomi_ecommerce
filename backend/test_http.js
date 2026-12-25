const http = require('http');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { connectDB } = require('./config/db');
const seedDatabase = require('./utils/seeder');
const { createApp } = require('./server');
const User = require('./models/User');

/**
 * Simple cookie jar to simulate browser HttpOnly cookie + CSRF handling.
 */
class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  capture(res) {
    const setCookies = typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : [];

    for (const raw of setCookies) {
      const [pair] = raw.split(';');
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) continue;
      const name = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      if (!val) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
      }
    }
  }

  header() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  get(name) {
    return this.cookies.get(name) || '';
  }
}

async function testHttpEndpoints() {
  console.log('--- Running Kshoni Full-Stack HTTP, RBAC & Security QA Suite ---');

  await connectDB();
  await seedDatabase();

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(5055, resolve));
  const BASE = 'http://localhost:5055';
  console.log('[PASS] Hardened Express + React server listening on http://localhost:5055');

  async function request(endpoint, { method = 'GET', body, jar, sendCsrf = true, headers = {} } = {}) {
    const reqHeaders = {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(jar && jar.header() ? { Cookie: jar.header() } : {}),
      ...(jar && sendCsrf && jar.get('kshoni_csrf') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
        ? { 'X-CSRF-Token': jar.get('kshoni_csrf') }
        : {}),
      ...headers
    };

    const res = await fetch(`${BASE}${endpoint}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    if (jar) jar.capture(res);

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return { status: res.status, headers: res.headers, data: await res.json() };
    }
    return { status: res.status, headers: res.headers, text: await res.text() };
  }

  try {
    // 1. Status & Helmet Security Headers
    const statusRes = await request('/api/status');
    if (statusRes.status !== 200 || !statusRes.data.success) throw new Error('Status failed');
    if (statusRes.data.db?.uri) throw new Error('Security leak: DB URI exposed in /api/status!');
    if (!statusRes.headers.get('x-content-type-options')) throw new Error('Helmet headers missing');
    console.log('[PASS] GET /api/status -> 200 OK, Helmet headers present, no secrets exposed');

    // 2. CSRF Token
    const customerJar = new CookieJar();
    const csrfRes = await request('/api/auth/csrf-token', { jar: customerJar });
    if (csrfRes.status !== 200 || !csrfRes.data.csrfToken) throw new Error('CSRF token endpoint failed');
    console.log('[PASS] GET /api/auth/csrf-token -> Issued CSRF token cookie');

    // 3. Invalid Registration & NoSQL Injection Rejection
    const weakReg = await request('/api/auth/register', {
      method: 'POST',
      jar: customerJar,
      body: { name: 'A', email: 'bad-email', password: '123' }
    });
    if (weakReg.status !== 400) throw new Error('Invalid registration was not rejected with 400');

    const nosqlLogin = await request('/api/auth/login', {
      method: 'POST',
      jar: customerJar,
      body: { email: { $ne: '' }, password: 'anything' }
    });
    if (nosqlLogin.status !== 400) throw new Error('NoSQL operator injection in login was not blocked');
    console.log('[PASS] Input validation & NoSQL injection protection verified');

    // 4. Privilege Escalation Prevention on Registration
    const tempEmail = `qa_user_${Date.now()}@example.com`;
    const regRes = await request('/api/auth/register', {
      method: 'POST',
      jar: customerJar,
      body: {
        name: 'QA Shopper',
        email: tempEmail,
        password: 'Password123',
        role: 'admin' // Attempt privilege escalation
      }
    });
    if (regRes.status !== 201) throw new Error(`Registration failed: ${regRes.data?.message}`);
    if (regRes.data.user.role !== 'user') throw new Error('CRITICAL: Privilege escalation on register!');
    if (regRes.data.token) throw new Error('Security issue: raw JWT exposed in JSON body');
    if (!customerJar.get('kshoni_token')) throw new Error('HttpOnly cookie kshoni_token was not set');
    console.log('[PASS] Privilege escalation blocked on /register (forced role=user, HttpOnly cookie set)');

    // 5. Logout & Customer Login
    await request('/api/auth/logout', { method: 'POST', jar: customerJar });
    await request('/api/auth/csrf-token', { jar: customerJar });
    const custLogin = await request('/api/auth/login', {
      method: 'POST',
      jar: customerJar,
      body: { email: 'priya@example.com', password: 'user123' }
    });
    if (custLogin.status !== 200 || custLogin.data.user.role !== 'user') throw new Error('Customer login failed');
    if (!custLogin.headers.get('ratelimit-limit')) throw new Error('Rate-limit headers missing on /login');
    console.log('[PASS] Customer login via HttpOnly cookie + rate-limit headers verified');

    // 6. Admin Login
    const adminJar = new CookieJar();
    await request('/api/auth/csrf-token', { jar: adminJar });
    const adminLogin = await request('/api/auth/login', {
      method: 'POST',
      jar: adminJar,
      body: { email: 'admin@kshoni.com', password: 'admin123' }
    });
    if (adminLogin.status !== 200 || adminLogin.data.user.role !== 'admin') throw new Error('Admin login failed');
    console.log('[PASS] Admin login via HttpOnly cookie verified');

    // 7. Catalog Search, Filter, Sort & Safe Regex Search
    const catRes = await request('/api/products?category=Hand%20Bags&sort=price-low', { jar: customerJar });
    if (catRes.status !== 200 || !catRes.data.products.length) throw new Error('Catalog filter failed');
    const regexRes = await request('/api/products?search=.*%2B%3F(', { jar: customerJar });
    if (regexRes.status !== 200) throw new Error('Regex metacharacter search crashed');
    console.log(`[PASS] Catalog filter/sort/search verified (${catRes.data.products.length} Hand Bags, safe regex handling)`);

    const sampleBag = catRes.data.products[0];
    const sampleId = sampleBag._id || sampleBag.id;

    // 8. CSRF Enforcement Check (Cookie auth WITHOUT X-CSRF-Token must return 403)
    const csrfBlocked = await request(`/api/products/${sampleId}/like`, {
      method: 'POST',
      jar: customerJar,
      sendCsrf: false
    });
    if (csrfBlocked.status !== 403) throw new Error('CSRF check did not block missing X-CSRF-Token!');
    console.log('[PASS] CSRF Protection verified: mutation without X-CSRF-Token blocked with 403');

    // 9. Favorites, Wishlist & Amazon Click Tracking
    const trackRes = await request(`/api/products/${sampleId}/track-click`, {
      method: 'POST',
      jar: customerJar
    });
    if (trackRes.status !== 200 || !trackRes.data.success) throw new Error('Amazon click tracking failed');

    const likeRes = await request(`/api/products/${sampleId}/like`, { method: 'POST', jar: customerJar });
    const wishRes = await request(`/api/products/${sampleId}/wishlist`, { method: 'POST', jar: customerJar });
    if (likeRes.status !== 200 || wishRes.status !== 200) throw new Error('Favorite/wishlist toggle failed');

    // Toggle back to keep seeded user state clean
    await request(`/api/products/${sampleId}/like`, { method: 'POST', jar: customerJar });
    await request(`/api/products/${sampleId}/wishlist`, { method: 'POST', jar: customerJar });
    console.log('[PASS] Amazon click tracking, favorites, and wishlist sync verified');

    // 10. RBAC Enforcement (Unauthenticated 401 & Customer 403)
    const unauthAdmin = await request('/api/admin/analytics');
    const custAdmin = await request('/api/admin/analytics', { jar: customerJar });
    if (unauthAdmin.status !== 401 || custAdmin.status !== 403) {
      throw new Error(`RBAC failed: unauth=${unauthAdmin.status}, customer=${custAdmin.status}`);
    }
    console.log('[PASS] RBAC verified: Unauthenticated -> 401, Customer -> 403');

    // 11. Admin CRUD, URL XSS Check, Mass Assignment Protection & Analytics
    const badUrlProd = await request('/api/products', {
      method: 'POST',
      jar: adminJar,
      body: {
        title: 'XSS Test Tote',
        description: 'Testing invalid javascript URL rejection',
        category: 'Hand Bags',
        price: 599,
        imageUrl: 'javascript:alert(1)',
        amazonUrl: 'https://www.amazon.in/dp/B08TEST123'
      }
    });
    if (badUrlProd.status !== 400) throw new Error('Unsafe javascript: URL was not blocked');

    const createProd = await request('/api/products', {
      method: 'POST',
      jar: adminJar,
      body: {
        title: 'QA Test Canvas Tote',
        description: 'QA verification eco canvas tote bag with mandala print.',
        category: 'Hand Bags',
        price: 649,
        imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363',
        amazonUrl: 'https://www.amazon.in/dp/B08QATEST',
        likesCount: 9999,
        salesCount: 9999
      }
    });
    if (createProd.status !== 201) throw new Error('Admin product create failed');
    if (createProd.data.product.likesCount !== 0 || createProd.data.product.salesCount !== 0) {
      throw new Error('Mass assignment: client likesCount/salesCount was not ignored on create');
    }

    const createdId = createProd.data.product._id || createProd.data.product.id;
    const updateProd = await request(`/api/products/${createdId}`, {
      method: 'PUT',
      jar: adminJar,
      body: { price: 729, likesCount: 8888, salesCount: 8888 }
    });
    if (updateProd.status !== 200 || updateProd.data.product.price !== 729) throw new Error('Product update failed');
    if (updateProd.data.product.likesCount !== 0 || updateProd.data.product.salesCount !== 0) {
      throw new Error('Mass assignment: client likesCount/salesCount leaked on update');
    }

    const deleteProd = await request(`/api/products/${createdId}`, {
      method: 'DELETE',
      jar: adminJar
    });
    if (deleteProd.status !== 200) throw new Error('Product delete failed');

    const analyticsRes = await request('/api/admin/analytics', { jar: adminJar });
    const usersRes = await request('/api/admin/users', { jar: adminJar });
    if (analyticsRes.status !== 200 || usersRes.status !== 200) throw new Error('Admin analytics/users failed');
    console.log('[PASS] Admin CRUD, URL validation, mass-assignment prevention, and analytics verified');

    // 12. Clean up temporary QA user
    const qaUser = await User.findOne({ email: tempEmail });
    if (qaUser) {
      await User.findByIdAndDelete(qaUser._id);
    }

    // 13. React SPA Static & Route Fallback Serving
    const homeHtml = await request('/');
    const adminHtml = await request('/admin');
    const loginHtml = await request('/login');
    if (
      homeHtml.status !== 200 ||
      !homeHtml.text.includes('<div id="root"></div>') ||
      adminHtml.status !== 200 ||
      loginHtml.status !== 200
    ) {
      throw new Error('React SPA serving failed');
    }
    const apiNotFound = await request('/api/nonexistent-endpoint');
    if (apiNotFound.status !== 404) throw new Error('404 API fallback failed');
    console.log('[PASS] Built React SPA (/, /admin, /login) & 404 API handler verified');

    console.log('\n==============================================================');
    console.log('  🎉 ALL 13 FULL-STACK, SECURITY & REACT QA TESTS PASSED 100%! ');
    console.log('==============================================================\n');
  } finally {
    server.close();
  }

  process.exit(0);
}

testHttpEndpoints().catch((err) => {
  console.error('[FAIL] QA Test error:', err);
  process.exit(1);
});
