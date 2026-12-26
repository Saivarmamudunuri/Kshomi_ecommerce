import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, useLocation, useNavigate, Link } from 'react-router-dom';
import { ToastProvider, useToast } from './components/Toast';
import { AuthProvider } from './context/AuthContext';
import { WishlistProvider, useWishlist } from './context/WishlistContext';
import { CartProvider, useCart } from './context/CartContext';
import useAuth from './hooks/useAuth';
import useProducts from './hooks/useProducts';
import Navbar from './components/Navbar';
import ImpersonationBanner from './components/ImpersonationBanner';
import CartQuantityControl from './components/CartQuantityControl';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import AdminDashboard from './pages/AdminDashboard';
import NotFound from './pages/NotFound';
import Unauthorized from './pages/Unauthorized';
import { formatPrice, buildWhatsAppUrl, isSafeHttpUrl } from './utils/helpers';
import { trackAmazonClick } from './services/productService';

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80';

function SlideOverDrawer({ drawerType, onClose, catalogPatch }) {
  const { user, isAuthenticated, isImpersonating } = useAuth();
  const { favorites, wishlist, toggleFavorite, toggleWishlist } = useWishlist();
  const {
    cartItems,
    cartQuantities,
    cartLoading,
    subtotal,
    total,
    updateQuantity,
    incrementItem,
    decrementItem,
    removeFromCart,
    clearCart,
    addToCart
  } = useCart();
  const { showToast } = useToast();

  useEffect(() => {
    if (!drawerType) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawerType, onClose]);

  if (!drawerType) return null;

  const isCart = drawerType === 'cart';
  const isFav = drawerType === 'favorites';
  const items = isFav ? favorites : wishlist;

  const handleAmazonRedirect = async (item) => {
    const pid = item._id || item.id;
    if (isSafeHttpUrl(item.amazonUrl)) {
      window.open(item.amazonUrl, '_blank', 'noopener,noreferrer');
    }
    try {
      const data = await trackAmazonClick(pid);
      if (data?.success) {
        catalogPatch(pid, { salesCount: data.salesCount });
      }
    } catch {
      // Non-blocking
    }
    showToast('Redirecting to Amazon...', 'amazon');
  };

  const drawerTitle = isCart
    ? 'My Shopping Bag'
    : isFav
      ? 'My Favorite Bags'
      : 'My Saved Wishlist';

  return (
    <div
      className="drawer-backdrop show"
      role="dialog"
      aria-modal="true"
      aria-label={drawerTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-header">
          <h3 className="drawer-title">{drawerTitle}</h3>
          <button
            type="button"
            className="modal-close-btn"
            style={{ position: 'static' }}
            onClick={onClose}
            aria-label="Close drawer"
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>

        <div className="drawer-body">
          {!isCart && !isAuthenticated ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--color-charcoal-muted)' }}>
              <i className={`fa-regular ${isFav ? 'fa-heart' : 'fa-bookmark'}`} style={{ fontSize: '2.5rem', marginBottom: '1rem' }} aria-hidden="true" />
              <h4>Sign in to view your {drawerType}</h4>
              <p style={{ fontSize: '0.85rem', margin: '0.6rem 0 1.25rem' }}>
                Your favorites and wishlist stay synced with your Kshoni account.
              </p>
              <Link to="/login" className="btn-primary" onClick={onClose}>
                Sign In
              </Link>
            </div>
          ) : isCart ? (
            cartLoading ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--color-charcoal-muted)' }}>
                <i className="fa-solid fa-circle-notch fa-spin" style={{ fontSize: '2rem', marginBottom: '0.75rem' }} aria-hidden="true" />
                <h4>Loading your shopping bag...</h4>
              </div>
            ) : cartItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--color-charcoal-muted)' }}>
                <i className="fa-solid fa-bag-shopping" style={{ fontSize: '2.5rem', marginBottom: '1rem' }} aria-hidden="true" />
                <h4>Your shopping bag is empty</h4>
                <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
                  {isAuthenticated
                    ? `Items you add are saved to ${user?.name || 'your'}'s account automatically.`
                    : 'Explore handcrafted canvas and jute totes to add items here. Sign in to save your bag to your account.'}
                </p>
              </div>
            ) : (
              <>
                <div
                  style={{
                    fontSize: '0.78rem',
                    color: 'var(--color-forest-primary)',
                    background: 'rgba(44, 74, 62, 0.08)',
                    padding: '0.45rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem'
                  }}
                >
                  <i className={`fa-solid ${isAuthenticated ? 'fa-user-check' : 'fa-user'}`} aria-hidden="true" />
                  <span>
                    {isAuthenticated
                      ? isImpersonating
                        ? `Viewing ${user?.name}'s bag (Read-Only)`
                        : `Synced to ${user?.name}'s account`
                      : 'Guest bag — sign in to keep it tied to your account'}
                  </span>
                </div>
                {cartItems.map((item) => (
                  <div className="drawer-item" key={item._id}>
                    <img
                      className="drawer-item-img"
                      src={isSafeHttpUrl(item.imageUrl) ? item.imageUrl : FALLBACK_IMG}
                      alt={item.title}
                    />
                    <div className="drawer-item-info">
                      <h4 className="drawer-item-title">{item.title}</h4>
                      <div className="drawer-item-price">
                        {formatPrice(item.price)} &times; {item.quantity} ={' '}
                        <strong>{formatPrice(item.price * item.quantity)}</strong>
                      </div>
                      <div className="drawer-item-actions" style={{ flexWrap: 'wrap' }}>
                        <div className="cart-qty-controls">
                          <button
                            type="button"
                            className="cart-qty-btn"
                            aria-label={`Decrease quantity of ${item.title}`}
                            onClick={() => updateQuantity(item._id, item.quantity - 1)}
                          >
                            &minus;
                          </button>
                          <span style={{ fontSize: '0.85rem', fontWeight: 700, minWidth: '18px', textAlign: 'center' }}>
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            className="cart-qty-btn"
                            aria-label={`Increase quantity of ${item.title}`}
                            onClick={() => updateQuantity(item._id, item.quantity + 1)}
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          className="btn-demo-pill"
                          style={{ color: '#e74c3c', borderColor: '#e74c3c' }}
                          onClick={() => removeFromCart(item._id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )
          ) : items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--color-charcoal-muted)' }}>
              <i className={`fa-regular ${isFav ? 'fa-heart' : 'fa-bookmark'}`} style={{ fontSize: '2.5rem', marginBottom: '1rem' }} aria-hidden="true" />
              <h4>No items saved yet</h4>
              <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
                Explore the Kshoni collection and save your favorite eco totes.
              </p>
            </div>
          ) : (
            items.map((p) => {
              const pid = p._id || p.id;
              return (
                <div className="drawer-item" key={pid}>
                  <img
                    className="drawer-item-img"
                    src={isSafeHttpUrl(p.imageUrl) ? p.imageUrl : FALLBACK_IMG}
                    alt={p.title}
                  />
                  <div className="drawer-item-info">
                    <h4 className="drawer-item-title">{p.title}</h4>
                    <div className="drawer-item-price">{formatPrice(p.price)}</div>
                    <div className="drawer-item-actions" style={{ flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-amazon-buy"
                        style={{ padding: '0.4rem 0.75rem', fontSize: '0.78rem' }}
                        onClick={() => handleAmazonRedirect(p)}
                      >
                        <i className="fa-brands fa-amazon" aria-hidden="true" /> Buy
                      </button>
                      <CartQuantityControl
                        product={p}
                        quantity={cartQuantities[String(pid)] || 0}
                        label="Add to Bag"
                        compact
                        onAdd={addToCart}
                        onIncrement={incrementItem}
                        onDecrement={decrementItem}
                      />
                      <button
                        type="button"
                        className="btn-demo-pill"
                        style={{ color: '#e74c3c', borderColor: '#e74c3c' }}
                        onClick={() =>
                          isFav ? toggleFavorite(p, catalogPatch) : toggleWishlist(p, catalogPatch)
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {isCart && cartItems.length > 0 && (
          <div className="drawer-footer">
            <div className="cart-summary-row">
              <span>Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div className="cart-summary-row">
              <span>Eco Packaging</span>
              <span>Complimentary</span>
            </div>
            <div className="cart-summary-total">
              <span>Estimated Total</span>
              <span>{formatPrice(total)}</span>
            </div>

            <div className="checkout-pending-note">
              <strong>Checkout &amp; payment integration is pending.</strong> Use &ldquo;Buy on Amazon&rdquo; on
              individual items or send your bag inquiry directly to Kshoni on WhatsApp.
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.85rem' }}>
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary"
                style={{ flex: 1, justifyContent: 'center', fontSize: '0.85rem' }}
              >
                <i className="fa-brands fa-whatsapp" aria-hidden="true" /> Order Inquiry
              </a>
              <button
                type="button"
                className="btn-demo-pill"
                style={{ color: 'var(--color-charcoal)', borderColor: 'var(--color-canvas-border)' }}
                onClick={clearCart}
              >
                Clear Bag
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AppShell() {
  const { user, isAdmin, logout } = useAuth();
  const { showToast } = useToast();
  const { favoriteIds, wishlistIds, favoritesCount, wishlistCount, toggleFavorite, toggleWishlist } =
    useWishlist();
  const { cartQuantities, cartCount, addToCart, incrementItem, decrementItem } = useCart();

  const [drawerType, setDrawerType] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();
  const isAdminRoute = location.pathname.startsWith('/admin');

  const catalogState = useProducts({ userId: user?._id || null });

  const handleLogout = useCallback(async () => {
    await logout();
    setDrawerType(null);
    showToast('You have been signed out.', 'success');
    if (isAdminRoute) {
      navigate('/');
    }
  }, [isAdminRoute, logout, navigate, showToast]);

  const handleToggleFavorite = useCallback(
    (product) => toggleFavorite(product, catalogState.patchProduct),
    [catalogState.patchProduct, toggleFavorite]
  );

  const handleToggleWishlist = useCallback(
    (product) => toggleWishlist(product, catalogState.patchProduct),
    [catalogState.patchProduct, toggleWishlist]
  );

  return (
    <>
      <ImpersonationBanner />
      {!isAdminRoute && (
        <Navbar
          user={user}
          isAdmin={isAdmin}
          favoritesCount={favoritesCount}
          wishlistCount={wishlistCount}
          cartCount={cartCount}
          activeCategory={catalogState.category}
          onSelectCategory={catalogState.setCategory}
          onOpenFavorites={() => setDrawerType('favorites')}
          onOpenWishlist={() => setDrawerType('wishlist')}
          onOpenCart={() => setDrawerType('cart')}
          onLogout={handleLogout}
        />
      )}

      <Routes>
        <Route
          path="/"
          element={
            <Home
              catalogState={catalogState}
              favoriteIds={favoriteIds}
              wishlistIds={wishlistIds}
              cartQuantities={cartQuantities}
              onToggleFavorite={handleToggleFavorite}
              onToggleWishlist={handleToggleWishlist}
              onAddToCart={addToCart}
              onIncrementCart={incrementItem}
              onDecrementCart={decrementItem}
            />
          }
        />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute requireAdmin>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="*" element={<NotFound />} />
      </Routes>

      {!isAdminRoute && <Footer onSelectCategory={catalogState.setCategory} />}

      <SlideOverDrawer
        drawerType={drawerType}
        onClose={() => setDrawerType(null)}
        catalogPatch={catalogState.patchProduct}
      />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <WishlistProvider>
          <CartProvider>
            <AppShell />
          </CartProvider>
        </WishlistProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
