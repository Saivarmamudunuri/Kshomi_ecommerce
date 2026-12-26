import React, { memo } from 'react';
import { formatPrice, calculateMrp, buildWhatsAppUrl, isSafeHttpUrl } from '../utils/helpers';
import CartQuantityControl from './CartQuantityControl';

const FALLBACK_BAG_IMAGE =
  'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80';

function ProductCard({
  product,
  isFavorited = false,
  isWishlisted = false,
  cartQuantity = 0,
  onToggleFavorite,
  onToggleWishlist,
  onAmazonBuy,
  onQuickView,
  onAddToCart,
  onIncrementCart,
  onDecrementCart
}) {
  const id = product._id || product.id;
  const badgeText = product.badge || (product.isFeatured ? 'Featured' : '');
  const mrp = calculateMrp(product.price);
  const safeImage = isSafeHttpUrl(product.imageUrl) ? product.imageUrl : FALLBACK_BAG_IMAGE;

  return (
    <article className="product-card" id={`card-${id}`}>
      <div className="card-media">
        {badgeText && (
          <span className={`card-badge ${badgeText.toLowerCase() === 'bestseller' ? 'bestseller' : ''}`}>
            {badgeText}
          </span>
        )}

        <div className="card-actions-floating">
          <button
            type="button"
            className={`btn-icon-float ${isFavorited ? 'active-heart' : ''}`}
            title={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
            aria-label={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
            onClick={(e) => onToggleFavorite?.(product, e)}
          >
            <i className={`${isFavorited ? 'fa-solid' : 'fa-regular'} fa-heart`} aria-hidden="true" />
          </button>

          <button
            type="button"
            className={`btn-icon-float ${isWishlisted ? 'active-wishlist' : ''}`}
            title={isWishlisted ? 'Saved in wishlist' : 'Save to wishlist'}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            onClick={(e) => onToggleWishlist?.(product, e)}
          >
            <i className={`${isWishlisted ? 'fa-solid' : 'fa-regular'} fa-bookmark`} aria-hidden="true" />
          </button>
        </div>

        <img
          className="card-img"
          src={safeImage}
          alt={product.title}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_BAG_IMAGE;
          }}
        />

        <button
          type="button"
          className="btn-quick-view"
          onClick={() => onQuickView?.(product)}
        >
          <i className="fa-solid fa-eye" aria-hidden="true" /> Quick View
        </button>
      </div>

      <div className="card-content">
        <span className="card-category">{product.category}</span>
        <h3 className="card-title" title={product.title}>
          {product.title}
        </h3>
        <p className="card-desc">{product.description}</p>

        <div className="card-metrics">
          <span className="metric-pill">
            <i className="fa-solid fa-heart" aria-hidden="true" /> {product.likesCount || 0}
          </span>
          <span className="metric-pill sales-metric">
            <i className="fa-brands fa-amazon" aria-hidden="true" /> {product.salesCount || 0} Amazon orders
          </span>
        </div>

        <div className="card-footer">
          <div className="price-row">
            <div>
              <span className="product-price">{formatPrice(product.price)}</span>
              <span className="product-mrp">{formatPrice(mrp)}</span>
            </div>
            <span className="eco-guarantee-tag">100% Eco Cotton</span>
          </div>

          <div className="card-cta-group">
            <button
              type="button"
              className="btn-amazon-buy"
              onClick={() => onAmazonBuy?.(product)}
            >
              <i className="fa-brands fa-amazon" aria-hidden="true" /> Buy on Amazon
            </button>

            <CartQuantityControl
              product={product}
              quantity={cartQuantity}
              label="Add to Bag"
              onAdd={onAddToCart}
              onIncrement={onIncrementCart}
              onDecrement={onDecrementCart}
            />
          </div>

          <a
            href={buildWhatsAppUrl(product)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-whatsapp-inquire"
          >
            <i className="fa-brands fa-whatsapp" aria-hidden="true" /> Inquire on WhatsApp
          </a>
        </div>
      </div>
    </article>
  );
}

export default memo(ProductCard);
