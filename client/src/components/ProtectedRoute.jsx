import { Link, Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { canAccessRoute } from '../utils/roles';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !canAccessRoute(user?.role_name, allowedRoles)) {
    return (
      <div className="max-w-lg mx-auto mt-12 bg-white rounded-2xl border border-rose-200 p-6 text-center shadow-xs">
        <div className="w-12 h-12 mx-auto rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">Access Restricted</h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Your role (<span className="font-medium">{user?.role_name}</span>) does not have permission
          to access this module.
        </p>
        <Link
          to="/dashboard"
          className="mt-4 inline-flex items-center px-4 py-2 rounded-xl bg-sky-600 text-white text-sm font-medium hover:bg-sky-700 transition"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return children;
}
