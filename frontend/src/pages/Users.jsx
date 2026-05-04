import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'member',
  });
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setErr('');
    try {
      const { data } = await api.get('/api/users');
      setUsers(data.users || []);
    } catch (e) {
      setErr(e.response?.data?.error || 'Failed to load users');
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
        const payload = { name: form.name, email: form.email, role: form.role };
        if (form.password) payload.password = form.password;
        await api.put(`/api/users/${editing.user_id}`, payload);
      } else {
        await api.post('/api/users', {
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
        });
      }
      setForm({ name: '', email: '', password: '', role: 'member' });
      setEditing(null);
      load();
    } catch (e2) {
      setErr(e2.response?.data?.error || 'Save failed');
    }
  };

  const startEdit = (u) => {
    setEditing(u);
    setForm({ name: u.name, email: u.email, password: '', role: u.role });
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this user?')) return;
    try {
      await api.delete(`/api/users/${id}`);
      load();
    } catch (e) {
      setErr(e.response?.data?.error || 'Delete failed');
    }
  };

  return (
    <>
      <h1 className="page-title">Users</h1>
      {err && <div className="error-msg">{err}</div>}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>{editing ? 'Edit user' : 'Add user'}</h3>
        <form onSubmit={save}>
          <div className="form-row">
            <label>Name</label>
            <input
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <label>Email</label>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <label>{editing ? 'New password (optional)' : 'Password'}</label>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required={!editing}
              minLength={editing ? 0 : 8}
            />
          </div>
          <div className="form-row">
            <label>Role</label>
            <select
              className="input"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="member">Member</option>
              <option value="librarian">Librarian</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary">
            {editing ? 'Update' : 'Create'}
          </button>
          {editing && (
            <button
              type="button"
              className="btn"
              style={{ marginLeft: '0.5rem' }}
              onClick={() => {
                setEditing(null);
                setForm({ name: '', email: '', password: '', role: 'member' });
              }}
            >
              Cancel
            </button>
          )}
        </form>
      </div>

      <div className="card" style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.user_id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>
                  <span className={`badge badge-${u.role}`}>{u.role}</span>
                </td>
                <td>
                  <button type="button" className="btn" onClick={() => startEdit(u)}>
                    Edit
                  </button>{' '}
                  <button type="button" className="btn btn-danger" onClick={() => remove(u.user_id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
