import { NavLink, Outlet } from "react-router-dom";
import { APP_NAME } from "../constants/branding";
import { useAuth } from "../context/AuthContext";

export function Layout() {
  const { user, signOut } = useAuth();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <NavLink to="/" className="brand">
            {APP_NAME}
          </NavLink>
          <nav className="main-nav" aria-label="Main">
            <NavLink to="/" className="nav-link" end>
              Dashboard
            </NavLink>
            <NavLink to="/history" className="nav-link">
              History
            </NavLink>
          </nav>
          <div className="header-user">
            {user ? (
              <>
                <span className="user-email" title={user.email}>
                  {user.name ?? user.email}
                </span>
                <button type="button" className="btn btn-sm btn-ghost" onClick={signOut}>
                  Sign out
                </button>
              </>
            ) : (
              <NavLink to="/signin" className="btn btn-sm btn-primary">
                Sign in
              </NavLink>
            )}
          </div>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
