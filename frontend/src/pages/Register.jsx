import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useToast } from '../components/Toast';

export default function Register() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validateForm = () => {
    if (name.trim().length < 2) {
      return 'Full name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid email address.';
    }
    if (password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return 'Password must contain at least one letter and one number.';
    }
    if (password !== confirmPassword) {
      return 'Passwords do not match.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const data = await register({
        name: name.trim(),
        email: email.trim(),
        password
      });
      showToast(`Welcome to Kshoni, ${data.user.name}!`, 'success');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container" style={{ padding: '4rem 1.5rem', display: 'flex', justifyContent: 'center' }}>
      <div className="modal-card modal-auth" style={{ transform: 'none', boxShadow: 'var(--shadow-lg)' }}>
        <div className="auth-header">
          <div className="brand-icon" style={{ margin: '0 auto 0.75rem' }}>
            <i className="fa-solid fa-seedling" aria-hidden="true" />
          </div>
          <h1 className="serif-heading" style={{ fontSize: '1.75rem' }}>Create Kshoni Account</h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--color-charcoal-muted)', marginTop: '0.35rem' }}>
            Save favorites, manage your wishlist, and explore sustainable totes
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
            <label htmlFor="regName" className="form-label">Full Name</label>
            <input
              id="regName"
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              autoComplete="name"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="regEmail" className="form-label">Email Address</label>
            <input
              id="regEmail"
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
            <label htmlFor="regPassword" className="form-label">Password</label>
            <input
              id="regPassword"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 chars, include letter & number"
              autoComplete="new-password"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="regConfirmPassword" className="form-label">Confirm Password</label>
            <input
              id="regConfirmPassword"
              type="password"
              className="form-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              autoComplete="new-password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn-primary btn-form-submit"
            disabled={submitting}
          >
            {submitting ? 'Creating Account...' : 'Join Kshoni'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.88rem', color: 'var(--color-charcoal-light)' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--color-forest-primary)', fontWeight: 700 }}>
            Sign In
          </Link>
        </p>
      </div>
    </main>
  );
}
