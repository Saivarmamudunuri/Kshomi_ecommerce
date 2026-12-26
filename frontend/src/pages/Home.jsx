import React, { useState, useEffect, useCallback } from 'react';
import {
  buildWhatsAppUrl,
  formatPrice,
  calculateMrp,
  isSafeHttpUrl
} from '../utils/helpers';
import CategoryFilter from '../components/CategoryFilter';
import SearchBar from '../components/SearchBar';
import SortProducts from '../components/SortProducts';
import ProductGrid from '../components/ProductGrid';
import ProductCard from '../components/ProductCard';
import CartQuantityControl from '../components/CartQuantityControl';
import Modal from '../components/Modal';
import { trackAmazonClick } from '../services/productService';
import { useToast } from '../components/Toast';
import useAuth from '../hooks/useAuth';

const RECENT_STORAGE_KEY = 'kshoni_recently_viewed';
const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80';

export default function Home({
  catalogState,
  favoriteIds = new Set(),
  wishlistIds = new Set(),
  cartQuantities = {},
  onToggleFavorite,
  onToggleWishlist,
  onAddToCart,
  onIncrementCart,
  onDecrementCart
}) {
  const { showToast } = useToast();
  const { isImpersonating } = useAuth();
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(0);
  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      const saved = localStorage.getItem(RECENT_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const {
    products,
    featuredProducts,
    category,
    setCategory,
    searchInput,
    setSearchInput,
    sort,
    setSort,
    loading,
    error,
    refetch,
    patchProduct,
    resetFilters
  } = catalogState;

  useEffect(() => {
    setActiveGalleryIndex(0);
  }, [quickViewProduct]);

  const handleOpenQuickView = useCallback((product) => {
    setQuickViewProduct(product);
    const pid = product._id || product.id;
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((item) => (item._id || item.id) !== pid);
      const next = [product, ...filtered].slice(0, 4);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }, []);

  const handleAmazonBuy = useCallback(
    async (product) => {
      const pid = product._id || product.id;
      if (isSafeHttpUrl(product.amazonUrl)) {
        window.open(product.amazonUrl, '_blank', 'noopener,noreferrer');
      } else {
        showToast('Invalid external purchase link for this item.', 'error');
        return;
      }

      if (isImpersonating) {
        showToast('Read-only impersonation mode: Amazon click tracking is disabled.', 'info');
        return;
      }

      try {
        const data = await trackAmazonClick(pid);
        if (data?.success) {
          patchProduct(pid, { salesCount: data.salesCount });
          if (quickViewProduct && (quickViewProduct._id || quickViewProduct.id) === pid) {
            setQuickViewProduct((prev) => (prev ? { ...prev, salesCount: data.salesCount } : null));
          }
        }
      } catch {
        // Non-blocking analytics failure
      }

      showToast('Redirecting to Amazon... Thank you for choosing sustainable Kshoni totes!', 'amazon');
    },
    [isImpersonating, patchProduct, quickViewProduct, showToast]
  );

  const getGalleryImages = (product) => {
    if (!product) return [];
    const primary = isSafeHttpUrl(product.imageUrl) ? product.imageUrl : FALLBACK_IMG;
    if (Array.isArray(product.images) && product.images.length > 0) {
      return product.images.filter(isSafeHttpUrl);
    }
    return [
      primary,
      'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1598532163257-ae3c6b2524b6?auto=format&fit=crop&w=800&q=80'
    ];
  };

  const galleryImages = getGalleryImages(quickViewProduct);
  const showFeaturedStrip = category === 'All' && !searchInput.trim() && featuredProducts.length > 0;

  return (
    <>
      <section className="hero-section">
        <div className="hero-shape-1" />
        <div className="hero-shape-2" />
        <div className="container hero-grid">
          <div className="hero-content">
            <div className="hero-badge">
              <i className="fa-solid fa-seedling" aria-hidden="true" /> 100% Biodegradable &amp; Organic
            </div>
            <h1 className="hero-title">
              Wear Nature. <br />
              Carry <span>Purpose</span>.
            </h1>
            <p className="hero-subtitle">
              Handcrafted unbleached cotton canvas and rustic woven jute bags adorned with artistic prints, spiritual
              mandalas, and vibrant botanicals. Zero plastic, zero compromise on elegance.
            </p>

            <div className="hero-buttons">
              <a
                href="#catalog"
                className="btn-primary"
                style={{ padding: '0.9rem 1.8rem', fontSize: '1rem' }}
              >
                <i className="fa-solid fa-bag-shopping" aria-hidden="true" /> Explore Collection
              </a>
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-terracotta"
                style={{ padding: '0.9rem 1.8rem', fontSize: '1rem' }}
              >
                <i className="fa-brands fa-whatsapp" aria-hidden="true" /> Custom / Bulk Orders
              </a>
            </div>

            <div className="hero-trust-bar">
              <div className="trust-item">
                <div className="trust-icon">
                  <i className="fa-solid fa-leaf" aria-hidden="true" />
                </div>
                <div className="trust-text">
                  <h4>Organic Canvas</h4>
                  <p>Heavy 14-18oz unbleached cotton</p>
                </div>
              </div>
              <div className="trust-item">
                <div className="trust-icon">
                  <i className="fa-brands fa-amazon" aria-hidden="true" />
                </div>
                <div className="trust-text">
                  <h4>Amazon Prime</h4>
                  <p>Fast doorstep delivery &amp; trust</p>
                </div>
              </div>
              <div className="trust-item">
                <div className="trust-icon">
                  <i className="fa-solid fa-hand-holding-heart" aria-hidden="true" />
                </div>
                <div className="trust-text">
                  <h4>Artisanal Prints</h4>
                  <p>Non-toxic azo-free eco dyes</p>
                </div>
              </div>
            </div>
          </div>

          <div className="hero-image-wrap">
            <div className="hero-card-featured">
              <img
                className="hero-img"
                src="https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80"
                alt="Kshoni Handcrafted Canvas Tote"
              />
              <div className="floating-eco-pill">
                <div className="user-avatar" style={{ background: 'var(--color-terracotta)' }}>
                  <i className="fa-solid fa-award" aria-hidden="true" />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>15,000+ Totes Loved</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-charcoal-muted)' }}>
                    Replacing 450,000+ plastic bags
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="catalog-section" id="catalog">
        <div className="container">
          <div className="catalog-header">
            <span className="section-tag">Eco-Conscious Bag Collection</span>
            <h2 className="section-title">Explore Kshoni Handcrafted Bags</h2>
            <p className="section-description">
              From intricate spiritual mandala canvas totes to thermal-insulated jute lunch carriers and heavy-duty
              weekend shoppers.
            </p>
          </div>

          {showFeaturedStrip && (
            <div className="featured-strip">
              <div className="featured-strip-header">
                <h3 className="featured-strip-title">Featured Artisanal Picks</h3>
                <span style={{ fontSize: '0.85rem', color: 'var(--color-charcoal-muted)' }}>
                  Most-loved handcrafted canvas &amp; jute editions
                </span>
              </div>
              <div className="product-grid">
                {featuredProducts.map((product) => {
                  const pid = product._id || product.id;
                  return (
                    <ProductCard
                      key={`feat-${pid}`}
                      product={product}
                      isFavorited={Boolean(product.isFavorited || favoriteIds.has(pid))}
                      isWishlisted={Boolean(product.isWishlisted || wishlistIds.has(pid))}
                      cartQuantity={cartQuantities[String(pid)] || 0}
                      onToggleFavorite={onToggleFavorite}
                      onToggleWishlist={onToggleWishlist}
                      onAmazonBuy={handleAmazonBuy}
                      onQuickView={handleOpenQuickView}
                      onAddToCart={onAddToCart}
                      onIncrementCart={onIncrementCart}
                      onDecrementCart={onDecrementCart}
                    />
                  );
                })}
              </div>
            </div>
          )}

          <div className="filter-toolbar">
            <div className="filter-row-top">
              <CategoryFilter activeCategory={category} onSelectCategory={setCategory} />
              <div className="filter-controls">
                <SearchBar value={searchInput} onChange={setSearchInput} />
                <SortProducts value={sort} onChange={setSort} />
              </div>
            </div>

            <div className="filter-row-bottom">
              <span>
                {loading
                  ? 'Loading catalog...'
                  : `${products.length} ${products.length === 1 ? 'Product' : 'Products'} Found`}
              </span>
              <span>
                Click <strong>&ldquo;Buy on Amazon&rdquo;</strong> for doorstep delivery or add to your Kshoni bag
              </span>
            </div>
          </div>

          <ProductGrid
            products={products}
            loading={loading}
            error={error}
            favoriteIds={favoriteIds}
            wishlistIds={wishlistIds}
            cartQuantities={cartQuantities}
            onRetry={refetch}
            onResetFilters={resetFilters}
            onToggleFavorite={onToggleFavorite}
            onToggleWishlist={onToggleWishlist}
            onAmazonBuy={handleAmazonBuy}
            onQuickView={handleOpenQuickView}
            onAddToCart={onAddToCart}
            onIncrementCart={onIncrementCart}
            onDecrementCart={onDecrementCart}
          />
        </div>
      </section>

      {recentlyViewed.length > 0 && (
        <section className="recently-viewed-section">
          <div className="container">
            <span className="section-tag">Continue Exploring</span>
            <h3 className="featured-strip-title">Recently Viewed Bags</h3>
            <div className="recently-viewed-grid">
              {recentlyViewed.map((item) => {
                const pid = item._id || item.id;
                const safeImg = isSafeHttpUrl(item.imageUrl) ? item.imageUrl : FALLBACK_IMG;
                return (
                  <button
                    key={`recent-${pid}`}
                    type="button"
                    className="recent-mini-card"
                    onClick={() => handleOpenQuickView(item)}
                  >
                    <img src={safeImg} alt={item.title} loading="lazy" />
                    <div className="recent-mini-info">
                      <div className="recent-mini-title">{item.title}</div>
                      <div className="recent-mini-price">{formatPrice(item.price)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section
        className="catalog-section"
        id="story"
        style={{ background: '#FAF7F2', borderTop: '1px solid var(--color-canvas-border)' }}
      >
        <div className="container" style={{ maxWidth: '980px', textAlign: 'center' }}>
          <span className="section-tag">Rooted in Earth</span>
          <h2 className="section-title">Why &ldquo;Kshoni&rdquo;?</h2>
          <p
            style={{
              fontSize: '1.1rem',
              lineHeight: 1.8,
              color: 'var(--color-charcoal-light)',
              marginBottom: '2rem'
            }}
          >
            In ancient Sanskrit, <strong>Kshoni (क्षोणी)</strong> signifies the sacred Mother Earth &mdash; the cradle
            of all living flora and fauna. Every Kshoni canvas and jute tote is crafted to protect this earth by
            eliminating plastic bags. We celebrate Indian heritage through mindful mandala prints, bohemian florals,
            and minimal utility bags built to endure for years.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '1.5rem',
              textAlign: 'left',
              marginTop: '2rem'
            }}
          >
            <div
              style={{
                background: '#fff',
                padding: '1.5rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-canvas-border)'
              }}
            >
              <div style={{ color: 'var(--color-forest-primary)', fontSize: '1.8rem', marginBottom: '0.5rem' }}>
                <i className="fa-solid fa-recycle" aria-hidden="true" />
              </div>
              <h4 style={{ fontSize: '1.05rem', marginBottom: '0.35rem' }}>Zero Synthetic Fibers</h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--color-charcoal-muted)' }}>
                Woven solely with unbleached organic cotton yarns and golden jute, completely free from microplastics.
              </p>
            </div>

            <div
              style={{
                background: '#fff',
                padding: '1.5rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-canvas-border)'
              }}
            >
              <div style={{ color: 'var(--color-terracotta)', fontSize: '1.8rem', marginBottom: '0.5rem' }}>
                <i className="fa-solid fa-fill-drip" aria-hidden="true" />
              </div>
              <h4 style={{ fontSize: '1.05rem', marginBottom: '0.35rem' }}>Azo-Free Pigments</h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--color-charcoal-muted)' }}>
                Printed using non-toxic water-based soy pigments that are gentle on your skin and wash waterways cleanly.
              </p>
            </div>

            <div
              style={{
                background: '#fff',
                padding: '1.5rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-canvas-border)'
              }}
            >
              <div style={{ color: 'var(--color-gold)', fontSize: '1.8rem', marginBottom: '0.5rem' }}>
                <i className="fa-solid fa-users" aria-hidden="true" />
              </div>
              <h4 style={{ fontSize: '1.05rem', marginBottom: '0.35rem' }}>Fair Artisan Wages</h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--color-charcoal-muted)' }}>
                Handcrafted by skilled craftswomen collectives across rural clusters, supporting ethical livelihoods.
              </p>
            </div>
          </div>
        </div>
      </section>

      <a
        href={buildWhatsAppUrl()}
        target="_blank"
        rel="noopener noreferrer"
        className="whatsapp-fab"
        title="Chat with Kshoni on WhatsApp"
        aria-label="Chat with Kshoni on WhatsApp"
      >
        <span className="whatsapp-tooltip">Chat with Kshoni Support</span>
        <div className="whatsapp-pill-btn">
          <div className="whatsapp-pulse-ring" />
          <i className="fa-brands fa-whatsapp" aria-hidden="true" />
        </div>
      </a>

      <Modal
        isOpen={Boolean(quickViewProduct)}
        onClose={() => setQuickViewProduct(null)}
        title={quickViewProduct?.title || 'Product Quick View'}
      >
        {quickViewProduct && (
          <div className="quickview-layout">
            <div className="quickview-gallery">
              <div className="quickview-image-wrap">
                <img
                  className="quickview-img"
                  src={galleryImages[activeGalleryIndex] || FALLBACK_IMG}
                  alt={quickViewProduct.title}
                />
              </div>
              {galleryImages.length > 1 && (
                <div className="quickview-thumbs" role="group" aria-label="Product gallery thumbnails">
                  {galleryImages.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      className={`quickview-thumb-btn ${activeGalleryIndex === idx ? 'active' : ''}`}
                      onClick={() => setActiveGalleryIndex(idx)}
                      aria-label={`View image ${idx + 1}`}
                    >
                      <img src={imgUrl} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="quickview-details">
              <span className="quickview-category">{quickViewProduct.category}</span>
              <h2 className="quickview-title">{quickViewProduct.title}</h2>

              <div className="quickview-price-bar">
                <span className="quickview-price">{formatPrice(quickViewProduct.price)}</span>
                <span className="product-mrp">{formatPrice(calculateMrp(quickViewProduct.price))}</span>
                <span className={`card-badge ${quickViewProduct.badge ? '' : 'bestseller'}`}>
                  {quickViewProduct.badge || 'Eco Verified'}
                </span>
              </div>

              <p className="quickview-desc">{quickViewProduct.description}</p>

              <ul className="quickview-features">
                <li>
                  <i className="fa-solid fa-leaf" aria-hidden="true" /> 100% Unbleached Eco Cotton &amp; Natural Jute
                </li>
                <li>
                  <i className="fa-solid fa-palette" aria-hidden="true" /> Non-toxic azo-free artisanal canvas print
                </li>
                <li>
                  <i className="fa-solid fa-shield-halved" aria-hidden="true" /> Triple-stitched reinforced webbing handles
                </li>
                <li>
                  <i className="fa-solid fa-truck-fast" aria-hidden="true" /> Fulfilled with Amazon Prime Delivery
                </li>
              </ul>

              <div className="quickview-actions">
                <button
                  type="button"
                  className="btn-amazon-buy"
                  onClick={() => handleAmazonBuy(quickViewProduct)}
                >
                  <i className="fa-brands fa-amazon" aria-hidden="true" /> Buy Now on Amazon (
                  {formatPrice(quickViewProduct.price)})
                </button>

                <CartQuantityControl
                  product={quickViewProduct}
                  quantity={cartQuantities[String(quickViewProduct._id || quickViewProduct.id)] || 0}
                  label="Add to Kshoni Bag"
                  onAdd={onAddToCart}
                  onIncrement={onIncrementCart}
                  onDecrement={onDecrementCart}
                />

                <a
                  href={buildWhatsAppUrl(quickViewProduct)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-whatsapp-inquire"
                >
                  <i className="fa-brands fa-whatsapp" aria-hidden="true" /> Inquire on WhatsApp (+91 9494241460)
                </a>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
