import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  Lock,
  LogIn,
  Sparkles,
  User,
} from 'lucide-react';
import Modal from '../../components/Modal';
import PublicHeader from '../../components/PublicHeader';
import PublicFooter from '../../components/PublicFooter';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { isMinLength, isRequired, validateFields } from '../../utils/validators';

const DEMO_ACCOUNTS = [
  { role: 'Administrator', username: 'admin', password: 'Hms@2026!', accent: 'bg-sky-50/90 text-sky-800 border-sky-200/80 hover:bg-sky-100 hover:border-sky-300' },
  { role: 'Doctor', username: 'dr_carter', password: 'Hms@2026!', accent: 'bg-teal-50/90 text-teal-800 border-teal-200/80 hover:bg-teal-100 hover:border-teal-300' },
  { role: 'Nurse', username: 'nurse_claire', password: 'Hms@2026!', accent: 'bg-cyan-50/90 text-cyan-800 border-cyan-200/80 hover:bg-cyan-100 hover:border-cyan-300' },
  { role: 'Receptionist', username: 'reception_maya', password: 'Hms@2026!', accent: 'bg-indigo-50/90 text-indigo-800 border-indigo-200/80 hover:bg-indigo-100 hover:border-indigo-300' },
  { role: 'Laboratory Staff', username: 'lab_liam', password: 'Hms@2026!', accent: 'bg-amber-50/90 text-amber-800 border-amber-200/80 hover:bg-amber-100 hover:border-amber-300' },
  { role: 'Pharmacist', username: 'pharm_noah', password: 'Hms@2026!', accent: 'bg-emerald-50/90 text-emerald-800 border-emerald-200/80 hover:bg-emerald-100 hover:border-emerald-300' },
  { role: 'Accountant', username: 'acct_olivia', password: 'Hms@2026!', accent: 'bg-slate-100/90 text-slate-800 border-slate-200/80 hover:bg-slate-200/80 hover:border-slate-300' },
];

export default function LoginPage() {
  const { login, isAuthenticated, sessionNotice, clearSessionNotice } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [demoUsernames, setDemoUsernames] = useState({});

  // Forgot Password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetForm, setResetForm] = useState({
    identifier: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [resetFieldErrors, setResetFieldErrors] = useState({});
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    let active = true;
    api
      .get('/auth/demo-accounts')
      .then(({ data }) => {
        if (!active || !Array.isArray(data?.accounts)) return;
        const map = {};
        for (const item of data.accounts) {
          if (item.role && item.username) {
            map[item.role] = item.username;
          }
        }
        setDemoUsernames(map);
      })
      .catch(() => {
        // Fallback silently to default DEMO_ACCOUNTS usernames
      });
    return () => {
      active = false;
    };
  }, []);

  const performLogin = async (loginId, loginPass) => {
    setError('');
    clearSessionNotice();
    setSubmitting(true);
    try {
      await login(loginId, loginPass);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const { errors, isValid } = validateFields({
      identifier: isRequired(identifier, 'Username or email is required'),
      password: isRequired(password, 'Password is required'),
    });
    setFieldErrors(errors);
    if (!isValid) return;
    performLogin(identifier, password);
  };

  const handleDemoLogin = (account) => {
    const resolvedUsername = demoUsernames[account.role] || account.username;
    setFieldErrors({});
    setIdentifier(resolvedUsername);
    setPassword(account.password);
    performLogin(resolvedUsername, account.password);
  };

  const openForgotModal = () => {
    setResetForm({
      identifier: identifier.trim(),
      newPassword: '',
      confirmPassword: '',
    });
    setResetFieldErrors({});
    setResetError('');
    setResetSuccess('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setForgotOpen(true);
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    const { errors, isValid } = validateFields({
      identifier: isRequired(resetForm.identifier, 'Username or email is required'),
      newPassword: isMinLength(
        resetForm.newPassword,
        6,
        'New password must be at least 6 characters'
      ),
      confirmPassword: !resetForm.confirmPassword
        ? 'Please confirm your new password'
        : resetForm.confirmPassword !== resetForm.newPassword
        ? 'Passwords do not match.'
        : '',
    });
    setResetFieldErrors(errors);
    if (!isValid) return;

    setResetError('');
    setResetSuccess('');
    setResetSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', {
        identifier: resetForm.identifier.trim(),
        newPassword: resetForm.newPassword,
      });
      setResetSuccess(
        data?.message || 'Password reset successfully. You can now sign in with your new password.'
      );
      setIdentifier(resetForm.identifier.trim());
      setPassword('');
    } catch (err) {
      setResetError(
        err.response?.data?.message || 'Unable to reset password. Please try again.'
      );
    } finally {
      setResetSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 sm:py-14">
        <div className="w-full max-w-5xl rounded-3xl bg-gradient-to-br from-slate-900 via-teal-800 to-sky-700 p-2 sm:p-3 shadow-2xl shadow-sky-950/15">
          <div className="grid md:grid-cols-12 rounded-2xl overflow-hidden">
            {/* Left Medical Brand Panel */}
            <div className="md:col-span-5 relative p-8 sm:p-10 text-white flex flex-col justify-between overflow-hidden">
              <div className="absolute -bottom-16 -right-16 w-56 h-56 rounded-full bg-teal-400/15 blur-2xl pointer-events-none" />
              <div className="absolute -top-12 -left-12 w-44 h-44 rounded-full bg-sky-400/15 blur-2xl pointer-events-none" />

              <div className="relative z-10">
                <Link to="/" className="inline-flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-400 to-sky-500 flex items-center justify-center shadow-lg shadow-teal-950/40">
                    <HeartPulse className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-lg font-bold tracking-tight leading-tight">CarePulse HMS</p>
                    <p className="text-[11px] uppercase tracking-wider text-teal-200 font-semibold">
                      Clinical Portal
                    </p>
                  </div>
                </Link>

                <h1 className="mt-10 text-3xl font-bold tracking-tight leading-tight">
                  Welcome to CarePulse HMS
                </h1>
                <p className="mt-3 text-sm text-teal-50/90 leading-relaxed">
                  Modern hospital command center connecting patient admissions, scheduling, EMR,
                  laboratory diagnostics, pharmacy stock, and billing in real time.
                </p>
              </div>
            </div>

            {/* Right Form & Demo Roles Panel */}
            <div className="md:col-span-7 p-8 sm:p-10 bg-white rounded-2xl">
              <Link
                to="/"
                className="text-sm text-slate-500 hover:text-teal-600 inline-flex items-center gap-1.5 mb-4 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Home</span>
              </Link>

              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    Sign in to your account
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Enter your hospital staff credentials to continue.
                  </p>
                </div>
                <div className="hidden sm:flex w-10 h-10 rounded-2xl bg-sky-50 border border-sky-100 items-center justify-center text-sky-600">
                  <Sparkles className="w-5 h-5" />
                </div>
              </div>

              {(error || sessionNotice) && (
                <div className="mt-5 flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm shadow-2xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error || sessionNotice}</span>
                </div>
              )}

              <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Username or Email
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, identifier: '' }));
                      }}
                      placeholder="e.g. admin or dr_carter"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/40 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 transition-all"
                    />
                  </div>
                  {fieldErrors.identifier && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.identifier}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50/40 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-sky-500/15 focus:border-sky-500 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>
                  )}
                  <div className="flex justify-end mt-2">
                    <button
                      type="button"
                      onClick={openForgotModal}
                      className="text-xs font-semibold text-teal-600 hover:text-teal-700 transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition-all shadow-md shadow-sky-600/20 hover:shadow-lg hover:shadow-sky-600/25 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
                </button>
              </form>

              {/* Quick Demo Logins for All 7 Roles */}
              <div className="mt-7 pt-6 border-t border-slate-100">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Quick Demo Sign-In (7 Roles)
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.username}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemoLogin(acc)}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-all shadow-2xs hover:-translate-y-0.5 disabled:opacity-50 cursor-pointer ${acc.accent}`}
                    >
                      {acc.role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100 text-center text-sm text-slate-500">
                Don&apos;t have an account?{' '}
                <Link to="/signup" className="font-semibold text-teal-600 hover:text-teal-700">
                  Sign up
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />

      {/* Forgot Password Modal */}
      <Modal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Your Password"
        maxWidth="max-w-md"
      >
        {resetError && (
          <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{resetError}</span>
          </div>
        )}

        {resetSuccess ? (
          <div className="py-4 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Password Updated</h3>
              <p className="mt-1 text-sm text-slate-600">{resetSuccess}</p>
            </div>
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
            >
              Back to Sign In
            </button>
          </div>
        ) : (
          <form noValidate onSubmit={handleResetSubmit} className="space-y-4">
            <p className="text-xs text-slate-500">
              Enter your registered username or email address and choose a new password.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Username or Email *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={resetForm.identifier}
                  onChange={(e) => {
                    setResetForm((p) => ({ ...p, identifier: e.target.value }));
                    setResetFieldErrors((p) => ({ ...p, identifier: '' }));
                    if (resetError) setResetError('');
                  }}
                  placeholder="e.g. dr_carter or user@gmail.com"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-sky-500/15 ${
                    resetFieldErrors.identifier
                      ? 'border-red-500'
                      : 'border-slate-200 focus:border-sky-500'
                  }`}
                />
              </div>
              {resetFieldErrors.identifier && (
                <p className="mt-1 text-xs text-rose-600">{resetFieldErrors.identifier}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                New Password *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  value={resetForm.newPassword}
                  onChange={(e) => {
                    const nextNew = e.target.value;
                    setResetForm((p) => ({ ...p, newPassword: nextNew }));
                    setResetFieldErrors((p) => ({
                      ...p,
                      newPassword:
                        nextNew && nextNew.length < 6
                          ? 'New password must be at least 6 characters'
                          : '',
                      confirmPassword:
                        resetForm.confirmPassword && resetForm.confirmPassword !== nextNew
                          ? 'Passwords do not match.'
                          : '',
                    }));
                  }}
                  placeholder="Minimum 6 characters"
                  className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-sky-500/15 ${
                    resetFieldErrors.newPassword
                      ? 'border-red-500'
                      : 'border-slate-200 focus:border-sky-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {resetFieldErrors.newPassword && (
                <p className="mt-1 text-xs text-rose-600">{resetFieldErrors.newPassword}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Confirm Password *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={resetForm.confirmPassword}
                  onChange={(e) => {
                    const nextConfirm = e.target.value;
                    setResetForm((p) => ({ ...p, confirmPassword: nextConfirm }));
                    setResetFieldErrors((p) => ({
                      ...p,
                      confirmPassword:
                        nextConfirm && nextConfirm !== resetForm.newPassword
                          ? 'Passwords do not match.'
                          : '',
                    }));
                  }}
                  placeholder="Re-enter new password"
                  className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-sky-500/15 ${
                    resetFieldErrors.confirmPassword
                      ? 'border-red-500'
                      : 'border-slate-200 focus:border-sky-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {resetFieldErrors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600">{resetFieldErrors.confirmPassword}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                disabled={resetSubmitting}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  resetSubmitting ||
                  (Boolean(resetForm.confirmPassword) &&
                    resetForm.confirmPassword !== resetForm.newPassword)
                }
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                {resetSubmitting ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
