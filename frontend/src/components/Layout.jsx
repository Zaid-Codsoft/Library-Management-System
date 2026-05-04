import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, logout, isStaff, isAdmin } = useAuth();

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">Library LMS</div>
        <nav className="nav-links">
          <NavLink end className={({ isActive }) => (isActive ? 'active' : '')} to="/">
            Dashboard
          </NavLink>
          <NavLink className={({ isActive }) => (isActive ? 'active' : '')} to="/books">
            Books
          </NavLink>
          <NavLink className={({ isActive }) => (isActive ? 'active' : '')} to="/transactions">
            Loans
          </NavLink>
          {isStaff && (
            <>
              <NavLink className={({ isActive }) => (isActive ? 'active' : '')} to="/issue">
                Issue book
              </NavLink>
              <NavLink className={({ isActive }) => (isActive ? 'active' : '')} to="/reports">
                Reports
              </NavLink>
            </>
          )}
          {isAdmin && (
            <>
              <NavLink className={({ isActive }) => (isActive ? 'active' : '')} to="/users">
                Users
              </NavLink>
              <NavLink className={({ isActive }) => (isActive ? 'active' : '')} to="/categories">
                Categories
              </NavLink>
            </>
          )}
        </nav>
        <div className="user-box">
          <div>{user?.name}</div>
          <span className="muted">{user?.email}</span>
          <div style={{ marginTop: '0.5rem' }}>
            <span className={`badge badge-${user?.role || 'member'}`}>{user?.role}</span>
          </div>
          <button type="button" className="btn" style={{ marginTop: '0.75rem' }} onClick={logout}>
            Log out
          </button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
