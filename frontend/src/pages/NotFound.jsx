import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="container" style={{ padding: '5rem 1.5rem', textAlign: 'center', maxWidth: '620px' }}>
      <div className="brand-icon" style={{ margin: '0 auto 1.25rem', width: '64px', height: '64px', fontSize: '1.8rem' }}>
        <i className="fa-solid fa-compass" aria-hidden="true" />
      </div>
      <h1 style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>404 &mdash; Trail Not Found</h1>
      <p style={{ color: 'var(--color-charcoal-light)', marginBottom: '2rem' }}>
        The page you are looking for does not exist or may have moved. Let&apos;s take you back to the Kshoni collection.
      </p>
      <Link to="/" className="btn-primary">
        <i className="fa-solid fa-arrow-left" aria-hidden="true" /> Back to Storefront
      </Link>
    </main>
  );
}
