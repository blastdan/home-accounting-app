/**
 * Root layout — auth guard + navigation shell.
 */
import { Outlet, Navigate } from 'react-router';
import { useAuth } from '@/hooks/useAuth';

export function Component() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <span className="text-muted-foreground text-sm">Loading…</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar nav placeholder — replaced in Epic 1 */}
      <nav className="w-56 shrink-0 border-r bg-muted/40 p-4">
        <p className="text-xs font-semibold text-muted-foreground mb-4">HOME ACCOUNTING</p>
        <ul className="space-y-1 text-sm">
          {[
            ['/', 'Dashboard'],
            ['/gl', 'General Ledger'],
            ['/staging', 'Staging'],
            ['/accounts', 'Accounts'],
            ['/bills', 'Bills'],
            ['/reconcile', 'Reconcile'],
            ['/reports', 'Reports'],
          ].map(([href, label]) => (
            <li key={href}>
              <a href={href} className="block rounded px-3 py-1.5 hover:bg-muted">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {/* Main content */}
      <main className="flex-1 overflow-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
