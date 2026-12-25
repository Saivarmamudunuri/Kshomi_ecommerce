import React from 'react';

export function ProductSkeletonGrid({ count = 6 }) {
  return (
    <div className="product-grid" aria-label="Loading products">
      {Array.from({ length: count }).map((_, idx) => (
        <div className="skeleton-card" key={idx}>
          <div className="skeleton-media skeleton-shimmer" />
          <div className="skeleton-body">
            <div className="skeleton-line short skeleton-shimmer" />
            <div className="skeleton-line medium skeleton-shimmer" />
            <div className="skeleton-line skeleton-shimmer" />
            <div className="skeleton-line btn skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Loading({ message = 'Loading Kshoni...', fullScreen = false }) {
  return (
    <div
      className="catalog-empty"
      style={
        fullScreen
          ? { minHeight: '60vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }
          : undefined
      }
      role="status"
      aria-live="polite"
    >
      <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true" />
      <h3>{message}</h3>
      <p>Curating handcrafted canvas and jute totes</p>
    </div>
  );
}
