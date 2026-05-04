import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function IssueBook() {
  const [users, setUsers] = useState([]);
  const [books, setBooks] = useState([]);
  const [userId, setUserId] = useState('');
  const [bookId, setBookId] = useState('');
  const [loanDays, setLoanDays] = useState(14);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [u, b] = await Promise.all([api.get('/api/users'), api.get('/api/books')]);
        setUsers(u.data.users || []);
        setBooks((b.data.books || []).filter((x) => x.available_copies > 0));
      } catch {
        setErr('Could not load users or books');
      }
    })();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const { data } = await api.post('/api/issue', {
        user_id: Number(userId),
        book_id: Number(bookId),
        loan_days: Number(loanDays),
      });
      setMsg(
        `Issued transaction #${data.transaction.transaction_id} — due ${data.transaction.due_date}`
      );
      const b = await api.get('/api/books');
      setBooks((b.data.books || []).filter((x) => x.available_copies > 0));
      setBookId('');
    } catch (e2) {
      setErr(e2.response?.data?.error || 'Issue failed');
    }
  };

  return (
    <>
      <h1 className="page-title">Issue book</h1>
      <div className="card" style={{ maxWidth: '480px' }}>
        <form onSubmit={submit}>
          <div className="form-row">
            <label>Member</label>
            <select
              className="input"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
            >
              <option value="">Select member</option>
              {users
                .filter((u) => u.role === 'member')
                .map((u) => (
                  <option key={u.user_id} value={u.user_id}>
                    {u.name} — {u.email}
                  </option>
                ))}
            </select>
          </div>
          <div className="form-row">
            <label>Book (available only)</label>
            <select
              className="input"
              value={bookId}
              onChange={(e) => setBookId(e.target.value)}
              required
            >
              <option value="">Select book</option>
              {books.map((b) => (
                <option key={b.book_id} value={b.book_id}>
                  {b.title} ({b.available_copies} available)
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label>Loan period (days)</label>
            <input
              className="input"
              type="number"
              min={1}
              max={90}
              value={loanDays}
              onChange={(e) => setLoanDays(e.target.value)}
            />
          </div>
          {err && <div className="error-msg">{err}</div>}
          {msg && <div style={{ color: 'var(--success)', marginBottom: '0.75rem' }}>{msg}</div>}
          <button type="submit" className="btn btn-primary">
            Issue
          </button>
        </form>
      </div>
    </>
  );
}
