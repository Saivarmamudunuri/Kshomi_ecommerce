import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import Loading from '../components/Loading';
import {
  fetchProducts,
  createProduct,
  updateProduct,
  deleteProduct
} from '../services/productService';
import {
  fetchAdminAnalytics,
  fetchAdminUsers,
  fetchUserActivity,
  updateUserRole,
  fetchImpersonationAuditLogs
} from '../services/authService';
import { BAG_CATEGORIES, formatPrice, isSafeHttpUrl } from '../utils/helpers';

const EMPTY_FORM = {
  title: '',
  category: 'Hand Bags',
  price: '',
  imageUrl: '',
  amazonUrl: '',
  badge: '',
  description: '',
  isFeatured: false
};

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80';

export default function AdminDashboard() {
  const { user, logout, startImpersonation } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState('analytics');
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);

  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('All');
  const [userSearch, setUserSearch] = useState('');

  // CRUD modal state
  const [crudModalOpen, setCrudModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // User activity modal & role confirmation modal
  const [activityUser, setActivityUser] = useState(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [roleConfirmTarget, setRoleConfirmTarget] = useState(null);

  // Admin Impersonation modal state
  const [impersonateTarget, setImpersonateTarget] = useState(null);
  const [impReason, setImpReason] = useState('');
  const [impPassword, setImpPassword] = useState('');
  const [impConfirmed, setImpConfirmed] = useState(false);
  const [impError, setImpError] = useState('');
  const [impSubmitting, setImpSubmitting] = useState(false);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [analyticsRes, productsRes, usersRes, auditRes] = await Promise.all([
        fetchAdminAnalytics(),
        fetchProducts({ sort: 'newest' }),
        fetchAdminUsers(),
        fetchImpersonationAuditLogs()
      ]);

      if (analyticsRes?.success) setAnalytics(analyticsRes.analytics);
      if (productsRes?.success) setProducts(productsRes.products || []);
      if (usersRes?.success) setUsers(usersRes.users || []);
      if (auditRes?.success) setAuditLogs(auditRes.logs || []);
    } catch (err) {
      showToast(err.message || 'Failed to load admin dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.toLowerCase().trim();
    return products.filter((p) => {
      const matchesCat = productCategoryFilter === 'All' || p.category === productCategoryFilter;
      const matchesText =
        !q ||
        p.title?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q);
      return matchesCat && matchesText;
    });
  }, [products, productSearch, productCategoryFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.toLowerCase().trim();
    if (!q) return users;
    return users.filter(
      (u) => u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const openAddModal = () => {
    setEditingProductId(null);
    setFormState(EMPTY_FORM);
    setFormError('');
    setCrudModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProductId(product._id || product.id);
    setFormState({
      title: product.title || '',
      category: product.category || 'Hand Bags',
      price: String(product.price ?? ''),
      imageUrl: product.imageUrl || '',
      amazonUrl: product.amazonUrl || '',
      badge: product.badge || '',
      description: product.description || '',
      isFeatured: Boolean(product.isFeatured)
    });
    setFormError('');
    setCrudModalOpen(true);
  };

  const validateProductForm = () => {
    if (formState.title.trim().length < 3) {
      return 'Product title must be at least 3 characters.';
    }
    const priceNum = Number(formState.price);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      return 'Please enter a valid positive price in INR.';
    }
    if (!isSafeHttpUrl(formState.imageUrl)) {
      return 'Image URL must be a valid http:// or https:// URL.';
    }
    if (!isSafeHttpUrl(formState.amazonUrl)) {
      return 'Amazon URL must be a valid http:// or https:// URL.';
    }
    if (formState.description.trim().length < 10) {
      return 'Please provide a descriptive product summary (at least 10 characters).';
    }
    return '';
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    const validationErr = validateProductForm();
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    setFormError('');
    setSavingProduct(true);

    const payload = {
      title: formState.title.trim(),
      category: formState.category,
      price: Number(formState.price),
      imageUrl: formState.imageUrl.trim(),
      amazonUrl: formState.amazonUrl.trim(),
      badge: formState.badge.trim(),
      description: formState.description.trim(),
      isFeatured: Boolean(formState.isFeatured)
    };

    try {
      if (editingProductId) {
        const res = await updateProduct(editingProductId, payload);
        showToast(res?.message || 'Product updated successfully!', 'success');
      } else {
        const res = await createProduct(payload);
        showToast(res?.message || 'Product created successfully!', 'success');
      }
      setCrudModalOpen(false);
      await loadAllData();
    } catch (err) {
      setFormError(err.message || 'Failed to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleFeatured = async (product) => {
    const pid = product._id || product.id;
    try {
      await updateProduct(pid, { isFeatured: !product.isFeatured });
      showToast(
        !product.isFeatured ? `"${product.title}" marked as featured.` : `"${product.title}" removed from featured.`,
        'success'
      );
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Could not update featured status', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const pid = deleteTarget._id || deleteTarget.id;
    setDeleting(true);
    try {
      await deleteProduct(pid);
      showToast('Product removed successfully.', 'success');
      setDeleteTarget(null);
      await loadAllData();
    } catch (err) {
      showToast(err.message || 'Could not delete product.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenActivity = async (targetUser) => {
    setActivityLoading(true);
    setActivityUser({ ...targetUser, favorites: [], wishlist: [] });
    try {
      const data = await fetchUserActivity(targetUser._id || targetUser.id);
      if (data?.success && data.user) {
        setActivityUser(data.user);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load user activity', 'error');
    } finally {
      setActivityLoading(false);
    }
  };

  const handleConfirmRoleChange = async () => {
    if (!roleConfirmTarget) return;
    const uid = roleConfirmTarget._id || roleConfirmTarget.id;
    const nextRole = roleConfirmTarget.role === 'admin' ? 'user' : 'admin';

    try {
      const data = await updateUserRole(uid, nextRole);
      if (data?.success) {
        showToast(`User role updated to ${nextRole}.`, 'success');
        setRoleConfirmTarget(null);
        await loadAllData();
      }
    } catch (err) {
      showToast(err.message || 'Failed to update role', 'error');
    }
  };

  const handleAdminLogout = async () => {
    await logout();
    showToast('Signed out from Admin Control Panel.', 'success');
    navigate('/');
  };

  const openImpersonateModal = (targetUser) => {
    setImpersonateTarget(targetUser);
    setImpReason('');
    setImpPassword('');
    setImpConfirmed(false);
    setImpError('');
  };

  const closeImpersonateModal = () => {
    setImpersonateTarget(null);
    setImpReason('');
    setImpPassword('');
    setImpConfirmed(false);
    setImpError('');
  };

  const handleStartImpersonation = async (e) => {
    e.preventDefault();
    if (!impersonateTarget) return;

    if (impReason.trim().length < 10) {
      setImpError('Please provide a detailed reason (at least 10 characters).');
      return;
    }
    if (!impConfirmed) {
      setImpError('Please check the confirmation box before starting impersonation.');
      return;
    }
    if (!impPassword) {
      setImpError('Administrator password reauthentication is required.');
      return;
    }

    setImpError('');
    setImpSubmitting(true);
    try {
      const targetId = impersonateTarget._id || impersonateTarget.id;
      const targetName = impersonateTarget.name;
      await startImpersonation({
        targetUserId: targetId,
        reason: impReason.trim(),
        adminPassword: impPassword,
        confirmed: true
      });
      closeImpersonateModal();
      showToast(`Impersonating ${targetName} (Read-Only Mode).`, 'info');
      navigate('/');
    } catch (err) {
      setImpError(err.message || 'Failed to start impersonation.');
    } finally {
      setImpPassword('');
      setImpSubmitting(false);
    }
  };

  const pageTitle =
    activeSection === 'analytics'
      ? 'Performance & Analytics'
      : activeSection === 'products'
        ? 'Product Inventory (CRUD)'
        : activeSection === 'users'
          ? 'User Management & Activity'
          : 'Impersonation Audit Logs';

  const overview = analytics?.overview || {
    totalProducts: products.length,
    totalUsers: users.length,
    totalClicks: 0,
    totalLikes: 0
  };
  const mostSales = analytics?.mostSales || [];
  const mostLiked = analytics?.mostLiked || [];
  const categoryStats = analytics?.categoryStats || {};
  const maxSales = Math.max(...mostSales.map((s) => s.salesCount || 0), 1);
  const maxLikes = Math.max(...mostLiked.map((s) => s.likesCount || 0), 1);

  return (
    <div className="admin-body" style={{ width: '100%' }}>
      <aside className={`admin-sidebar ${sidebarOpenMobile ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <div className="brand-icon" style={{ width: '34px', height: '34px', fontSize: '1rem' }}>
            <i className="fa-solid fa-leaf" aria-hidden="true" />
          </div>
          <span className="sidebar-brand-name">KSHONI</span>
          <span className="sidebar-badge">ADMIN</span>
        </div>

        <ul className="sidebar-menu">
          <li>
            <button
              type="button"
              className={`sidebar-link ${activeSection === 'analytics' ? 'active' : ''}`}
              style={{ width: '100%', background: activeSection === 'analytics' ? undefined : 'none', border: 'none', textAlign: 'left', fontFamily: 'inherit' }}
              onClick={() => {
                setActiveSection('analytics');
                setSidebarOpenMobile(false);
              }}
            >
              <i className="fa-solid fa-chart-pie" aria-hidden="true" />
              <span>Analytics &amp; Sales</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`sidebar-link ${activeSection === 'products' ? 'active' : ''}`}
              style={{ width: '100%', background: activeSection === 'products' ? undefined : 'none', border: 'none', textAlign: 'left', fontFamily: 'inherit' }}
              onClick={() => {
                setActiveSection('products');
                setSidebarOpenMobile(false);
              }}
            >
              <i className="fa-solid fa-bag-shopping" aria-hidden="true" />
              <span>Product Catalog (CRUD)</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`sidebar-link ${activeSection === 'users' ? 'active' : ''}`}
              style={{ width: '100%', background: activeSection === 'users' ? undefined : 'none', border: 'none', textAlign: 'left', fontFamily: 'inherit' }}
              onClick={() => {
                setActiveSection('users');
                setSidebarOpenMobile(false);
              }}
            >
              <i className="fa-solid fa-users-gear" aria-hidden="true" />
              <span>User Directory</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`sidebar-link ${activeSection === 'audit' ? 'active' : ''}`}
              style={{ width: '100%', background: activeSection === 'audit' ? undefined : 'none', border: 'none', textAlign: 'left', fontFamily: 'inherit' }}
              onClick={() => {
                setActiveSection('audit');
                setSidebarOpenMobile(false);
              }}
            >
              <i className="fa-solid fa-clipboard-list" aria-hidden="true" />
              <span>Audit Logs</span>
            </button>
          </li>
        </ul>

        <div className="sidebar-footer">
          <Link to="/" className="sidebar-link" style={{ color: 'rgba(255,255,255,0.85)' }}>
            <i className="fa-solid fa-store" aria-hidden="true" />
            <span>Live Storefront</span>
          </Link>
          <button
            type="button"
            className="sidebar-link"
            style={{ width: '100%', background: 'none', border: 'none', color: '#e74c3c', textAlign: 'left', fontFamily: 'inherit' }}
            onClick={handleAdminLogout}
          >
            <i className="fa-solid fa-right-from-bracket" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-nav-toggle"
              aria-label="Toggle sidebar"
              onClick={() => setSidebarOpenMobile((prev) => !prev)}
            >
              <i className="fa-solid fa-bars" aria-hidden="true" />
            </button>
            <h1 className="page-title">{pageTitle}</h1>
          </div>

          <div className="topbar-right">
            <Link
              to="/"
              className="btn-demo-pill"
              style={{ color: 'var(--color-charcoal)', borderColor: 'var(--admin-border)' }}
            >
              <i className="fa-solid fa-arrow-left" aria-hidden="true" /> Back to Store
            </Link>

            <div className="admin-user-info">
              <div className="admin-avatar">{(user?.name || 'A').charAt(0).toUpperCase()}</div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{user?.name || 'Administrator'}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--color-forest-primary)', fontWeight: 600 }}>
                  SUPER ADMIN
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="admin-content">
          {loading ? (
            <Loading message="Loading Kshoni Admin Dashboard..." />
          ) : activeSection === 'analytics' ? (
            <section className="admin-section-view">
              <div className="metrics-grid">
                <div className="metric-card card-sales">
                  <div className="metric-data">
                    <h4>Amazon Redirections</h4>
                    <div className="metric-value">{overview.totalClicks}</div>
                    <div className="metric-subtext">Total clicks converted to Amazon</div>
                  </div>
                  <div className="metric-icon-wrap">
                    <i className="fa-brands fa-amazon" aria-hidden="true" />
                  </div>
                </div>

                <div className="metric-card card-likes">
                  <div className="metric-data">
                    <h4>Total Bag Likes</h4>
                    <div className="metric-value">{overview.totalLikes}</div>
                    <div className="metric-subtext">Customer favorites across catalog</div>
                  </div>
                  <div className="metric-icon-wrap">
                    <i className="fa-solid fa-heart" aria-hidden="true" />
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-data">
                    <h4>Active Products</h4>
                    <div className="metric-value">{overview.totalProducts}</div>
                    <div className="metric-subtext">Canvas &amp; jute totes in stock</div>
                  </div>
                  <div className="metric-icon-wrap">
                    <i className="fa-solid fa-bag-shopping" aria-hidden="true" />
                  </div>
                </div>

                <div className="metric-card card-users">
                  <div className="metric-data">
                    <h4>Registered Users</h4>
                    <div className="metric-value">{overview.totalUsers}</div>
                    <div className="metric-subtext">Customers &amp; admin accounts</div>
                  </div>
                  <div className="metric-icon-wrap">
                    <i className="fa-solid fa-users" aria-hidden="true" />
                  </div>
                </div>
              </div>

              <div className="analytics-grid">
                <div className="analytics-panel">
                  <div className="panel-header">
                    <h3 className="panel-title">
                      <i className="fa-brands fa-amazon" style={{ color: 'var(--color-amazon)' }} aria-hidden="true" />
                      Most Sales Analytics (Amazon Clicks)
                    </h3>
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-charcoal-muted)' }}>Real-time tracking</span>
                  </div>
                  <div className="leaderboard-list">
                    {mostSales.length === 0 ? (
                      <p style={{ padding: '1rem' }}>No click activity yet.</p>
                    ) : (
                      mostSales.map((item, idx) => {
                        const pct = Math.round(((item.salesCount || 0) / maxSales) * 100);
                        return (
                          <div className="leaderboard-row" key={item._id || idx}>
                            <span className="leaderboard-rank">#{idx + 1}</span>
                            <img
                              className="leaderboard-thumb"
                              src={isSafeHttpUrl(item.imageUrl) ? item.imageUrl : FALLBACK_IMG}
                              alt={item.title}
                            />
                            <div className="leaderboard-info">
                              <div className="leaderboard-name" title={item.title}>
                                {item.title}
                              </div>
                              <div className="leaderboard-cat">
                                {item.category} &bull; {formatPrice(item.price)}
                              </div>
                              <div className="progress-track" style={{ marginTop: '4px' }}>
                                <div
                                  className="progress-fill"
                                  style={{ width: `${pct}%`, background: 'var(--color-amazon)' }}
                                />
                              </div>
                            </div>
                            <div className="leaderboard-metric">
                              <div className="leaderboard-count" style={{ color: 'var(--color-amazon-dark)' }}>
                                <i className="fa-brands fa-amazon" aria-hidden="true" /> {item.salesCount}
                              </div>
                              <div className="leaderboard-label">Redirections</div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="analytics-panel">
                  <div className="panel-header">
                    <h3 className="panel-title">
                      <i className="fa-solid fa-heart" style={{ color: 'var(--color-terracotta)' }} aria-hidden="true" />
                      Most Liked Bags (Customer Favorites)
                    </h3>
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-charcoal-muted)' }}>Top favorited</span>
                  </div>
                  <div className="leaderboard-list">
                    {mostLiked.length === 0 ? (
                      <p style={{ padding: '1rem' }}>No favorites added yet.</p>
                    ) : (
                      mostLiked.map((item, idx) => {
                        const pct = Math.round(((item.likesCount || 0) / maxLikes) * 100);
                        return (
                          <div className="leaderboard-row" key={item._id || idx}>
                            <span className="leaderboard-rank">#{idx + 1}</span>
                            <img
                              className="leaderboard-thumb"
                              src={isSafeHttpUrl(item.imageUrl) ? item.imageUrl : FALLBACK_IMG}
                              alt={item.title}
                            />
                            <div className="leaderboard-info">
                              <div className="leaderboard-name" title={item.title}>
                                {item.title}
                              </div>
                              <div className="leaderboard-cat">
                                {item.category} &bull; {formatPrice(item.price)}
                              </div>
                              <div className="progress-track" style={{ marginTop: '4px' }}>
                                <div
                                  className="progress-fill"
                                  style={{ width: `${pct}%`, background: 'var(--color-terracotta)' }}
                                />
                              </div>
                            </div>
                            <div className="leaderboard-metric">
                              <div className="leaderboard-count" style={{ color: 'var(--color-terracotta)' }}>
                                <i className="fa-solid fa-heart" aria-hidden="true" /> {item.likesCount}
                              </div>
                              <div className="leaderboard-label">Favorites</div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="analytics-panel" style={{ marginBottom: '2rem' }}>
                <div className="panel-header">
                  <h3 className="panel-title">
                    <i className="fa-solid fa-layer-group" style={{ color: 'var(--color-forest-primary)' }} aria-hidden="true" />
                    Category Engagement &amp; Redirection Share
                  </h3>
                </div>
                <div className="category-bars-grid">
                  {Object.entries(categoryStats).map(([catName, stats]) => {
                    const totalClicks = Math.max(overview.totalClicks || 0, 1);
                    const pct = Math.round(((stats.clicks || 0) / totalClicks) * 100);
                    return (
                      <div className="cat-bar-item" key={catName}>
                        <div className="cat-bar-header">
                          <span>
                            <strong>{catName}</strong> ({stats.count} bags)
                          </span>
                          <span>
                            {stats.clicks} Amazon clicks ({pct}%) &bull; {stats.likes} likes
                          </span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          ) : activeSection === 'products' ? (
            <section className="admin-section-view">
              <div className="table-card">
                <div className="table-toolbar">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                    <button type="button" className="btn-primary" onClick={openAddModal}>
                      <i className="fa-solid fa-plus" aria-hidden="true" /> Upload New Bag
                    </button>
                    <input
                      type="search"
                      className="table-search-input"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search title, category, prints..."
                      aria-label="Search inventory products"
                    />
                    <select
                      className="sort-select"
                      value={productCategoryFilter}
                      onChange={(e) => setProductCategoryFilter(e.target.value)}
                      aria-label="Filter inventory by category"
                    >
                      {BAG_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat === 'All' ? 'All Categories' : cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="btn-demo-pill"
                    style={{ color: 'var(--color-charcoal)', borderColor: 'var(--admin-border)' }}
                    onClick={loadAllData}
                  >
                    <i className="fa-solid fa-arrows-rotate" aria-hidden="true" /> Refresh Inventory
                  </button>
                </div>

                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Preview</th>
                        <th>Bag Title</th>
                        <th>Category</th>
                        <th>Price</th>
                        <th>Likes</th>
                        <th>Amazon Clicks</th>
                        <th>Featured</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.length === 0 ? (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: '2rem' }}>
                            No products match your filter.
                          </td>
                        </tr>
                      ) : (
                        filteredProducts.map((p) => {
                          const pid = p._id || p.id;
                          return (
                            <tr key={pid}>
                              <td>
                                <img
                                  className="table-thumb"
                                  src={isSafeHttpUrl(p.imageUrl) ? p.imageUrl : FALLBACK_IMG}
                                  alt={p.title}
                                />
                              </td>
                              <td>
                                <strong>{p.title}</strong>
                                {p.badge && (
                                  <span
                                    className="role-badge role-admin"
                                    style={{ marginLeft: '6px', fontSize: '0.65rem' }}
                                  >
                                    {p.badge}
                                  </span>
                                )}
                              </td>
                              <td>{p.category}</td>
                              <td>
                                <strong>{formatPrice(p.price)}</strong>
                              </td>
                              <td>
                                <i className="fa-solid fa-heart" style={{ color: 'var(--color-terracotta)' }} aria-hidden="true" />{' '}
                                {p.likesCount || 0}
                              </td>
                              <td>
                                <i className="fa-brands fa-amazon" style={{ color: 'var(--color-amazon)' }} aria-hidden="true" />{' '}
                                {p.salesCount || 0}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className={`role-badge ${p.isFeatured ? 'role-user' : ''}`}
                                  style={{ border: 'none', cursor: 'pointer' }}
                                  onClick={() => handleToggleFeatured(p)}
                                  title="Toggle featured status"
                                >
                                  {p.isFeatured ? 'Featured' : 'Standard'}
                                </button>
                              </td>
                              <td>
                                <div className="action-buttons">
                                  <button
                                    type="button"
                                    className="btn-table-action"
                                    title="Edit Bag"
                                    aria-label={`Edit ${p.title}`}
                                    onClick={() => openEditModal(p)}
                                  >
                                    <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-table-action delete-btn"
                                    title="Delete Bag"
                                    aria-label={`Delete ${p.title}`}
                                    onClick={() => setDeleteTarget(p)}
                                  >
                                    <i className="fa-solid fa-trash" aria-hidden="true" />
                                  </button>
                                  {isSafeHttpUrl(p.amazonUrl) && (
                                    <a
                                      href={p.amazonUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="btn-table-action"
                                      title="View Amazon Link"
                                      aria-label={`Open Amazon link for ${p.title}`}
                                    >
                                      <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
                                    </a>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          ) : activeSection === 'users' ? (
            <section className="admin-section-view">
              <div className="table-card">
                <div className="table-toolbar">
                  <input
                    type="search"
                    className="table-search-input"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search user name or email..."
                    aria-label="Search registered users"
                  />
                  <button
                    type="button"
                    className="btn-demo-pill"
                    style={{ color: 'var(--color-charcoal)', borderColor: 'var(--admin-border)' }}
                    onClick={loadAllData}
                  >
                    <i className="fa-solid fa-arrows-rotate" aria-hidden="true" /> Refresh Users
                  </button>
                </div>

                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Signed Up</th>
                        <th>Favorites</th>
                        <th>Wishlist</th>
                        <th>Cart Bags</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: '2rem' }}>
                            No registered users found.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u) => {
                          const uid = u._id || u.id;
                          const isSelf = uid === (user?._id || user?.id);
                          const dateStr = u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A';
                          return (
                            <tr key={uid}>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                  <div className="admin-avatar" style={{ width: '32px', height: '32px', fontSize: '0.8rem' }}>
                                    {(u.name || 'U').charAt(0).toUpperCase()}
                                  </div>
                                  <strong>{u.name}</strong>
                                </div>
                              </td>
                              <td>{u.email}</td>
                              <td>
                                <span className={`role-badge ${u.role === 'admin' ? 'role-admin' : 'role-user'}`}>
                                  {u.role}
                                </span>
                              </td>
                              <td>{dateStr}</td>
                              <td>
                                <i className="fa-solid fa-heart" style={{ color: 'var(--color-terracotta)' }} aria-hidden="true" />{' '}
                                {u.favoritesCount || 0}
                              </td>
                              <td>
                                <i className="fa-solid fa-bookmark" style={{ color: 'var(--color-gold)' }} aria-hidden="true" />{' '}
                                {u.wishlistCount || 0}
                              </td>
                              <td>
                                <i className="fa-solid fa-bag-shopping" style={{ color: 'var(--color-forest-primary)' }} aria-hidden="true" />{' '}
                                {u.cartCount || 0}
                              </td>
                              <td>
                                <div className="action-buttons">
                                  <button
                                    type="button"
                                    className="btn-demo-pill"
                                    style={{ color: 'var(--color-forest-dark)', borderColor: 'var(--admin-border)' }}
                                    onClick={() => handleOpenActivity(u)}
                                  >
                                    <i className="fa-solid fa-chart-line" aria-hidden="true" /> Activity
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-demo-pill"
                                    style={{ color: 'var(--color-charcoal)', borderColor: 'var(--admin-border)' }}
                                    disabled={isSelf}
                                    title={isSelf ? 'Cannot change your own role' : 'Toggle user role'}
                                    onClick={() => setRoleConfirmTarget(u)}
                                  >
                                    {u.role === 'admin' ? 'Set as User' : 'Promote to Admin'}
                                  </button>
                                  {u.role === 'user' && (
                                    <button
                                      type="button"
                                      className="btn-demo-pill"
                                      style={{
                                        background: '#9b2c1a',
                                        color: '#fff',
                                        borderColor: '#9b2c1a'
                                      }}
                                      title={`Impersonate ${u.name} (Read-Only)`}
                                      onClick={() => openImpersonateModal(u)}
                                    >
                                      <i className="fa-solid fa-user-secret" aria-hidden="true" /> Impersonate
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          ) : (
            <section className="admin-section-view">
              <div className="table-card">
                <div className="table-toolbar">
                  <div>
                    <strong>Append-Only Impersonation Audit Trail</strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--color-charcoal-muted)' }}>
                      Immutable record of all impersonation starts, customer views, blocked writes, expiries, and exits
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-demo-pill"
                    style={{ color: 'var(--color-charcoal)', borderColor: 'var(--admin-border)' }}
                    onClick={loadAllData}
                  >
                    <i className="fa-solid fa-arrows-rotate" aria-hidden="true" /> Refresh Logs
                  </button>
                </div>

                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Timestamp</th>
                        <th>Event</th>
                        <th>Acting Admin</th>
                        <th>Target Customer</th>
                        <th>Reason</th>
                        <th>Request</th>
                        <th>Status</th>
                        <th>IP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: '2rem' }}>
                            No impersonation audit events recorded yet.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log, idx) => (
                          <tr key={log._id || idx}>
                            <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                              {log.createdAt ? new Date(log.createdAt).toLocaleString() : 'N/A'}
                            </td>
                            <td>
                              <span
                                className={`role-badge ${
                                  log.eventType === 'IMPERSONATION_BLOCKED_ACTION'
                                    ? 'role-admin'
                                    : 'role-user'
                                }`}
                              >
                                {log.eventType}
                              </span>
                            </td>
                            <td>
                              <strong>{log.adminName}</strong>
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-charcoal-muted)' }}>
                                {log.adminEmail}
                              </div>
                            </td>
                            <td>
                              <strong>{log.targetUserName}</strong>
                              <div style={{ fontSize: '0.75rem', color: 'var(--color-charcoal-muted)' }}>
                                {log.targetUserEmail}
                              </div>
                            </td>
                            <td style={{ maxWidth: '220px', fontSize: '0.82rem' }}>{log.reason}</td>
                            <td style={{ fontSize: '0.78rem', fontFamily: 'monospace' }}>
                              {log.method} {log.path}
                            </td>
                            <td>
                              {log.statusCode}
                              {log.exitReason ? ` (${log.exitReason})` : ''}
                            </td>
                            <td style={{ fontSize: '0.78rem' }}>{log.ipAddress || '-'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={crudModalOpen}
        onClose={() => setCrudModalOpen(false)}
        title={editingProductId ? 'Edit Kshoni Tote Bag' : 'Add New Kshoni Tote Bag'}
        cardClassName="admin-modal-card"
      >
        <div style={{ marginBottom: '1.25rem' }}>
          <h3 className="serif-heading">{editingProductId ? 'Edit Kshoni Tote Bag' : 'Add New Kshoni Tote Bag'}</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-charcoal-muted)' }}>
            Fill in the tote bag details and Amazon purchase link
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            style={{
              background: 'rgba(231, 76, 60, 0.1)',
              border: '1px solid rgba(231, 76, 60, 0.35)',
              color: '#b02a1e',
              padding: '0.65rem 0.9rem',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.85rem',
              marginBottom: '1rem'
            }}
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleProductSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="prodTitle" className="form-label">Product Title *</label>
            <input
              id="prodTitle"
              type="text"
              className="form-input"
              value={formState.title}
              onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
              placeholder="e.g. Kshoni Sacred Mandala Handcrafted Canvas Bag"
              required
            />
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="prodCategory" className="form-label">Category *</label>
              <select
                id="prodCategory"
                className="form-input"
                value={formState.category}
                onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
                required
              >
                {BAG_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="prodPrice" className="form-label">Price in INR (&#8377;) *</label>
              <input
                id="prodPrice"
                type="number"
                className="form-input"
                min="1"
                value={formState.price}
                onChange={(e) => setFormState((s) => ({ ...s, price: e.target.value }))}
                placeholder="e.g. 699"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="prodImage" className="form-label">Image URL (Canvas/Jute Print) *</label>
            <input
              id="prodImage"
              type="url"
              className="form-input"
              value={formState.imageUrl}
              onChange={(e) => setFormState((s) => ({ ...s, imageUrl: e.target.value }))}
              placeholder="https://images.unsplash.com/..."
              required
            />
            {isSafeHttpUrl(formState.imageUrl) && (
              <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <img
                  src={formState.imageUrl}
                  alt="Preview"
                  style={{ width: '56px', height: '56px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--admin-border)' }}
                />
                <span style={{ fontSize: '0.78rem', color: 'var(--color-charcoal-muted)' }}>Live image preview</span>
              </div>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="prodAmazon" className="form-label">Amazon Purchase Link *</label>
            <input
              id="prodAmazon"
              type="url"
              className="form-input"
              value={formState.amazonUrl}
              onChange={(e) => setFormState((s) => ({ ...s, amazonUrl: e.target.value }))}
              placeholder="https://www.amazon.in/dp/B08XYZ1234?tag=kshoni-21"
              required
            />
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor="prodBadge" className="form-label">Badge Tag (Optional)</label>
              <input
                id="prodBadge"
                type="text"
                className="form-input"
                value={formState.badge}
                onChange={(e) => setFormState((s) => ({ ...s, badge: e.target.value }))}
                placeholder="e.g. Bestseller, Staff Pick"
              />
            </div>

            <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', paddingTop: '1.8rem' }}>
              <input
                id="prodFeatured"
                type="checkbox"
                checked={formState.isFeatured}
                onChange={(e) => setFormState((s) => ({ ...s, isFeatured: e.target.checked }))}
                style={{ width: '18px', height: '18px', accentColor: 'var(--color-forest-primary)' }}
              />
              <label htmlFor="prodFeatured" style={{ fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
                Feature on Homepage
              </label>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="prodDesc" className="form-label">Description *</label>
            <textarea
              id="prodDesc"
              className="form-input"
              rows={3}
              value={formState.description}
              onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
              placeholder="Detailed bag specs, GSM thickness, fabric composition..."
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.25rem' }}>
            <button
              type="button"
              className="btn-demo-pill"
              style={{ padding: '0.7rem 1.2rem', fontSize: '0.88rem', color: 'var(--color-charcoal)', borderColor: 'var(--admin-border)' }}
              onClick={() => setCrudModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" style={{ padding: '0.7rem 1.5rem' }} disabled={savingProduct}>
              <i className="fa-solid fa-floppy-disk" aria-hidden="true" />{' '}
              {savingProduct ? 'Saving...' : 'Save Product'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Product Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Product Deletion"
        cardClassName="admin-modal-card"
      >
        {deleteTarget && (
          <div style={{ textAlign: 'center', padding: '0.75rem 0' }}>
            <div className="brand-icon" style={{ background: '#e74c3c', margin: '0 auto 1rem' }}>
              <i className="fa-solid fa-trash" aria-hidden="true" />
            </div>
            <h3 className="serif-heading" style={{ marginBottom: '0.5rem' }}>Delete Bag from Inventory?</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--color-charcoal-light)', marginBottom: '1.5rem' }}>
              Are you sure you want to permanently remove <strong>{deleteTarget.title}</strong>?
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
              <button
                type="button"
                className="btn-demo-pill"
                style={{ padding: '0.65rem 1.25rem', color: 'var(--color-charcoal)', borderColor: 'var(--admin-border)' }}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-terracotta"
                style={{ background: '#e74c3c' }}
                disabled={deleting}
                onClick={handleConfirmDelete}
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* User Activity Summary Modal */}
      <Modal
        isOpen={Boolean(activityUser)}
        onClose={() => setActivityUser(null)}
        title="Customer Activity Summary"
        cardClassName="admin-modal-card"
      >
        {activityUser && (
          <div>
            <div style={{ marginBottom: '1.25rem', paddingBottom: '1rem', borderBottom: '1px solid var(--admin-border)' }}>
              <h3>{activityUser.name}</h3>
              <p style={{ color: 'var(--color-charcoal-muted)', fontSize: '0.88rem' }}>
                {activityUser.email} &bull; Role: <strong>{(activityUser.role || 'user').toUpperCase()}</strong>
              </p>
            </div>

            {activityLoading ? (
              <Loading message="Loading customer activity..." />
            ) : (
              <>
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <i className="fa-solid fa-heart" style={{ color: 'var(--color-terracotta)' }} aria-hidden="true" />
                    Favorited Bags ({activityUser.favorites?.length || 0})
                  </h4>
                  {!activityUser.favorites?.length ? (
                    <p style={{ color: 'var(--color-charcoal-muted)', fontSize: '0.85rem', padding: '0.5rem 0' }}>
                      No favorites yet.
                    </p>
                  ) : (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                        gap: '0.75rem',
                        marginTop: '0.5rem'
                      }}
                    >
                      {activityUser.favorites.map((item) => (
                        <div
                          key={item._id || item.id}
                          style={{
                            display: 'flex',
                            gap: '0.6rem',
                            alignItems: 'center',
                            background: 'var(--color-canvas-bg)',
                            padding: '0.5rem',
                            borderRadius: 'var(--radius-sm)'
                          }}
                        >
                          <img
                            src={isSafeHttpUrl(item.imageUrl) ? item.imageUrl : FALLBACK_IMG}
                            alt={item.title}
                            style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px' }}
                          />
                          <div style={{ fontSize: '0.82rem', overflow: 'hidden' }}>
                            <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.title}
                            </div>
                            <div style={{ color: 'var(--color-forest-dark)' }}>{formatPrice(item.price)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 style={{ fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <i className="fa-solid fa-bookmark" style={{ color: 'var(--color-gold)' }} aria-hidden="true" />
                    Wishlist Bags ({activityUser.wishlist?.length || 0})
                  </h4>
                  {!activityUser.wishlist?.length ? (
                    <p style={{ color: 'var(--color-charcoal-muted)', fontSize: '0.85rem', padding: '0.5rem 0' }}>
                      No wishlist items yet.
                    </p>
                  ) : (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                        gap: '0.75rem',
                        marginTop: '0.5rem'
                      }}
                    >
                      {activityUser.wishlist.map((item) => (
                        <div
                          key={item._id || item.id}
                          style={{
                            display: 'flex',
                            gap: '0.6rem',
                            alignItems: 'center',
                            background: 'var(--color-canvas-bg)',
                            padding: '0.5rem',
                            borderRadius: 'var(--radius-sm)'
                          }}
                        >
                          <img
                            src={isSafeHttpUrl(item.imageUrl) ? item.imageUrl : FALLBACK_IMG}
                            alt={item.title}
                            style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px' }}
                          />
                          <div style={{ fontSize: '0.82rem', overflow: 'hidden' }}>
                            <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.title}
                            </div>
                            <div style={{ color: 'var(--color-forest-dark)' }}>{formatPrice(item.price)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ marginTop: '1.5rem' }}>
                  <h4 style={{ fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <i className="fa-solid fa-bag-shopping" style={{ color: 'var(--color-forest-primary)' }} aria-hidden="true" />
                    Shopping Bag ({activityUser.cart?.itemCount || 0} bags &bull; {formatPrice(activityUser.cart?.total || 0)})
                  </h4>
                  {!activityUser.cart?.items?.length ? (
                    <p style={{ color: 'var(--color-charcoal-muted)', fontSize: '0.85rem', padding: '0.5rem 0' }}>
                      Shopping bag is currently empty.
                    </p>
                  ) : (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                        gap: '0.75rem',
                        marginTop: '0.5rem'
                      }}
                    >
                      {activityUser.cart.items.map((item) => (
                        <div
                          key={item._id || item.productId}
                          style={{
                            display: 'flex',
                            gap: '0.6rem',
                            alignItems: 'center',
                            background: 'var(--color-canvas-bg)',
                            padding: '0.5rem',
                            borderRadius: 'var(--radius-sm)'
                          }}
                        >
                          <img
                            src={isSafeHttpUrl(item.imageUrl) ? item.imageUrl : FALLBACK_IMG}
                            alt={item.title}
                            style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px' }}
                          />
                          <div style={{ fontSize: '0.82rem', overflow: 'hidden' }}>
                            <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.title}
                            </div>
                            <div style={{ color: 'var(--color-forest-dark)' }}>
                              Qty: <strong>{item.quantity}</strong> &bull; {formatPrice(item.lineTotal)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Role Toggle Confirmation Modal */}
      <Modal
        isOpen={Boolean(roleConfirmTarget)}
        onClose={() => setRoleConfirmTarget(null)}
        title="Confirm Role Update"
        cardClassName="admin-modal-card"
      >
        {roleConfirmTarget && (
          <div style={{ textAlign: 'center', padding: '0.75rem 0' }}>
            <h3 className="serif-heading" style={{ marginBottom: '0.5rem' }}>Change User Role?</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--color-charcoal-light)', marginBottom: '1.5rem' }}>
              Change <strong>{roleConfirmTarget.name}</strong> ({roleConfirmTarget.email}) to{' '}
              <strong>{roleConfirmTarget.role === 'admin' ? 'USER' : 'ADMIN'}</strong>?
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem' }}>
              <button
                type="button"
                className="btn-demo-pill"
                style={{ padding: '0.65rem 1.25rem', color: 'var(--color-charcoal)', borderColor: 'var(--admin-border)' }}
                onClick={() => setRoleConfirmTarget(null)}
              >
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={handleConfirmRoleChange}>
                Confirm Change
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Admin Impersonation Confirmation & Reauthentication Modal */}
      <Modal
        isOpen={Boolean(impersonateTarget)}
        onClose={closeImpersonateModal}
        title="Confirm Customer Impersonation"
        cardClassName="admin-modal-card"
      >
        {impersonateTarget && (
          <form onSubmit={handleStartImpersonation} noValidate>
            <div style={{ marginBottom: '1.25rem' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  background: 'rgba(155, 44, 26, 0.1)',
                  color: '#9b2c1a',
                  padding: '0.3rem 0.75rem',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  marginBottom: '0.6rem'
                }}
              >
                <i className="fa-solid fa-user-secret" aria-hidden="true" /> READ-ONLY &bull; 15-MINUTE SESSION
              </div>
              <h3 className="serif-heading">
                Impersonate {impersonateTarget.name}
              </h3>
              <p style={{ fontSize: '0.86rem', color: 'var(--color-charcoal-light)', marginTop: '0.25rem' }}>
                Target customer: <strong>{impersonateTarget.email}</strong>. Your administrator session stays
                preserved, all activity is recorded in the immutable audit log, and writes/sensitive changes are
                blocked by default.
              </p>
            </div>

            {impError && (
              <div
                role="alert"
                style={{
                  background: 'rgba(231, 76, 60, 0.1)',
                  border: '1px solid rgba(231, 76, 60, 0.35)',
                  color: '#b02a1e',
                  padding: '0.65rem 0.9rem',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.85rem',
                  marginBottom: '1rem'
                }}
              >
                {impError}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="impReason" className="form-label">
                Mandatory Support / Audit Reason * (min 10 characters)
              </label>
              <textarea
                id="impReason"
                className="form-input"
                rows={3}
                value={impReason}
                onChange={(e) => setImpReason(e.target.value)}
                placeholder="e.g. Investigating reported favorites display issue for ticket #1042"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="impPassword" className="form-label">
                Re-enter Your Administrator Password *
              </label>
              <input
                id="impPassword"
                type="password"
                className="form-input"
                value={impPassword}
                onChange={(e) => setImpPassword(e.target.value)}
                placeholder="Confirm administrator password"
                autoComplete="current-password"
                required
              />
            </div>

            <div className="form-group" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
              <input
                id="impConfirmed"
                type="checkbox"
                checked={impConfirmed}
                onChange={(e) => setImpConfirmed(e.target.checked)}
                style={{ width: '18px', height: '18px', marginTop: '2px', accentColor: '#9b2c1a' }}
              />
              <label htmlFor="impConfirmed" style={{ fontSize: '0.85rem', cursor: 'pointer', lineHeight: 1.45 }}>
                I confirm this impersonation is authorized for customer support/troubleshooting and understand every
                action will be logged under my administrator identity.
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.25rem' }}>
              <button
                type="button"
                className="btn-demo-pill"
                style={{ padding: '0.65rem 1.2rem', color: 'var(--color-charcoal)', borderColor: 'var(--admin-border)' }}
                onClick={closeImpersonateModal}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-terracotta"
                style={{ background: '#9b2c1a' }}
                disabled={impSubmitting}
              >
                <i className="fa-solid fa-user-secret" aria-hidden="true" />{' '}
                {impSubmitting ? 'Verifying...' : 'Start Impersonation'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
