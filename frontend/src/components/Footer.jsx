import React from 'react';
import { Link } from 'react-router-dom';
import { buildWhatsAppUrl } from '../utils/helpers';

export default function Footer({ onSelectCategory }) {
  const handleCategoryClick = (category) => {
    onSelectCategory?.(category);
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <div className="brand-logo" style={{ marginBottom: '0.5rem' }}>
              <div className="brand-icon" style={{ background: '#fff', color: 'var(--color-forest-dark)' }}>
                <i className="fa-solid fa-leaf" aria-hidden="true" />
              </div>
              <span className="brand-title" style={{ color: '#fff' }}>KSHONI</span>
            </div>
            <p className="footer-tagline">
              Sustainable handcrafted canvas and jute bags designed to replace single-use plastics with timeless elegance.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', fontSize: '1.25rem' }}>
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--color-whatsapp)' }}
                aria-label="WhatsApp Support"
              >
                <i className="fa-brands fa-whatsapp" aria-hidden="true" />
              </a>
              <a
                href="https://www.amazon.in"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--color-amazon)' }}
                aria-label="Amazon Storefront"
              >
                <i className="fa-brands fa-amazon" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div>
            <h4 className="footer-heading">Bag Categories</h4>
            <ul className="footer-links">
              <li>
                <a href="#catalog" onClick={() => handleCategoryClick('Hand Bags')}>
                  Hand Bags &amp; Mandalas
                </a>
              </li>
              <li>
                <a href="#catalog" onClick={() => handleCategoryClick('Carry Bags')}>
                  Botanical Carry Bags
                </a>
              </li>
              <li>
                <a href="#catalog" onClick={() => handleCategoryClick('Lunch Bags')}>
                  Insulated Lunch Bags
                </a>
              </li>
              <li>
                <a href="#catalog" onClick={() => handleCategoryClick('Large Carry Bags')}>
                  Heavy-Duty Shoppers
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">Support &amp; Orders</h4>
            <ul className="footer-links">
              <li>
                <a href={buildWhatsAppUrl()} target="_blank" rel="noopener noreferrer">
                  WhatsApp Direct (+91 9494241460)
                </a>
              </li>
              <li>
                <a href="https://www.amazon.in" target="_blank" rel="noopener noreferrer">
                  Amazon Storefront
                </a>
              </li>
              <li>
                <a href="#story">Eco Materials &amp; Fabric Care</a>
              </li>
              <li>
                <Link to="/admin">Admin Portal</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">Our Promise</h4>
            <p style={{ fontSize: '0.88rem', opacity: 0.8, lineHeight: 1.7, marginBottom: '1rem' }}>
              Every Kshoni bag is 100% biodegradable, ethically crafted, and backed by swift Amazon delivery.
            </p>
            <span
              style={{
                display: 'inline-block',
                background: 'rgba(255,255,255,0.1)',
                padding: '0.35rem 0.75rem',
                borderRadius: '4px',
                fontSize: '0.75rem'
              }}
            >
              Zero Plastic Certified
            </span>
          </div>
        </div>

        <div className="footer-bottom">
          <div>&copy; 2026 Kshoni Bags. Handcrafted with reverence for Mother Earth.</div>
          <div>React, Vite, Node.js, Express &amp; MongoDB</div>
        </div>
      </div>
    </footer>
  );
}
