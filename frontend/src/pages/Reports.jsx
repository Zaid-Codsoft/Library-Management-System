import { useEffect, useState } from 'react';
import { api } from '../api/client';

function toCsv(rows, columns) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const header = columns.map((c) => esc(c.header)).join(',');
  const lines = rows.map((r) => columns.map((c) => esc(c.accessor(r))).join(','));
  return [header, ...lines].join('\n');
}

function downloadCsv(filename, text) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [tab, setTab] = useState('issued');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [issued, setIssued] = useState([]);
  const [overdue, setOverdue] = useState([]);
  const [fines, setFines] = useState(null);
  const [activity, setActivity] = useState([]);

  const loadIssued = async () => {
    setLoading(true);
    setErr('');
    try {
      const { data } = await api.get('/api/reports/issued');
      setIssued(data.transactions || []);
    } catch (e) {
      setErr(e.response?.data?.error || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const loadOverdue = async () => {
    setLoading(true);
    setErr('');
    try {
      const { data } = await api.get('/api/reports/overdue');
      setOverdue(data.transactions || []);
    } catch (e) {
      setErr(e.response?.data?.error || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const loadFines = async () => {
    setLoading(true);
    setErr('');
    try {
      const { data } = await api.get('/api/reports/fines');
      setFines(data);
    } catch (e) {
      setErr(e.response?.data?.error || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const loadActivity = async () => {
    setLoading(true);
    setErr('');
    try {
      const { data } = await api.get('/api/reports/user-activity');
      setActivity(data.users || []);
    } catch (e) {
      setErr(e.response?.data?.error || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const run = (t) => {
    setTab(t);
    if (t === 'issued') loadIssued();
    if (t === 'overdue') loadOverdue();
    if (t === 'fines') loadFines();
    if (t === 'activity') loadActivity();
  };

  useEffect(() => {
    loadIssued();
  }, []);

  const exportIssuedCsv = () => {
    const csv = toCsv(issued, [
      { header: 'transaction_id', accessor: (r) => r.transaction_id },
      { header: 'member', accessor: (r) => r.member_name },
      { header: 'email', accessor: (r) => r.member_email },
      { header: 'book', accessor: (r) => r.book_title },
      { header: 'issue_date', accessor: (r) => r.issue_date },
      { header: 'due_date', accessor: (r) => r.due_date },
    ]);
    downloadCsv('issued-books.csv', csv);
  };

  return (
    <>
      <h1 className="page-title">Reports</h1>
      {err && <div className="error-msg">{err}</div>}
      <div className="toolbar">
        <button type="button" className={tab === 'issued' ? 'btn btn-primary' : 'btn'} onClick={() => run('issued')}>
          Issued books
        </button>
        <button type="button" className={tab === 'overdue' ? 'btn btn-primary' : 'btn'} onClick={() => run('overdue')}>
          Overdue
        </button>
        <button type="button" className={tab === 'fines' ? 'btn btn-primary' : 'btn'} onClick={() => run('fines')}>
          Fine collection
        </button>
        <button type="button" className={tab === 'activity' ? 'btn btn-primary' : 'btn'} onClick={() => run('activity')}>
          User activity
        </button>
      </div>

      {loading && <p className="muted">Loading…</p>}

      {tab === 'issued' && !loading && (
        <div className="card">
          <div className="toolbar" style={{ justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>Currently issued</h3>
            <button type="button" className="btn" onClick={exportIssuedCsv} disabled={!issued.length}>
              Export CSV
            </button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Member</th>
                  <th>Book</th>
                  <th>Due</th>
                </tr>
              </thead>
              <tbody>
                {issued.map((t) => (
                  <tr key={t.transaction_id}>
                    <td>{t.transaction_id}</td>
                    <td>{t.member_name}</td>
                    <td>{t.book_title}</td>
                    <td>{t.due_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!issued.length && <p className="muted">No data — click the tab to load.</p>}
        </div>
      )}

      {tab === 'overdue' && !loading && (
        <div className="card" style={{ overflowX: 'auto' }}>
          <h3>Overdue loans</h3>
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Book</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {overdue.map((t) => (
                <tr key={t.transaction_id}>
                  <td>{t.member_name}</td>
                  <td>{t.book_title}</td>
                  <td>{t.due_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!overdue.length && <p className="muted">No data — click the tab to load.</p>}
        </div>
      )}

      {tab === 'fines' && fines && !loading && (
        <div className="card">
          <h3>Fine collection</h3>
          <p>
            Total fines recorded: <strong>${Number(fines.summary?.total_fines || 0).toFixed(2)}</strong> (
            {fines.summary?.transactions_with_fine ?? 0} returns with fines)
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Transaction</th>
                  <th>Member</th>
                  <th>Book</th>
                  <th>Fine</th>
                  <th>Returned</th>
                </tr>
              </thead>
              <tbody>
                {(fines.details || []).map((r) => (
                  <tr key={r.transaction_id}>
                    <td>{r.transaction_id}</td>
                    <td>{r.member_name}</td>
                    <td>{r.book_title}</td>
                    <td>${Number(r.fine).toFixed(2)}</td>
                    <td>{r.return_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'activity' && !loading && (
        <div className="card" style={{ overflowX: 'auto' }}>
          <h3>User activity</h3>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Transactions</th>
                <th>Active loans</th>
              </tr>
            </thead>
            <tbody>
              {activity.map((u) => (
                <tr key={u.user_id}>
                  <td>{u.name}</td>
                  <td>{u.role}</td>
                  <td>{u.transaction_count}</td>
                  <td>{u.active_loans}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!activity.length && <p className="muted">No data — click the tab to load.</p>}
        </div>
      )}
    </>
  );
}
