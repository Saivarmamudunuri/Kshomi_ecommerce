import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useToast } from '../components/Toast';

export default function Login() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await login({ email: trimmedEmail, password });
      showToast(`Welcome back, ${data.user.name}!`, 'success');
      if (data.user.role === 'admin' && from === '/') {
        navigate('/admin', { replace: true });
      } else {
        navigate(from, { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container" style={{ padding: '4rem 1.5rem', display: 'flex', justifyContent: 'center' }}>
      <div className="modal-card modal-auth" style={{ transform: 'none', boxShadow: 'var(--shadow-lg)' }}>
        <div className="auth-header">
          <div className="brand-icon" style={{ margin: '0 auto 0.75rem' }}>
            <i className="fa-solid fa-leaf" aria-hidden="true" />
          </div>
          <h1 className="serif-heading" style={{ fontSize: '1.75rem' }}>Welcome Back to Kshoni</h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--color-charcoal-muted)', marginTop: '0.35rem' }}>
            Sign in to sync your favorite totes, wishlist, and cart
          </p>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              background: 'rgba(231, 76, 60, 0.1)',
              border: '1px solid rgba(231, 76, 60, 0.35)',
              color: '#b02a1e',
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.86rem',
              marginBottom: '1.25rem'
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="loginEmail" className="form-label">Email Address</label>
            <input
              id="loginEmail"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="loginPassword" className="form-label">Password</label>
            <input
              id="loginPassword"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn-primary btn-form-submit"
            disabled={submitting}
          >
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.88rem', color: 'var(--color-charcoal-light)' }}>
          New to Kshoni?{' '}
          <Link to="/register" style={{ color: 'var(--color-terracotta)', fontWeight: 700 }}>
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
