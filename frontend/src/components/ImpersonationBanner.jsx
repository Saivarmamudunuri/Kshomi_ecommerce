import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { useToast } from './Toast';

function formatCountdown(expiresAt) {
  if (!expiresAt) return '';
  const diffMs = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  const mins = Math.floor(diffMs / 60000);
  const secs = Math.floor((diffMs % 60000) / 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function ImpersonationBanner() {
  const { impersonation, isImpersonating, exitImpersonation, refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [exiting, setExiting] = useState(false);
  const [remaining, setRemaining] = useState(() => formatCountdown(impersonation?.expiresAt));

  useEffect(() => {
    if (!isImpersonating || !impersonation?.expiresAt) return undefined;

    setRemaining(formatCountdown(impersonation.expiresAt));
    const timer = setInterval(() => {
      const next = formatCountdown(impersonation.expiresAt);
      setRemaining(next);
      if (new Date(impersonation.expiresAt).getTime() <= Date.now()) {
        clearInterval(timer);
        refreshUser();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isImpersonating, impersonation?.expiresAt, refreshUser]);

  if (!isImpersonating || !impersonation) return null;

  const startedLabel = impersonation.startedAt
    ? new Date(impersonation.startedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    : 'Now';

  const handleExit = async () => {
    setExiting(true);
    try {
      await exitImpersonation('manual_exit');
      showToast('Exited impersonation. Administrator session restored.', 'success');
      navigate('/admin');
    } catch (err) {
      showToast(err.message || 'Could not exit impersonation cleanly.', 'error');
    } finally {
      setExiting(false);
    }
  };

  return (
    <div className="impersonation-banner" role="region" aria-label="Active Impersonation Session">
      <div className="container impersonation-banner-inner">
        <div className="impersonation-banner-info">
          <span className="impersonation-pill">
            <i className="fa-solid fa-user-secret" aria-hidden="true" /> IMPERSONATION (READ-ONLY)
          </span>
          <span>
            Acting Admin: <strong>{impersonation.admin?.name}</strong> ({impersonation.admin?.email})
          </span>
          <span aria-hidden="true">&rarr;</span>
          <span>
            Viewing as: <strong>{impersonation.targetUser?.name}</strong> ({impersonation.targetUser?.email})
          </span>
          <span className="impersonation-meta">
            Started: <strong>{startedLabel}</strong> &bull; Expires in: <strong>{remaining}</strong>
          </span>
        </div>

        <button
          type="button"
          className="btn-exit-impersonation"
          onClick={handleExit}
          disabled={exiting}
        >
          <i className="fa-solid fa-right-from-bracket" aria-hidden="true" />{' '}
          {exiting ? 'Exiting...' : 'Exit Impersonation'}
        </button>
      </div>
    </div>
  );
}
