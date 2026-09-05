import { Outlet, Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { LogOut, ExternalLink, BarChart3 } from 'lucide-react';

export default function Layout() {
  const { logout, authRequired } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-6">
              <Link to="/" className="font-bold text-lg text-indigo-600">
                go.ishance.com
              </Link>
              <Link
                to="/"
                className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
              >
                <ExternalLink size={16} />
                Links
              </Link>
            </div>
            {authRequired && (
              <button
                onClick={logout}
                className="flex items-center gap-1 text-sm text-gray-600 hover:text-red-600"
              >
                <LogOut size={16} />
                Logout
              </button>
            )}
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
