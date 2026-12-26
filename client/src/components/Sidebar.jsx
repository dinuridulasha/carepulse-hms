import { NavLink } from 'react-router-dom';
import { HeartPulse, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { canAccessRoute, NAV_ITEMS } from '../utils/roles';

export default function Sidebar({ isOpen, onClose }) {
  const { user } = useAuth();
  const visibleItems = NAV_ITEMS.filter((item) => canAccessRoute(user?.role_name, item.roles));

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-gradient-to-b from-slate-900 via-slate-900 to-teal-950 text-slate-100 border-r border-slate-800/80 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 shadow-xl ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Hospital Logo Badge */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500 to-teal-400 flex items-center justify-center shadow-md shadow-teal-500/20 ring-2 ring-white/15">
              <HeartPulse className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide text-white leading-none">CarePulse HMS</p>
              <p className="text-[11px] text-teal-300/90 font-medium mt-1 leading-none">
                Clinical Suite
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links with Active Indicator Bar */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-teal-500/20 to-sky-500/10 text-white shadow-xs ring-1 ring-teal-400/30'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 rounded-r-full transition-all ${
                        isActive ? 'h-6 bg-teal-400' : 'h-0 bg-transparent'
                      }`}
                    />
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive ? 'text-teal-300' : 'text-slate-400 group-hover:text-teal-200'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Role Pill */}
        <div className="p-4 border-t border-white/10 bg-black/20">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                Signed in role
              </p>
              <p className="text-xs font-semibold text-teal-200 truncate">
                {user?.role_name || 'Guest'}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
