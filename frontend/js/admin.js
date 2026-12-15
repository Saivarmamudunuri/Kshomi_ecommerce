/**
 * KSHONI ADMIN CONTROL PANEL CONTROLLER
 * Analytics Dashboard, Sales Leaderboard, Product CRUD, User Directory & Activity
 */

const AdminApp = {
  products: [],
  users: [],
  analytics: null,
  activeProductEditId: null,

  async init() {
    // Role guard check
    if (!Auth.isAuthenticated() || !Auth.isAdmin()) {
      this.showAccessDeniedModal();
      return;
    }

    this.bindEvents();
    this.updateAdminHeader();
    await this.refreshAllData();
  },

  showAccessDeniedModal() {
    const modal = document.getElementById('adminAuthModal');
    if (modal) {
      modal.classList.add('show');
    } else {
      alert('Access restricted to Administrators. Please login as Admin.');
      window.location.href = '/';
    }
  },

  async adminDemoLogin() {
    try {
      await Auth.demoLogin('admin');
      const modal = document.getElementById('adminAuthModal');
      if (modal) modal.classList.remove('show');
      this.init();
    } catch (e) {
      alert('Admin login failed: ' + e.message);
    }
  },

  updateAdminHeader() {
    const user = Auth.getUser();
    const adminNameEl = document.getElementById('adminHeaderName');
    const adminAvatarEl = document.getElementById('adminHeaderAvatar');
    if (user) {
      if (adminNameEl) adminNameEl.textContent = user.name;
      if (adminAvatarEl) adminAvatarEl.textContent = user.name.charAt(0).toUpperCase();
    }
  },

  bindEvents() {
    // Section Navigation
    const navLinks = document.querySelectorAll('.sidebar-link[data-section]');
    navLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        navLinks.forEach(l => l.classList.remove('active'));
        e.currentTarget.classList.add('active');
        const sectionId = e.currentTarget.dataset.section;
        this.switchSection(sectionId);
      });
    });

    // Product Search Filter
    const prodSearch = document.getElementById('adminProductSearch');
    if (prodSearch) {
      prodSearch.addEventListener('input', (e) => {
        const q = e.target.value.toLowerCase().trim();
        const filtered = this.products.filter(p => 
          p.title.toLowerCase().includes(q) || 
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
        this.renderProductsTable(filtered);
      });
    }

    // User Search Filter
    const userSearch = document.getElementById('adminUserSearch');
    if (userSearch) {
      userSearch.addEventListener('input', (e) => {
        const q = e.target.value.toLowerCase().trim();
        const filtered = this.users.filter(u => 
          u.name.toLowerCase().includes(q) || 
          u.email.toLowerCase().includes(q)
        );
        this.renderUsersTable(filtered);
      });
    }

    // Product Form Submit (Create or Edit)
    const productForm = document.getElementById('productForm');
    if (productForm) {
      productForm.addEventListener('submit', (e) => this.handleProductFormSubmit(e));
    }

    // Modals Close
    document.querySelectorAll('.modal-close-trigger').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('show'));
      });
    });
  },

  switchSection(sectionId) {
    document.querySelectorAll('.admin-section-view').forEach(sec => {
      sec.style.display = 'none';
    });
    const target = document.getElementById(`section-${sectionId}`);
    if (target) target.style.display = 'block';

    const titleEl = document.getElementById('adminPageTitle');
    if (titleEl) {
      if (sectionId === 'analytics') titleEl.textContent = 'Performance & Analytics';
      if (sectionId === 'products') titleEl.textContent = 'Product Inventory (CRUD)';
      if (sectionId === 'users') titleEl.textContent = 'User Management & Activity';
    }
  },

  async refreshAllData() {
    await Promise.all([
      this.loadAnalytics(),
      this.loadProducts(),
      this.loadUsers()
    ]);
  },

  // ==========================================
  // 1. ANALYTICS & PERFORMANCE TRACKING
  // ==========================================
  async loadAnalytics() {
    try {
      const res = await fetch('/api/admin/analytics', {
        headers: Auth.getAuthHeaders()
      });
      const data = await res.json();

      if (data.success && data.analytics) {
        this.analytics = data.analytics;
        this.renderAnalytics(data.analytics);
      }
    } catch (err) {
      console.error('Failed to load analytics:', err);
    }
  },

  renderAnalytics(analytics) {
    const { overview, mostSales, mostLiked, categoryStats } = analytics;

    // Overview KPIs
    const elProducts = document.getElementById('metricTotalProducts');
    const elSales = document.getElementById('metricTotalSales');
    const elLikes = document.getElementById('metricTotalLikes');
    const elUsers = document.getElementById('metricTotalUsers');

    if (elProducts) elProducts.textContent = overview.totalProducts;
    if (elSales) elSales.textContent = overview.totalClicks;
    if (elLikes) elLikes.textContent = overview.totalLikes;
    if (elUsers) elUsers.textContent = overview.totalUsers;

    // Most Sales Leaderboard (Amazon Clicks)
    const salesLeaderboardEl = document.getElementById('salesLeaderboardList');
    if (salesLeaderboardEl) {
      if (!mostSales || mostSales.length === 0) {
        salesLeaderboardEl.innerHTML = `<p style="padding:1rem;">No click activity yet.</p>`;
      } else {
        const maxSales = Math.max(...mostSales.map(s => s.salesCount), 1);
        salesLeaderboardEl.innerHTML = mostSales.map((item, idx) => {
          const pct = Math.round((item.salesCount / maxSales) * 100);
          return `
            <div class="leaderboard-row">
              <span class="leaderboard-rank">#${idx + 1}</span>
              <img class="leaderboard-thumb" src="${item.imageUrl}" alt="${item.title}" />
              <div class="leaderboard-info">
                <div class="leaderboard-name" title="${item.title}">${item.title}</div>
                <div class="leaderboard-cat">${item.category} • ₹${item.price}</div>
                <div class="progress-track" style="margin-top: 4px;">
                  <div class="progress-fill" style="width: ${pct}%; background: var(--color-amazon);"></div>
                </div>
              </div>
              <div class="leaderboard-metric">
                <div class="leaderboard-count" style="color: var(--color-amazon-dark);">
                  <i class="fa-brands fa-amazon"></i> ${item.salesCount}
                </div>
                <div class="leaderboard-label">Redirections</div>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // Most Liked Bags Leaderboard
    const likesLeaderboardEl = document.getElementById('likesLeaderboardList');
    if (likesLeaderboardEl) {
      if (!mostLiked || mostLiked.length === 0) {
        likesLeaderboardEl.innerHTML = `<p style="padding:1rem;">No favorites added yet.</p>`;
      } else {
        const maxLikes = Math.max(...mostLiked.map(s => s.likesCount), 1);
        likesLeaderboardEl.innerHTML = mostLiked.map((item, idx) => {
          const pct = Math.round((item.likesCount / maxLikes) * 100);
          return `
            <div class="leaderboard-row">
              <span class="leaderboard-rank">#${idx + 1}</span>
              <img class="leaderboard-thumb" src="${item.imageUrl}" alt="${item.title}" />
              <div class="leaderboard-info">
                <div class="leaderboard-name" title="${item.title}">${item.title}</div>
                <div class="leaderboard-cat">${item.category} • ₹${item.price}</div>
                <div class="progress-track" style="margin-top: 4px;">
                  <div class="progress-fill" style="width: ${pct}%; background: var(--color-terracotta);"></div>
                </div>
              </div>
              <div class="leaderboard-metric">
                <div class="leaderboard-count" style="color: var(--color-terracotta);">
                  <i class="fa-solid fa-heart"></i> ${item.likesCount}
                </div>
                <div class="leaderboard-label">Favorites</div>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // Category Breakdown
    const catContainer = document.getElementById('categoryStatsList');
    if (catContainer && categoryStats) {
      const totalClicks = Math.max(overview.totalClicks, 1);
      catContainer.innerHTML = Object.entries(categoryStats).map(([catName, stats]) => {
        const pct = Math.round((stats.clicks / totalClicks) * 100);
        return `
          <div class="cat-bar-item">
            <div class="cat-bar-header">
              <span><strong>${catName}</strong> (${stats.count} bags)</span>
              <span>${stats.clicks} Amazon clicks (${pct}%) • ${stats.likes} likes</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%;"></div>
            </div>
          </div>
        `;
      }).join('');
    }
  },

  // ==========================================
  // 2. PRODUCT MANAGEMENT (CRUD)
  // ==========================================
  async loadProducts() {
    try {
      const res = await fetch('/api/products', {
        headers: Auth.getAuthHeaders()
      });
      const data = await res.json();
      if (data.success) {
        this.products = data.products;
        this.renderProductsTable(this.products);
      }
    } catch (err) {
      console.error('Failed to fetch admin products:', err);
    }
  },

  renderProductsTable(products) {
    const tbody = document.getElementById('productsTableBody');
    if (!tbody) return;

    if (!products || products.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding: 2rem;">No products found.</td></tr>`;
      return;
    }

    tbody.innerHTML = products.map(p => {
      const id = p._id || p.id;
      return `
        <tr>
          <td><img class="table-thumb" src="${p.imageUrl}" alt="${p.title}" /></td>
          <td>
            <strong>${p.title}</strong>
            ${p.badge ? `<span class="role-badge role-admin" style="margin-left: 6px; font-size: 0.65rem;">${p.badge}</span>` : ''}
          </td>
          <td>${p.category}</td>
          <td><strong>₹${p.price}</strong></td>
          <td><i class="fa-solid fa-heart" style="color:var(--color-terracotta);"></i> ${p.likesCount || 0}</td>
          <td><i class="fa-brands fa-amazon" style="color:var(--color-amazon);"></i> ${p.salesCount || 0}</td>
          <td>${p.isFeatured ? '<span class="role-badge role-user">Yes</span>' : '<span style="color:#aaa;">No</span>'}</td>
          <td>
            <div class="action-buttons">
              <button class="btn-table-action" title="Edit Bag" onclick="AdminApp.openEditProductModal('${id}')">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button class="btn-table-action delete-btn" title="Delete Bag" onclick="AdminApp.confirmDeleteProduct('${id}')">
                <i class="fa-solid fa-trash"></i>
              </button>
              <a href="${p.amazonUrl}" target="_blank" class="btn-table-action" title="View Amazon Link">
                <i class="fa-solid fa-arrow-up-right-from-square"></i>
              </a>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  openAddProductModal() {
    this.activeProductEditId = null;
    const form = document.getElementById('productForm');
    if (form) form.reset();

    const titleEl = document.getElementById('productModalTitle');
    if (titleEl) titleEl.textContent = 'Add New Kshoni Tote Bag';

    const modal = document.getElementById('productCrudModal');
    if (modal) modal.classList.add('show');
  },

  openEditProductModal(productId) {
    const product = this.products.find(p => (p._id || p.id) === productId);
    if (!product) return;

    this.activeProductEditId = productId;
    const titleEl = document.getElementById('productModalTitle');
    if (titleEl) titleEl.textContent = 'Edit Kshoni Tote Bag';

    document.getElementById('formProdTitle').value = product.title || '';
    document.getElementById('formProdCategory').value = product.category || 'Hand Bags';
    document.getElementById('formProdPrice').value = product.price || '';
    document.getElementById('formProdImage').value = product.imageUrl || '';
    document.getElementById('formProdAmazon').value = product.amazonUrl || '';
    document.getElementById('formProdBadge').value = product.badge || '';
    document.getElementById('formProdDesc').value = product.description || '';
    document.getElementById('formProdFeatured').checked = Boolean(product.isFeatured);

    const modal = document.getElementById('productCrudModal');
    if (modal) modal.classList.add('show');
  },

  async handleProductFormSubmit(e) {
    e.preventDefault();

    const payload = {
      title: document.getElementById('formProdTitle').value.trim(),
      category: document.getElementById('formProdCategory').value,
      price: Number(document.getElementById('formProdPrice').value),
      imageUrl: document.getElementById('formProdImage').value.trim(),
      amazonUrl: document.getElementById('formProdAmazon').value.trim(),
      badge: document.getElementById('formProdBadge').value.trim(),
      description: document.getElementById('formProdDesc').value.trim(),
      isFeatured: document.getElementById('formProdFeatured').checked
    };

    try {
      let res;
      if (this.activeProductEditId) {
        // Update product
        res = await fetch(`/api/products/${this.activeProductEditId}`, {
          method: 'PUT',
          headers: Auth.getAuthHeaders(),
          body: JSON.stringify(payload)
        });
      } else {
        // Create product
        res = await fetch('/api/products', {
          method: 'POST',
          headers: Auth.getAuthHeaders(),
          body: JSON.stringify(payload)
        });
      }

      const data = await res.json();
      if (data.success) {
        Auth.showToast(data.message || 'Product saved successfully!', 'success');
        document.getElementById('productCrudModal').classList.remove('show');
        await this.refreshAllData();
      } else {
        Auth.showToast(data.message || 'Failed to save product', 'error');
      }
    } catch (err) {
      console.error('Error saving product:', err);
      Auth.showToast('Network error saving product', 'error');
    }
  },

  async confirmDeleteProduct(productId) {
    const product = this.products.find(p => (p._id || p.id) === productId);
    if (!product) return;

    if (!confirm(`Are you sure you want to delete "${product.title}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: 'DELETE',
        headers: Auth.getAuthHeaders()
      });
      const data = await res.json();

      if (data.success) {
        Auth.showToast('Product removed successfully', 'success');
        await this.refreshAllData();
      } else {
        Auth.showToast(data.message || 'Could not delete product', 'error');
      }
    } catch (err) {
      Auth.showToast('Failed to delete product', 'error');
    }
  },

  // ==========================================
  // 3. USER MANAGEMENT & ACTIVITY SUMMARIES
  // ==========================================
  async loadUsers() {
    try {
      const res = await fetch('/api/admin/users', {
        headers: Auth.getAuthHeaders()
      });
      const data = await res.json();
      if (data.success) {
        this.users = data.users;
        this.renderUsersTable(this.users);
      }
    } catch (err) {
      console.error('Failed to load users:', err);
    }
  },

  renderUsersTable(users) {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;

    if (!users || users.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 2rem;">No registered users found.</td></tr>`;
      return;
    }

    tbody.innerHTML = users.map(u => {
      const id = u._id || u.id;
      const dateStr = u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A';
      return `
        <tr>
          <td>
            <div style="display: flex; align-items: center; gap: 0.6rem;">
              <div class="admin-avatar" style="width: 32px; height: 32px; font-size: 0.8rem;">
                ${u.name.charAt(0).toUpperCase()}
              </div>
              <strong>${u.name}</strong>
            </div>
          </td>
          <td>${u.email}</td>
          <td>
            <span class="role-badge ${u.role === 'admin' ? 'role-admin' : 'role-user'}">
              ${u.role}
            </span>
          </td>
          <td>${dateStr}</td>
          <td><i class="fa-solid fa-heart" style="color:var(--color-terracotta);"></i> ${u.favoritesCount || 0}</td>
          <td><i class="fa-solid fa-bookmark" style="color:var(--color-gold);"></i> ${u.wishlistCount || 0}</td>
          <td>
            <div class="action-buttons">
              <button class="btn-demo-pill" onclick="AdminApp.viewUserActivity('${id}')">
                <i class="fa-solid fa-chart-line"></i> Activity
              </button>
              <button class="btn-demo-pill" style="color: var(--color-charcoal); border-color: var(--admin-border);"
                      onclick="AdminApp.toggleUserRole('${id}', '${u.role}')">
                ${u.role === 'admin' ? 'Set as User' : 'Promote to Admin'}
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  async viewUserActivity(userId) {
    try {
      const res = await fetch(`/api/admin/users/${userId}/activity`, {
        headers: Auth.getAuthHeaders()
      });
      const data = await res.json();

      if (data.success && data.user) {
        const u = data.user;
        const modal = document.getElementById('userActivityModal');
        const container = document.getElementById('userActivityContent');
        if (!modal || !container) return;

        const renderItems = (items, label) => {
          if (!items || items.length === 0) {
            return `<p style="color:var(--color-charcoal-muted); font-size:0.85rem; padding: 0.5rem 0;">No ${label.toLowerCase()} yet.</p>`;
          }
          return `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 0.75rem; margin-top: 0.5rem;">
              ${items.map(item => `
                <div style="display: flex; gap: 0.6rem; align-items: center; background: var(--color-canvas-bg); padding: 0.5rem; border-radius: var(--radius-sm);">
                  <img src="${item.imageUrl}" style="width: 40px; height: 40px; object-fit: cover; border-radius: 4px;" />
                  <div style="font-size: 0.82rem; overflow: hidden;">
                    <div style="font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${item.title}</div>
                    <div style="color: var(--color-forest-dark);">₹${item.price}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          `;
        };

        container.innerHTML = `
          <div style="margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid var(--admin-border);">
            <h3>${u.name}</h3>
            <p style="color: var(--color-charcoal-muted); font-size: 0.88rem;">${u.email} • Role: <strong>${u.role.toUpperCase()}</strong></p>
          </div>

          <div style="margin-bottom: 1.5rem;">
            <h4 style="font-size: 0.95rem; display: flex; align-items: center; gap: 0.5rem;">
              <i class="fa-solid fa-heart" style="color: var(--color-terracotta);"></i> Favorited Bags (${u.favorites?.length || 0})
            </h4>
            ${renderItems(u.favorites, 'Favorites')}
          </div>

          <div>
            <h4 style="font-size: 0.95rem; display: flex; align-items: center; gap: 0.5rem;">
              <i class="fa-solid fa-bookmark" style="color: var(--color-gold);"></i> Wishlist Bags (${u.wishlist?.length || 0})
            </h4>
            ${renderItems(u.wishlist, 'Wishlist')}
          </div>
        `;

        modal.classList.add('show');
      }
    } catch (err) {
      console.error('Failed to view activity:', err);
    }
  },

  async toggleUserRole(userId, currentRole) {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    if (!confirm(`Are you sure you want to change this user's role to ${newRole.toUpperCase()}?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        headers: Auth.getAuthHeaders(),
        body: JSON.stringify({ role: newRole })
      });
      const data = await res.json();

      if (data.success) {
        Auth.showToast(`User role updated to ${newRole}`, 'success');
        this.loadUsers();
      } else {
        Auth.showToast(data.message || 'Failed to update role', 'error');
      }
    } catch (err) {
      Auth.showToast('Network error updating role', 'error');
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  AdminApp.init();
});

window.AdminApp = AdminApp;
