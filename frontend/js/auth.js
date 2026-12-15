/**
 * KSHONI AUTHENTICATION & SESSION MANAGEMENT
 * Handles JWT storage, Role-based state, Demo Login, and Toast Notifications
 */

const AUTH_KEYS = {
  TOKEN: 'kshoni_jwt_token',
  USER: 'kshoni_user_data'
};

const Auth = {
  getToken() {
    return localStorage.getItem(AUTH_KEYS.TOKEN);
  },

  getUser() {
    const raw = localStorage.getItem(AUTH_KEYS.USER);
    try {
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  isAuthenticated() {
    return !!this.getToken();
  },

  isAdmin() {
    const user = this.getUser();
    return user && user.role === 'admin';
  },

  setSession(token, user) {
    localStorage.setItem(AUTH_KEYS.TOKEN, token);
    localStorage.setItem(AUTH_KEYS.USER, JSON.stringify(user));
    this.updateNavUI();
  },

  clearSession() {
    localStorage.removeItem(AUTH_KEYS.TOKEN);
    localStorage.removeItem(AUTH_KEYS.USER);
    this.updateNavUI();
  },

  getAuthHeaders() {
    const token = this.getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
  },

  async login(email, password) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Login failed');
    }

    this.setSession(data.token, data.user);
    return data;
  },

  async register(name, email, password, role = 'user') {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Registration failed');
    }

    this.setSession(data.token, data.user);
    return data;
  },

  async fetchCurrentUser() {
    if (!this.getToken()) return null;

    try {
      const res = await fetch('/api/auth/me', {
        headers: this.getAuthHeaders()
      });

      if (!res.ok) {
        if (res.status === 401) {
          this.clearSession();
        }
        return null;
      }

      const data = await res.json();
      if (data.success && data.user) {
        localStorage.setItem(AUTH_KEYS.USER, JSON.stringify(data.user));
        this.updateNavUI();
        return data.user;
      }
    } catch (err) {
      console.warn('Could not refresh user session:', err);
    }
    return null;
  },

  async demoLogin(role = 'user') {
    const creds = role === 'admin'
      ? { email: 'admin@kshoni.com', password: 'admin123' }
      : { email: 'priya@example.com', password: 'user123' };

    try {
      const data = await this.login(creds.email, creds.password);
      this.showToast(`Signed in as ${data.user.name} (${data.user.role})`, 'success');
      
      // If logging in as admin and on store page, notify or offer admin link
      if (data.user.role === 'admin' && !window.location.pathname.includes('admin')) {
        this.showToast('Administrator privileges active. Access /admin anytime.', 'success');
      }

      // Trigger store refresh if App is loaded
      if (window.App && typeof window.App.loadProducts === 'function') {
        window.App.loadProducts();
      }
      return data;
    } catch (err) {
      this.showToast(err.message, 'error');
      throw err;
    }
  },

  logout() {
    this.clearSession();
    this.showToast('You have been signed out.', 'success');
    if (window.location.pathname.includes('admin')) {
      window.location.href = '/';
    } else if (window.App && typeof window.App.loadProducts === 'function') {
      window.App.loadProducts();
    }
  },

  updateNavUI() {
    const user = this.getUser();
    const guestNav = document.getElementById('navGuestActions');
    const userNav = document.getElementById('navUserActions');
    const userNameEl = document.getElementById('navUserName');
    const userRoleEl = document.getElementById('navUserRole');
    const userAvatarEl = document.getElementById('navUserAvatar');
    const adminLinkEl = document.getElementById('navAdminLink');
    const favBadge = document.getElementById('favCountBadge');
    const wishBadge = document.getElementById('wishCountBadge');

    if (user && guestNav && userNav) {
      guestNav.style.display = 'none';
      userNav.style.display = 'flex';

      if (userNameEl) userNameEl.textContent = user.name;
      if (userRoleEl) userRoleEl.textContent = user.role.toUpperCase();
      if (userAvatarEl) userAvatarEl.textContent = user.name.charAt(0).toUpperCase();

      if (adminLinkEl) {
        adminLinkEl.style.display = user.role === 'admin' ? 'flex' : 'none';
      }

      // Update badge counts
      const favCount = Array.isArray(user.favorites) ? user.favorites.length : 0;
      const wishCount = Array.isArray(user.wishlist) ? user.wishlist.length : 0;
      if (favBadge) favBadge.textContent = favCount;
      if (wishBadge) wishBadge.textContent = wishCount;
    } else if (guestNav && userNav) {
      guestNav.style.display = 'flex';
      userNav.style.display = 'none';
      if (favBadge) favBadge.textContent = '0';
      if (wishBadge) wishBadge.textContent = '0';
    }
  },

  showToast(message, type = 'success') {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    if (type === 'amazon') icon = 'fa-amazon';

    toast.innerHTML = `
      <i class="fa-solid ${icon}"></i>
      <span>${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }
};

// Global init on script load
document.addEventListener('DOMContentLoaded', () => {
  Auth.updateNavUI();
  Auth.fetchCurrentUser();
});

window.Auth = Auth;
