import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

export default function Dashboard() {
  const { user, isStaff } = useAuth();
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let on = true;
    (async () => {
      try {
        const { data } = await api.get('/api/dashboard/stats');
        if (on) setStats(data);
      } catch (e) {
        if (on) setErr(e.response?.data?.error || 'Could not load dashboard');
      }
    })();
    return () => {
      on = false;
    };
  }, []);

  return (
    <>
      <h1 className="page-title">Dashboard</h1>
      <p className="muted">Welcome, {user?.name}.</p>
      {err && <div className="error-msg">{err}</div>}
      {stats && (
        <div className="stats-grid">
          <div className="stat">
            <div className="stat-label">Books in catalog</div>
            <div className="stat-value">{stats.books?.total_books ?? '—'}</div>
          </div>
          <div className="stat">
            <div className="stat-label">Available copies</div>
            <div className="stat-value">{stats.books?.available_copies ?? '—'}</div>
          </div>
          {isStaff && (
            <>
              <div className="stat">
                <div className="stat-label">Members</div>
                <div className="stat-value">{stats.members ?? '—'}</div>
              </div>
              <div className="stat">
                <div className="stat-label">Active loans</div>
                <div className="stat-value">{stats.activeLoans ?? '—'}</div>
              </div>
              <div className="stat">
                <div className="stat-label">Overdue</div>
                <div className="stat-value" style={{ color: 'var(--warning)' }}>
                  {stats.overdueCount ?? '—'}
                </div>
              </div>
              <div className="stat">
                <div className="stat-label">Fines collected</div>
                <div className="stat-value">
                  {stats.totalFinesCollected != null ? `$${Number(stats.totalFinesCollected).toFixed(2)}` : '—'}
                </div>
              </div>
            </>
          )}
          {!isStaff && (
            <>
              <div className="stat">
                <div className="stat-label">My active loans</div>
                <div className="stat-value">{stats.myActiveLoans ?? '—'}</div>
              </div>
              <div className="stat">
                <div className="stat-label">My fines (returned)</div>
                <div className="stat-value">
                  {stats.myTotalFinesPaid != null ? `$${Number(stats.myTotalFinesPaid).toFixed(2)}` : '—'}
                </div>
              </div>
            </>
          )}
        </div>
      )}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Quick actions</h3>
        <p className="muted">
          <Link to="/books">Browse and search books</Link>
          {' · '}
          <Link to="/transactions">View loan history</Link>
          {isStaff && (
            <>
              {' · '}
              <Link to="/issue">Issue a book</Link>
              {' · '}
              <Link to="/reports">Open reports</Link>
            </>
          )}
        </p>
      </div>
    </>
  );
}
