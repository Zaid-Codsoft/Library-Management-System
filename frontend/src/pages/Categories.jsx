import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(null);
  const [err, setErr] = useState('');

  const load = async () => {
    setErr('');
    try {
      const { data } = await api.get('/api/categories');
      setCategories(data.categories || []);
    } catch (e) {
      setErr(e.response?.data?.error || 'Failed to load');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      if (editing) {
        await api.put(`/api/categories/${editing.category_id}`, { category_name: name });
      } else {
        await api.post('/api/categories', { category_name: name });
      }
      setName('');
      setEditing(null);
      load();
    } catch (e2) {
      setErr(e2.response?.data?.error || 'Save failed');
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this category?')) return;
    try {
      await api.delete(`/api/categories/${id}`);
      load();
    } catch (e) {
      setErr(e.response?.data?.error || 'Delete failed');
    }
  };

  return (
    <>
      <h1 className="page-title">Categories</h1>
      {err && <div className="error-msg">{err}</div>}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>{editing ? 'Rename category' : 'Add category'}</h3>
        <form onSubmit={save} className="toolbar">
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category name"
            required
            style={{ maxWidth: '280px' }}
          />
          <button type="submit" className="btn btn-primary">
            {editing ? 'Update' : 'Add'}
          </button>
          {editing && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setEditing(null);
                setName('');
              }}
            >
              Cancel
            </button>
          )}
        </form>
      </div>

      <div className="card">
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {categories.map((c) => (
            <li
              key={c.category_id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.5rem 0',
                borderBottom: '1px solid var(--border)',
              }}
            >
              <span>{c.category_name}</span>
              <span>
                <button type="button" className="btn" onClick={() => {
                  setEditing(c);
                  setName(c.category_name);
                }}>
                  Edit
                </button>{' '}
                <button type="button" className="btn btn-danger" onClick={() => remove(c.category_id)}>
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
