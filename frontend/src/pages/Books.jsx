import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

export default function Books() {
  const { isStaff } = useAuth();
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [err, setErr] = useState('');
  const [form, setForm] = useState({
    title: '',
    author: '',
    category_id: '',
    total_copies: 1,
  });
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setErr('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryId) params.set('category_id', categoryId);
      const q = params.toString();
      const { data } = await api.get(`/api/books${q ? `?${q}` : ''}`);
      setBooks(data.books || []);
    } catch (e) {
      setErr(e.response?.data?.error || 'Failed to load books');
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/api/categories');
        setCategories(data.categories || []);
      } catch {
        /* ignore */
      }
    })();
  }, []);

  useEffect(() => {
    load();
  }, [search, categoryId]);

  const saveBook = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      const payload = {
        title: form.title,
        author: form.author,
        total_copies: Number(form.total_copies),
        category_id: form.category_id ? Number(form.category_id) : null,
      };
      if (editing) {
        await api.put(`/api/books/${editing.book_id}`, payload);
      } else {
        await api.post('/api/books', payload);
      }
      setForm({ title: '', author: '', category_id: '', total_copies: 1 });
      setEditing(null);
      load();
    } catch (e2) {
      setErr(e2.response?.data?.error || 'Save failed');
    }
  };

  const startEdit = (b) => {
    setEditing(b);
    setForm({
      title: b.title,
      author: b.author,
      category_id: b.category_id || '',
      total_copies: b.total_copies,
    });
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this book?')) return;
    try {
      await api.delete(`/api/books/${id}`);
      load();
    } catch (e) {
      setErr(e.response?.data?.error || 'Delete failed');
    }
  };

  return (
    <>
      <h1 className="page-title">Books</h1>
      <div className="toolbar">
        <input
          className="input"
          placeholder="Search title, author, category…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: '280px' }}
        />
        <select
          className="input"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          style={{ maxWidth: '200px' }}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.category_id} value={c.category_id}>
              {c.category_name}
            </option>
          ))}
        </select>
      </div>
      {err && <div className="error-msg">{err}</div>}

      {isStaff && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>{editing ? 'Edit book' : 'Add book'}</h3>
          <form onSubmit={saveBook}>
            <div className="form-row">
              <label>Title</label>
              <input
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div className="form-row">
              <label>Author</label>
              <input
                className="input"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                required
              />
            </div>
            <div className="form-row">
              <label>Category</label>
              <select
                className="input"
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              >
                <option value="">—</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.category_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label>Total copies</label>
              <input
                className="input"
                type="number"
                min={1}
                value={form.total_copies}
                onChange={(e) => setForm({ ...form, total_copies: e.target.value })}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary">
              {editing ? 'Update' : 'Add book'}
            </button>
            {editing && (
              <button type="button" className="btn" style={{ marginLeft: '0.5rem' }} onClick={() => {
                setEditing(null);
                setForm({ title: '', author: '', category_id: '', total_copies: 1 });
              }}>
                Cancel
              </button>
            )}
          </form>
        </div>
      )}

      <div className="card" style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Author</th>
              <th>Category</th>
              <th>Available</th>
              <th>Total</th>
              {isStaff && <th />}
            </tr>
          </thead>
          <tbody>
            {books.map((b) => (
              <tr key={b.book_id}>
                <td>{b.title}</td>
                <td>{b.author}</td>
                <td>{b.category_name || '—'}</td>
                <td>{b.available_copies}</td>
                <td>{b.total_copies}</td>
                {isStaff && (
                  <td>
                    <button type="button" className="btn" onClick={() => startEdit(b)}>
                      Edit
                    </button>{' '}
                    <button type="button" className="btn btn-danger" onClick={() => remove(b.book_id)}>
                      Delete
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {books.length === 0 && <p className="muted">No books match your filters.</p>}
      </div>
    </>
  );
}
