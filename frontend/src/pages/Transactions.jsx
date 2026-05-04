import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

export default function Transactions() {
  const { isStaff, user } = useAuth();
  const [rows, setRows] = useState([]);
  const [users, setUsers] = useState([]);
  const [filterUser, setFilterUser] = useState('');
  const [err, setErr] = useState('');
  const [returnId, setReturnId] = useState('');

  const load = async () => {
    setErr('');
    try {
      const q = isStaff && filterUser ? `?user_id=${filterUser}` : '';
      const { data } = await api.get(`/api/transactions${q}`);
      setRows(data.transactions || []);
    } catch (e) {
      setErr(e.response?.data?.error || 'Failed to load transactions');
    }
  };

  useEffect(() => {
    load();
  }, [filterUser, isStaff]);

  useEffect(() => {
    if (!isStaff) return;
    (async () => {
      try {
        const { data } = await api.get('/api/users');
        setUsers(data.users || []);
      } catch {
        /* ignore */
      }
    })();
  }, [isStaff]);

  const doReturn = async (e) => {
    e.preventDefault();
    if (!returnId) return;
    setErr('');
    try {
      await api.post('/api/return', { transaction_id: Number(returnId) });
      setReturnId('');
      load();
    } catch (e2) {
      setErr(e2.response?.data?.error || 'Return failed');
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <h1 className="page-title">Loans</h1>
      {err && <div className="error-msg">{err}</div>}

      {isStaff && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Return a book</h3>
          <form onSubmit={doReturn} className="toolbar">
            <input
              className="input"
              placeholder="Transaction ID"
              type="number"
              value={returnId}
              onChange={(e) => setReturnId(e.target.value)}
              style={{ maxWidth: '160px' }}
            />
            <button type="submit" className="btn btn-primary">
              Process return
            </button>
          </form>
        </div>
      )}

      {isStaff && (
        <div className="toolbar">
          <label className="muted">Filter by member</label>
          <select
            className="input"
            value={filterUser}
            onChange={(e) => setFilterUser(e.target.value)}
            style={{ maxWidth: '260px' }}
          >
            <option value="">All members</option>
            {users
              .filter((u) => u.role === 'member')
              .map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.name} ({u.email})
                </option>
              ))}
          </select>
        </div>
      )}

      <div className="card" style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              {isStaff && <th>Member</th>}
              <th>Book</th>
              <th>Issued</th>
              <th>Due</th>
              <th>Returned</th>
              <th>Fine</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const overdue = !t.return_date && t.due_date < today;
              return (
                <tr key={t.transaction_id}>
                  <td>{t.transaction_id}</td>
                  {isStaff && <td>{t.member_name}</td>}
                  <td>
                    {t.book_title} — {t.book_author}
                  </td>
                  <td>{t.issue_date}</td>
                  <td style={overdue ? { color: 'var(--warning)', fontWeight: 600 } : {}}>
                    {t.due_date}
                  </td>
                  <td>{t.return_date || '—'}</td>
                  <td>{t.return_date ? `$${Number(t.fine).toFixed(2)}` : '—'}</td>
                  <td>
                    {!t.return_date ? (
                      <span className="badge" style={{ background: overdue ? 'rgba(251,191,36,0.2)' : 'rgba(56,189,248,0.15)' }}>
                        {overdue ? 'Overdue' : 'Out'}
                      </span>
                    ) : (
                      <span className="muted">Returned</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="muted">No transactions found.</p>}
        {!isStaff && (
          <p className="muted" style={{ marginTop: '1rem' }}>
            Signed in as {user?.email}. This list shows your loans only.
          </p>
        )}
      </div>
    </>
  );
}
