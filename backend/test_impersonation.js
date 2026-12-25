const http = require('http');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { connectDB } = require('./config/db');
const seedDatabase = require('./utils/seeder');
const { createApp } = require('./server');
const User = require('./models/User');
const Product = require('./models/Product');
const ImpersonationSession = require('./models/ImpersonationSession');
const ImpersonationAuditLog = require('./models/ImpersonationAuditLog');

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

async function runImpersonationTests() {
  console.log('--- Running Kshoni Admin User Impersonation Security & Audit QA Suite ---');

  await connectDB();
  await seedDatabase();

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(5056, resolve));
  const BASE = 'http://localhost:5056';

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
    return { status: res.status, headers: res.headers, data };
  }

  try {
    const adminUser = await User.findOne({ email: 'admin@kshoni.com' });
    const customerUser = await User.findOne({ email: 'priya@example.com' });
    const products = await Product.find({});
    const sampleProductId = products[0]._id.toString();

    const customerJar = new CookieJar();
    await request('/api/auth/csrf-token', { jar: customerJar });
    await request('/api/auth/login', {
      method: 'POST',
      jar: customerJar,
      body: { email: 'priya@example.com', password: 'user123' }
    });

    const adminJar = new CookieJar();
    await request('/api/auth/csrf-token', { jar: adminJar });
    const adminLogin = await request('/api/auth/login', {
      method: 'POST',
      jar: adminJar,
      body: { email: 'admin@kshoni.com', password: 'admin123' }
    });
    if (adminLogin.status !== 200) throw new Error('Admin login failed');
    const originalAdminCookie = adminJar.get('kshoni_token');

    // 1. Authorization: Customer cannot start impersonation
    const custAttempt = await request('/api/admin/impersonate', {
      method: 'POST',
      jar: customerJar,
      body: {
        targetUserId: customerUser._id,
        reason: 'Customer attempting unauthorized impersonation',
        adminPassword: 'user123',
        confirmed: true
      }
    });
    if (custAttempt.status !== 403) throw new Error(`Expected 403 for customer impersonation, got ${custAttempt.status}`);
    console.log('[PASS] Customer impersonation attempt blocked with 403 Forbidden');

    // 2. Mandatory confirmation, reason, and admin password reauthentication
    const missingConfirm = await request('/api/admin/impersonate', {
      method: 'POST',
      jar: adminJar,
      body: {
        targetUserId: customerUser._id,
        reason: 'Testing confirmation validation',
        adminPassword: 'admin123',
        confirmed: false
      }
    });
    if (missingConfirm.status !== 400) throw new Error('Missing confirmation must fail with 400');

    const badPass = await request('/api/admin/impersonate', {
      method: 'POST',
      jar: adminJar,
      body: {
        targetUserId: customerUser._id,
        reason: 'Investigating customer favorites display issue',
        adminPassword: 'wrong_password',
        confirmed: true
      }
    });
    if (badPass.status !== 401) throw new Error('Wrong admin reauth password must fail with 401');

    const selfTarget = await request('/api/admin/impersonate', {
      method: 'POST',
      jar: adminJar,
      body: {
        targetUserId: adminUser._id,
        reason: 'Attempting to impersonate own admin account',
        adminPassword: 'admin123',
        confirmed: true
      }
    });
    if (selfTarget.status !== 400 && selfTarget.status !== 403) {
      throw new Error('Self/admin impersonation must be rejected');
    }
    console.log('[PASS] Mandatory confirmation, reason, admin password reauth, and admin-target guard verified');

    // 3. Start valid impersonation session
    const startRes = await request('/api/admin/impersonate', {
      method: 'POST',
      jar: adminJar,
      body: {
        targetUserId: customerUser._id,
        reason: 'Verifying customer wishlist sync for ticket #204',
        adminPassword: 'admin123',
        confirmed: true
      }
    });
    if (startRes.status !== 200 || !startRes.data.impersonation?.isImpersonating) {
      throw new Error(`Impersonation start failed: ${startRes.data?.message}`);
    }
    if (!adminJar.get('kshoni_impersonation')) {
      throw new Error('Separate HttpOnly kshoni_impersonation cookie was not issued');
    }
    if (adminJar.get('kshoni_token') !== originalAdminCookie) {
      throw new Error('Original admin session cookie was overwritten!');
    }
    if (startRes.data.user?.password || startRes.data.token) {
      throw new Error('Sensitive credentials/tokens leaked in impersonation response');
    }
    console.log('[PASS] Dual-cookie impersonation started; original admin cookie preserved untouched');

    // 4. Identity separation on /api/auth/me and read-only GET catalog
    const meRes = await request('/api/auth/me', { jar: adminJar });
    if (
      meRes.status !== 200 ||
      meRes.data.user.email !== 'priya@example.com' ||
      meRes.data.impersonation?.admin?.email !== 'admin@kshoni.com'
    ) {
      throw new Error('Actor vs impersonated customer identity separation failed on /api/auth/me');
    }

    const catalogRes = await request('/api/products', { jar: adminJar });
    if (catalogRes.status !== 200) throw new Error('Read-only catalog GET failed during impersonation');
    console.log('[PASS] Identity separation & read-only GET access verified');

    // 5. Block admin endpoints, nested impersonation, and all sensitive mutations
    const blockedAdmin = await request('/api/admin/analytics', { jar: adminJar });
    const blockedUsers = await request('/api/admin/users', { jar: adminJar });
    const blockedNested = await request('/api/admin/impersonate', {
      method: 'POST',
      jar: adminJar,
      body: {
        targetUserId: customerUser._id,
        reason: 'Nested impersonation test attempt',
        adminPassword: 'admin123',
        confirmed: true
      }
    });
    const blockedProfile = await request('/api/auth/profile', {
      method: 'PUT',
      jar: adminJar,
      body: { name: 'Hacked Name' }
    });
    const blockedLike = await request(`/api/products/${sampleProductId}/like`, {
      method: 'POST',
      jar: adminJar
    });
    const blockedTrack = await request(`/api/products/${sampleProductId}/track-click`, {
      method: 'POST',
      jar: adminJar
    });
    const blockedProdCreate = await request('/api/products', {
      method: 'POST',
      jar: adminJar,
      body: {
        title: 'Blocked Bag',
        description: 'Should not create during impersonation',
        category: 'Hand Bags',
        price: 500,
        imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363',
        amazonUrl: 'https://www.amazon.in/dp/B08TEST'
      }
    });

    const allBlocked = [
      blockedAdmin,
      blockedUsers,
      blockedNested,
      blockedProfile,
      blockedLike,
      blockedTrack,
      blockedProdCreate
    ];
    if (allBlocked.some((r) => r.status !== 403)) {
      throw new Error(`Expected all restricted actions to return 403, got: ${allBlocked.map((r) => r.status)}`);
    }
    console.log('[PASS] Read-only enforcement blocked admin APIs, nested impersonation, profile/password, likes & CRUD');

    // 6. CSRF required on exit, safe exit restores admin session
    const csrfBlockedExit = await request('/api/admin/impersonate/exit', {
      method: 'POST',
      jar: adminJar,
      sendCsrf: false
    });
    if (csrfBlockedExit.status !== 403) throw new Error('Exit without CSRF token was not blocked');

    const exitRes = await request('/api/admin/impersonate/exit', {
      method: 'POST',
      jar: adminJar,
      body: { exitReason: 'manual_exit' }
    });
    if (exitRes.status !== 200 || exitRes.data.user.email !== 'admin@kshoni.com') {
      throw new Error('Exit impersonation did not restore original admin user');
    }
    if (adminJar.get('kshoni_impersonation')) {
      throw new Error('Impersonation cookie was not cleared on exit');
    }

    const restoredAdminCheck = await request('/api/admin/analytics', { jar: adminJar });
    if (restoredAdminCheck.status !== 200) {
      throw new Error('Admin privileges not restored after exiting impersonation');
    }
    console.log('[PASS] Safe exit verified; CSRF enforced and original admin session restored seamlessly');

    // 7. Session expiration enforcement
    const startRes2 = await request('/api/admin/impersonate', {
      method: 'POST',
      jar: adminJar,
      body: {
        targetUserId: customerUser._id,
        reason: 'Testing automatic server-side session expiration',
        adminPassword: 'admin123',
        confirmed: true
      }
    });
    if (startRes2.status !== 200) throw new Error('Second impersonation session failed to start');

    const sessionId2 = startRes2.data.impersonation.sessionId;
    await ImpersonationSession.findByIdAndUpdate(sessionId2, {
      expiresAt: new Date(Date.now() - 5000)
    });

    const expiredAction = await request('/api/products', { jar: adminJar });
    if (expiredAction.status !== 401 || expiredAction.data.code !== 'IMPERSONATION_EXPIRED') {
      throw new Error(`Expected 401 IMPERSONATION_EXPIRED, got ${expiredAction.status}`);
    }

    const postExpireMe = await request('/api/auth/me', { jar: adminJar });
    if (postExpireMe.status !== 200 || postExpireMe.data.user.email !== 'admin@kshoni.com') {
      throw new Error('Admin session was not preserved after impersonation expiration');
    }
    console.log('[PASS] Short-lived TTL expiration enforced; admin session remained intact');

    // 8. Append-only audit log integrity & content verification
    const auditRes = await request('/api/admin/impersonate/audit-logs', { jar: adminJar });
    if (auditRes.status !== 200 || !Array.isArray(auditRes.data.logs)) {
      throw new Error('Failed to fetch impersonation audit logs');
    }
    const eventTypes = new Set(auditRes.data.logs.map((l) => l.eventType));
    for (const requiredEvent of [
      'IMPERSONATION_STARTED',
      'IMPERSONATION_ACTION',
      'IMPERSONATION_BLOCKED_ACTION',
      'IMPERSONATION_EXITED',
      'IMPERSONATION_EXPIRED'
    ]) {
      if (!eventTypes.has(requiredEvent)) {
        throw new Error(`Missing audit event type: ${requiredEvent}`);
      }
    }

    // Verify append-only constraint (no update/delete allowed on ImpersonationAuditLog)
    if (typeof ImpersonationAuditLog.deleteMany === 'function') {
      let blockedMutation = false;
      try {
        await ImpersonationAuditLog.deleteMany({});
      } catch {
        blockedMutation = true;
      }
      if (!blockedMutation) {
        throw new Error('Audit log allowed destructive deleteMany!');
      }
    }
    console.log(`[PASS] Append-only audit trail verified (${auditRes.data.logs.length} immutable events logged)`);

    console.log('\n========================================================================');
    console.log('  🎉 ALL 8 ADMIN IMPERSONATION, RBAC & AUDIT SECURITY TESTS PASSED 100%! ');
    console.log('========================================================================\n');
  } finally {
    server.close();
  }

  process.exit(0);
}

runImpersonationTests().catch((err) => {
  console.error('[FAIL] Impersonation QA error:', err);
  process.exit(1);
});
