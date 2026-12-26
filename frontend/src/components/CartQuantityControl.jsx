import React from 'react';

const MAX_QTY = 99;

/**
 * Displays "Add to Bag" when quantity is 0, and seamlessly transforms into
 * a numeric (- count +) stepper once the bag is in the user's cart.
 */
export default function CartQuantityControl({
  product,
  quantity = 0,
  label = 'Add to Bag',
  compact = false,
  disabled = false,
  onAdd,
  onIncrement,
  onDecrement
}) {
  if (quantity > 0) {
    return (
      <div
        className={`card-qty-stepper ${compact ? 'compact' : ''}`}
        role="group"
        aria-label={`Quantity controls for ${product.title}`}
      >
        <button
          type="button"
          className="card-qty-btn"
          aria-label={`Decrease quantity of ${product.title}`}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            onDecrement?.(product);
          }}
        >
          <i className={`fa-solid ${quantity === 1 ? 'fa-trash-can' : 'fa-minus'}`} aria-hidden="true" />
        </button>

        <span
          className="card-qty-value"
          aria-live="polite"
          aria-label={`${quantity} in bag`}
        >
          {quantity}
        </span>

        <button
          type="button"
          className="card-qty-btn"
          aria-label={`Increase quantity of ${product.title}`}
          disabled={disabled || quantity >= MAX_QTY}
          onClick={(e) => {
            e.stopPropagation();
            onIncrement?.(product);
          }}
        >
          <i className="fa-solid fa-plus" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      className="btn-add-cart"
      style={compact ? { padding: '0.4rem 0.75rem', fontSize: '0.78rem' } : undefined}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onAdd?.(product);
      }}
    >
      <i className="fa-solid fa-bag-shopping" aria-hidden="true" /> {label}
    </button>
  );
}
