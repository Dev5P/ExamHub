import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <header className="print:hidden on-ink bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-500 text-white shadow-md dark:from-indigo-900 dark:via-violet-800 dark:to-fuchsia-700">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3" aria-label="Main">
        <Link to="/" className="flex items-center gap-3 font-display text-xl font-bold">
          {/* Logo: one filled answer bubble */}
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white"
          >
            <span className="h-3.5 w-3.5 rounded-full bg-mark" />
          </span>
          ExamHub
        </Link>
        <div className="flex items-center gap-4">
          {user && (
            <>
              <span className="hidden text-sm text-white/80 sm:inline">
                {user.name}
                <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-xs">
                  {user.role === 'ADMIN' ? 'Admin' : 'Student'}
                </span>
              </span>
              <Link to="/account" className="text-sm text-white/90 underline-offset-4 hover:underline">
                Account
              </Link>
              <button onClick={handleLogout} className="btn border border-white/40 text-white hover:bg-white/10">
                Logout
              </button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
