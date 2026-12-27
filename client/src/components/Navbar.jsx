import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { LogOut, Menu, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resolveAssetUrl } from '../services/api';
import { NAV_ITEMS } from '../utils/roles';
import ProfileModal from './ProfileModal';

export default function Navbar({ onMenuToggle }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [profileOpen, setProfileOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'light';
    return localStorage.getItem('hms_theme') === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('hms_theme', theme);
  }, [theme]);

  const currentNav = NAV_ITEMS.find((item) => location.pathname.startsWith(item.path));
  const pageTitle = currentNav?.label || 'Hospital Management System';
  const userName = user?.full_name?.trim() || user?.display_name?.trim() || user?.username || 'User';
  const initial = (user?.username || 'U').slice(0, 1).toUpperCase();
  const avatarSrc = user?.profile_image ? resolveAssetUrl(user.profile_image) : '';

  return (
    <header className="h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuToggle}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-block w-2 h-2 rounded-full bg-teal-500" />
            <h1 className="text-lg font-bold tracking-tight text-slate-900 leading-tight">
              {pageTitle}
            </h1>
          </div>
          <p className="text-xs text-slate-500 hidden sm:block">
            Integrated Clinical &amp; Operational Portal
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <span className="hidden md:inline-block text-sm font-medium text-slate-600 dark:text-slate-300">
          Welcome,{' '}
          <span className="font-semibold text-teal-700 dark:text-teal-300">{userName}</span>
        </span>

        <button
          type="button"
          onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="p-2 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          title="My Profile"
          className="flex items-center gap-2.5 px-2.5 sm:px-3 py-1.5 rounded-2xl bg-gradient-to-r from-sky-50 to-teal-50/70 border border-sky-200/70 hover:border-teal-300 hover:shadow-sm shadow-2xs transition cursor-pointer"
        >
          <div className="relative">
            <div className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-br from-sky-600 to-teal-600 text-white text-xs font-bold flex items-center justify-center ring-2 ring-white shadow-xs">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={user?.username || 'Profile'}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-full h-full object-cover"
                />
              ) : (
                initial
              )}
            </div>
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-semibold text-slate-900 leading-none">{user?.username}</p>
            <p className="text-[11px] text-teal-700 font-medium mt-0.5 leading-none flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              {user?.role_name}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 hover:text-rose-700 hover:bg-rose-50 border border-slate-200/90 hover:border-rose-200 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </header>
  );
}
