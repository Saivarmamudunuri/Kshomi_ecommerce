const http = require('http');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { connectDB } = require('./config/db');
const seedDatabase = require('./utils/seeder');
const { createApp } = require('./server');
const User = require('./models/User');
const Product = require('./models/Product');

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  capture(res) {
    const setCookies =
      typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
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

async function runCartTests() {
  console.log('--- Running Kshoni Per-User Shopping Cart QA Suite ---');

  await connectDB();
  await seedDatabase();

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(5057, resolve));
  const BASE = 'http://localhost:5057';

  async function request(endpoint, { method = 'GET', body, jar, sendCsrf = true } = {}) {
    const reqHeaders = {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(jar && jar.header() ? { Cookie: jar.header() } : {}),
      ...(jar && sendCsrf && jar.get('kshoni_csrf') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
        ? { 'X-CSRF-Token': jar.get('kshoni_csrf') }
        : {})
    };

    const res = await fetch(`${BASE}${endpoint}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    if (jar) jar.capture(res);
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : null;
    return { status: res.status, data };
  }

  const tempEmail = `cart_qa_${Date.now()}@example.com`;
  let tempUserId = null;

  try {
    const products = await Product.find({});
    if (products.length < 2) throw new Error('Need at least 2 seeded products for cart tests');
    const bagA = products[0];
    const bagB = products[1];
    const bagAId = String(bagA._id);
    const bagBId = String(bagB._id);

    // 1. Unauthenticated cart access rejected with 401
    const unauthGet = await request('/api/cart');
    if (unauthGet.status !== 401) throw new Error(`Expected 401 for unauthenticated cart GET, got ${unauthGet.status}`);
    console.log('[PASS] Unauthenticated /api/cart rejected with 401');

    // 2. Log in as Customer 1 (Priya) and create isolated Customer 2
    const priyaJar = new CookieJar();
    await request('/api/auth/csrf-token', { jar: priyaJar });
    const priyaLogin = await request('/api/auth/login', {
      method: 'POST',
      jar: priyaJar,
      body: { email: 'priya@example.com', password: 'user123' }
    });
    if (priyaLogin.status !== 200) throw new Error('Priya login failed');

    const user2Jar = new CookieJar();
    await request('/api/auth/csrf-token', { jar: user2Jar });
    const user2Reg = await request('/api/auth/register', {
      method: 'POST',
      jar: user2Jar,
      body: { name: 'Cart QA User', email: tempEmail, password: 'Password123' }
    });
    if (user2Reg.status !== 201) throw new Error('Temp user registration failed');
    tempUserId = user2Reg.data.user._id;

    // 3. Add item with spoofed client price -> server must compute authoritative price
    await request('/api/cart', { method: 'DELETE', jar: priyaJar });
    const addPriya = await request('/api/cart/items', {
      method: 'POST',
      jar: priyaJar,
      body: { productId: bagAId, quantity: 1, price: 1 }
    });
    if (addPriya.status !== 200) throw new Error(`Priya add failed: ${addPriya.data?.message}`);
    if (addPriya.data.cart.items[0].price !== Number(bagA.price)) {
      throw new Error('Server trusted client-supplied price!');
    }
    if (addPriya.data.cart.itemCount !== 1) throw new Error('Expected itemCount=1');

    // Increment via PUT
    const incPriya = await request(`/api/cart/items/${bagAId}`, {
      method: 'PUT',
      jar: priyaJar,
      body: { quantity: 3 }
    });
    if (incPriya.status !== 200 || incPriya.data.cart.itemCount !== 3) {
      throw new Error('Expected quantity update to 3');
    }
    if (incPriya.data.cart.subtotal !== Number(bagA.price) * 3) {
      throw new Error('Server subtotal mismatch after increment');
    }
    console.log('[PASS] Add, server-computed pricing, and quantity increment verified');

    // 4. Add a different item to User 2 and verify strict per-user isolation
    const addUser2 = await request('/api/cart/items', {
      method: 'POST',
      jar: user2Jar,
      body: { productId: bagBId, quantity: 2 }
    });
    if (addUser2.status !== 200 || addUser2.data.cart.itemCount !== 2) {
      throw new Error('User 2 add cart item failed');
    }

    const getPriya = await request('/api/cart', { jar: priyaJar });
    const getUser2 = await request('/api/cart', { jar: user2Jar });
    if (
      getPriya.data.cart.items.length !== 1 ||
      getPriya.data.cart.items[0]._id !== bagAId ||
      getPriya.data.cart.itemCount !== 3
    ) {
      throw new Error('Priya cart polluted by User 2!');
    }
    if (
      getUser2.data.cart.items.length !== 1 ||
      getUser2.data.cart.items[0]._id !== bagBId ||
      getUser2.data.cart.itemCount !== 2
    ) {
      throw new Error('User 2 cart polluted by Priya!');
    }
    console.log('[PASS] Strict per-user cart isolation verified (Priya=3x BagA, User2=2x BagB)');

    // 5. Validation & CSRF protection
    const noCsrf = await request(`/api/cart/items/${bagAId}`, {
      method: 'PUT',
      jar: priyaJar,
      sendCsrf: false,
      body: { quantity: 1 }
    });
    if (noCsrf.status !== 403) throw new Error('CSRF check missing on cart update');

    const badQty = await request(`/api/cart/items/${bagAId}`, {
      method: 'PUT',
      jar: priyaJar,
      body: { quantity: 150 }
    });
    if (badQty.status !== 400) throw new Error('Expected 400 for quantity > 99');
    console.log('[PASS] CSRF and quantity bounds (0..99) validation verified');

    // 6. Admin can inspect each user's cart individually & impersonation is read-only
    const adminJar = new CookieJar();
    await request('/api/auth/csrf-token', { jar: adminJar });
    const adminLogin = await request('/api/auth/login', {
      method: 'POST',
      jar: adminJar,
      body: { email: 'admin@kshoni.com', password: 'admin123' }
    });
    if (adminLogin.status !== 200) throw new Error('Admin login failed');

    const usersList = await request('/api/admin/users', { jar: adminJar });
    const priyaRow = usersList.data.users.find((u) => u.email === 'priya@example.com');
    const user2Row = usersList.data.users.find((u) => u.email === tempEmail);
    if (priyaRow.cartCount !== 3 || user2Row.cartCount !== 2) {
      throw new Error(`Admin cartCount mismatch: priya=${priyaRow.cartCount}, user2=${user2Row.cartCount}`);
    }

    const priyaActivity = await request(`/api/admin/users/${priyaRow._id}/activity`, { jar: adminJar });
    if (priyaActivity.data.user.cart?.itemCount !== 3) {
      throw new Error('Admin activity modal missing customer cart');
    }

    const startImp = await request('/api/admin/impersonate', {
      method: 'POST',
      jar: adminJar,
      body: {
        targetUserId: priyaRow._id,
        reason: 'Verifying customer shopping bag quantity sync',
        adminPassword: 'admin123',
        confirmed: true
      }
    });
    if (startImp.status !== 200) throw new Error('Failed to start impersonation for cart check');

    const impCartGet = await request('/api/cart', { jar: adminJar });
    if (impCartGet.status !== 200 || impCartGet.data.cart.itemCount !== 3) {
      throw new Error('Impersonating admin could not read target customer cart');
    }
    const impCartWrite = await request(`/api/cart/items/${bagAId}`, {
      method: 'PUT',
      jar: adminJar,
      body: { quantity: 1 }
    });
    if (impCartWrite.status !== 403) {
      throw new Error('Impersonating admin was allowed to mutate customer cart!');
    }
    await request('/api/admin/impersonate/exit', { method: 'POST', jar: adminJar, body: { exitReason: 'manual_exit' } });
    console.log('[PASS] Admin individual cart tracking & read-only impersonation cart enforcement verified');

    // 7. Decrement to 0 removes item cleanly
    const decToTwo = await request(`/api/cart/items/${bagAId}`, {
      method: 'PUT',
      jar: priyaJar,
      body: { quantity: 2 }
    });
    const decToZero = await request(`/api/cart/items/${bagAId}`, {
      method: 'PUT',
      jar: priyaJar,
      body: { quantity: 0 }
    });
    if (decToTwo.data.cart.itemCount !== 2 || decToZero.data.cart.itemCount !== 0) {
      throw new Error('Decrement or removal at quantity 0 failed');
    }
    console.log('[PASS] Decrement and removal at quantity 0 verified');
    console.log('\n==============================================================');
    console.log('  ALL 7 PER-USER SHOPPING CART QA TESTS PASSED 100%!');
    console.log('==============================================================\n');
  } finally {
    if (tempUserId) {
      await User.findByIdAndDelete(tempUserId);
    }
    server.close();
  }

  process.exit(0);
}

runCartTests().catch((err) => {
  console.error('[FAIL] Cart QA error:', err);
  process.exit(1);
});
