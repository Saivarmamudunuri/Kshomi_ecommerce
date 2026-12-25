import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { BAG_CATEGORIES } from '../utils/helpers';

export default function Navbar({
  user = null,
  isAdmin = false,
  favoritesCount = 0,
  wishlistCount = 0,
  cartCount = 0,
  activeCategory = 'All',
  onSelectCategory,
  onOpenFavorites,
  onOpenWishlist,
  onOpenCart,
  onLogout
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setDropdownOpen(false);
  }, [location.pathname]);

  const handleCategoryNav = (cat) => {
    setMobileMenuOpen(false);
    if (onSelectCategory) {
      onSelectCategory(cat);
    }
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleStoryNav = (e) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.getElementById('story')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      document.getElementById('story')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="site-header">
      <div className="container">
        <nav className="navbar" aria-label="Primary navigation">
          <Link to="/" className="brand-logo">
            <div className="brand-icon">
              <i className="fa-solid fa-leaf" aria-hidden="true" />
            </div>
            <div className="brand-text">
              <span className="brand-title">KSHONI</span>
              <span className="brand-tagline">Earth-Conscious Bags</span>
            </div>
          </Link>

          <ul className={`nav-menu ${mobileMenuOpen ? 'mobile-open' : ''}`}>
            {BAG_CATEGORIES.map((cat) => (
              <li key={cat}>
                <button
                  type="button"
                  className={`nav-link ${activeCategory === cat && location.pathname === '/' ? 'active' : ''}`}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
                  onClick={() => handleCategoryNav(cat)}
                >
                  {cat === 'All' ? 'All Bags' : cat}
                </button>
              </li>
            ))}
            <li>
              <a href="#story" className="nav-link" onClick={handleStoryNav}>
                Our Eco Story
              </a>
            </li>
          </ul>

          <div className="nav-actions">
            <button
              type="button"
              className="icon-btn"
              title="View Favorite Bags"
              aria-label="View Favorite Bags"
              onClick={onOpenFavorites}
            >
              <i className="fa-solid fa-heart" aria-hidden="true" />
              <span className="badge-count">{favoritesCount}</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              title="View Wishlist"
              aria-label="View Wishlist"
              onClick={onOpenWishlist}
            >
              <i className="fa-solid fa-bookmark" aria-hidden="true" />
              <span className="badge-count">{wishlistCount}</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              title="View Shopping Bag"
              aria-label="View Shopping Bag"
              onClick={onOpenCart}
            >
              <i className="fa-solid fa-bag-shopping" aria-hidden="true" />
              <span className="badge-count">{cartCount}</span>
            </button>

            {!user ? (
              <Link to="/login" className="btn-primary">
                <i className="fa-solid fa-arrow-right-to-bracket" aria-hidden="true" /> Sign In
              </Link>
            ) : (
              <div className="user-menu-pill" ref={dropdownRef}>
                <button
                  type="button"
                  className="user-btn"
                  aria-expanded={dropdownOpen}
                  aria-haspopup="menu"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                >
                  <div className="user-avatar">
                    {(user.name || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{user.name}</div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--color-terracotta)' }}>
                      {(user.role || 'user').toUpperCase()}
                    </div>
                  </div>
                  <i className="fa-solid fa-chevron-down" style={{ fontSize: '0.75rem', marginLeft: '0.3rem' }} aria-hidden="true" />
                </button>

                <div className={`user-dropdown ${dropdownOpen ? 'show' : ''}`} role="menu">
                  <div className="dropdown-header">
                    <div className="dropdown-name">{user.name}</div>
                    <div className="dropdown-role">{isAdmin ? 'Administrator' : 'Customer'}</div>
                  </div>

                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="dropdown-item"
                      role="menuitem"
                      style={{ color: 'var(--color-terracotta)' }}
                    >
                      <i className="fa-solid fa-gauge-high" aria-hidden="true" /> Admin Control Panel
                    </Link>
                  )}

                  <button
                    type="button"
                    className="dropdown-item"
                    role="menuitem"
                    style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left', fontFamily: 'inherit' }}
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenFavorites?.();
                    }}
                  >
                    <i className="fa-solid fa-heart" aria-hidden="true" /> My Favorites
                  </button>

                  <button
                    type="button"
                    className="dropdown-item"
                    role="menuitem"
                    style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left', fontFamily: 'inherit' }}
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenWishlist?.();
                    }}
                  >
                    <i className="fa-solid fa-bookmark" aria-hidden="true" /> My Wishlist
                  </button>

                  <button
                    type="button"
                    className="dropdown-item"
                    role="menuitem"
                    style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left', fontFamily: 'inherit', color: '#e74c3c' }}
                    onClick={() => {
                      setDropdownOpen(false);
                      onLogout?.();
                    }}
                  >
                    <i className="fa-solid fa-right-from-bracket" aria-hidden="true" /> Sign Out
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              className="mobile-nav-toggle"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              <i className={`fa-solid ${mobileMenuOpen ? 'fa-xmark' : 'fa-bars'}`} aria-hidden="true" />
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}
