import { Link } from 'react-router-dom';
import { HeartPulse } from 'lucide-react';

export default function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-600 to-teal-600 flex items-center justify-center shadow-sm shadow-sky-600/20">
              <HeartPulse className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                CarePulse <span className="text-teal-600">HMS</span>
              </span>
            </div>
          </Link>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600">
            <Link to="/" className="hover:text-teal-700 transition-colors">
              Home
            </Link>
            <Link to="/login" className="hover:text-teal-700 transition-colors">
              My Appointments
            </Link>
            <Link to="/" className="hover:text-teal-700 transition-colors">
              Doctors
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/login"
            className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-teal-700 transition"
          >
            Sign In
          </Link>
          <Link
            to="/signup"
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 text-sm font-semibold text-white shadow-sm shadow-sky-600/20 transition"
          >
            Sign Up
          </Link>
        </div>
      </div>
    </header>
  );
}
