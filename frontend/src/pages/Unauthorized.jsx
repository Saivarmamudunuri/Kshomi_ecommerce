import React from 'react';
import { Link } from 'react-router-dom';

export default function Unauthorized() {
  return (
    <main className="container" style={{ padding: '5rem 1.5rem', textAlign: 'center', maxWidth: '620px' }}>
      <div
        className="brand-icon"
        style={{
          margin: '0 auto 1.25rem',
          width: '64px',
          height: '64px',
          fontSize: '1.8rem',
          background: 'var(--color-terracotta)'
        }}
      >
        <i className="fa-solid fa-shield-halved" aria-hidden="true" />
      </div>
      <h1 style={{ fontSize: '2.4rem', marginBottom: '0.75rem' }}>403 &mdash; Administrator Access Required</h1>
      <p style={{ color: 'var(--color-charcoal-light)', marginBottom: '2rem' }}>
        Your account does not have administrator privileges to access the Kshoni Control Panel.
      </p>
      <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <Link to="/" className="btn-primary">
          <i className="fa-solid fa-store" aria-hidden="true" /> Return to Storefront
        </Link>
        <Link to="/login" className="btn-terracotta">
          <i className="fa-solid fa-arrow-right-to-bracket" aria-hidden="true" /> Sign In With Another Account
        </Link>
      </div>
    </main>
  );
}
