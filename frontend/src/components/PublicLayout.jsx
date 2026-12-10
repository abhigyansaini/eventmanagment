import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/** Header for pages anyone can see. Organizations that are logged in get a Dashboard link. */
export default function PublicLayout() {
  const { org, loading } = useAuth()
  const primary = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700'

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="text-xl font-extrabold text-indigo-600">
            EventHub
          </Link>
          {!loading && (
            <nav className="flex items-center gap-2">
              {org ? (
                <Link to="/dashboard" className={primary}>
                  My events
                </Link>
              ) : (
                <>
                  <Link to="/signup" className={primary}>
                    Host an event
                  </Link>
                  <Link
                    to="/login"
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </nav>
          )}
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
        EventHub: find and host events. Every registration is free.
      </footer>
    </div>
  )
}
