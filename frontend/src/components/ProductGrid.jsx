import React from 'react';
import ProductCard from './ProductCard';
import { ProductSkeletonGrid } from './Loading';

export default function ProductGrid({
  products = [],
  loading = false,
  error = '',
  favoriteIds = new Set(),
  wishlistIds = new Set(),
  cartQuantities = {},
  onRetry,
  onResetFilters,
  onToggleFavorite,
  onToggleWishlist,
  onAmazonBuy,
  onQuickView,
  onAddToCart,
  onIncrementCart,
  onDecrementCart
}) {
  if (loading) {
    return <ProductSkeletonGrid count={6} />;
  }

  if (error) {
    return (
      <div className="catalog-error-card" role="alert">
        <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
        <h3>Unable to load Kshoni collection</h3>
        <p style={{ color: 'var(--color-charcoal-light)', margin: '0.5rem 0 1.25rem' }}>{error}</p>
        {onRetry && (
          <button type="button" className="btn-primary" onClick={onRetry}>
            <i className="fa-solid fa-rotate-right" aria-hidden="true" /> Retry Connection
          </button>
        )}
      </div>
    );
  }

  if (!products.length) {
    return (
      <div className="product-grid">
        <div className="catalog-empty">
          <i className="fa-solid fa-bag-shopping" aria-hidden="true" />
          <h3>No matching bags found</h3>
          <p style={{ margin: '0.5rem 0 1.25rem', color: 'var(--color-charcoal-muted)' }}>
            Try refining your search keyword or selecting a different bag category.
          </p>
          {onResetFilters && (
            <button type="button" className="btn-primary" onClick={onResetFilters}>
              Reset All Filters
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="product-grid">
      {products.map((product) => {
        const id = product._id || product.id;
        return (
          <ProductCard
            key={id}
            product={product}
            isFavorited={Boolean(product.isFavorited || favoriteIds.has(id))}
            isWishlisted={Boolean(product.isWishlisted || wishlistIds.has(id))}
            cartQuantity={cartQuantities[String(id)] || 0}
            onToggleFavorite={onToggleFavorite}
            onToggleWishlist={onToggleWishlist}
            onAmazonBuy={onAmazonBuy}
            onQuickView={onQuickView}
            onAddToCart={onAddToCart}
            onIncrementCart={onIncrementCart}
            onDecrementCart={onDecrementCart}
          />
        );
      })}
    </div>
  );
}
