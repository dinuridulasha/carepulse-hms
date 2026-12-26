import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { isMinLength, isRequired, validateFields } from '../utils/validators';

function validateProfileGmail(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Email is required';
  if (/[A-Z]/.test(trimmed)) return 'Email must use lowercase letters only.';
  if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(trimmed)) {
    return 'Please enter a valid lowercase @gmail.com address (e.g., name@gmail.com).';
  }
  return '';
}

const DEMO_USER_IDS = new Set([1, 2, 5, 6, 7, 8, 9]);
const DEMO_USERNAMES = new Set([
  'admin',
  'dr_carter',
  'nurse_claire',
  'reception_maya',
  'lab_liam',
  'pharm_noah',
  'acct_olivia',
]);

export default function ProfileModal({ isOpen, onClose }) {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);

  const [profileForm, setProfileForm] = useState({
    username: '',
    full_name: '',
    email: '',
    phone: '',
  });
  const [profileImage, setProfileImage] = useState('');
  const [profileIsDemo, setProfileIsDemo] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [savingPassword, setSavingPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [apiError, setApiError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('profile');
    setApiError('');
    setSuccessMsg('');
    setProfileErrors({});
    setPasswordErrors({});
    setPasswordForm({ newPassword: '', confirmPassword: '' });
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setImgFailed(false);

    setProfileForm({
      username: user?.username || '',
      full_name: user?.full_name || '',
      email: user?.email || '',
      phone: user?.phone || '',
    });
    setProfileImage(user?.profile_image || '');
    setProfileIsDemo(
      Boolean(
        user?.is_demo_account ||
          DEMO_USER_IDS.has(Number(user?.user_id)) ||
          DEMO_USERNAMES.has(user?.username)
      )
    );

    setLoading(true);
    api
      .get('/auth/me')
      .then(({ data }) => {
        const me = data?.user;
        if (!me) return;
        setProfileForm({
          username: me.username || '',
          full_name: me.full_name || '',
          email: me.email || '',
          phone: me.phone || '',
        });
        setProfileImage(me.profile_image || '');
        setProfileIsDemo(
          Boolean(
            me.is_demo_account ||
              DEMO_USER_IDS.has(Number(me.user_id)) ||
              DEMO_USERNAMES.has(me.username)
          )
        );
        updateUser(me);
      })
      .catch(() => {
        // Keep cached auth user details if /me fails
      })
      .finally(() => setLoading(false));
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const isDemoAccount = Boolean(
    profileIsDemo ||
      DEMO_USER_IDS.has(Number(user?.user_id)) ||
      DEMO_USERNAMES.has(user?.username)
  );

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const phoneDigits = profileForm.phone.trim();
    const { errors, isValid } = validateFields({
      username: isDemoAccount ? '' : isRequired(profileForm.username, 'Username is required'),
      email: validateProfileGmail(profileForm.email),
      phone:
        phoneDigits && !/^\d{10}$/.test(phoneDigits)
          ? 'Phone number must be exactly 10 digits'
          : '',
    });
    setProfileErrors(errors);
    if (!isValid) return;

    setApiError('');
    setSuccessMsg('');
    setSavingProfile(true);
    try {
      const payload = {
        full_name: profileForm.full_name.trim(),
        email: profileForm.email.trim(),
        phone: phoneDigits || null,
      };
      if (!isDemoAccount) {
        payload.username = profileForm.username.trim();
      }
      const { data } = await api.put('/auth/profile', payload);
      if (data?.user) {
        updateUser(data.user);
      }
      setSuccessMsg(data?.message || 'Profile updated successfully.');
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    const { errors, isValid } = validateFields({
      newPassword: isMinLength(
        passwordForm.newPassword,
        6,
        'New password must be at least 6 characters'
      ),
      confirmPassword: !passwordForm.confirmPassword
        ? 'Please confirm your new password'
        : passwordForm.confirmPassword !== passwordForm.newPassword
        ? 'Passwords do not match.'
        : '',
    });
    setPasswordErrors(errors);
    if (!isValid) return;

    setApiError('');
    setSuccessMsg('');
    setSavingPassword(true);
    try {
      const { data } = await api.put('/auth/profile', {
        newPassword: passwordForm.newPassword,
        confirmPassword: passwordForm.confirmPassword,
      });
      setPasswordForm({ newPassword: '', confirmPassword: '' });
      setPasswordErrors({});
      setSuccessMsg(data?.message || 'Password updated successfully.');
    } catch (err) {
      setApiError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const avatarSrc = profileImage && !imgFailed ? resolveAssetUrl(profileImage) : '';

  if (!isOpen) return null;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-label="My Profile"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col"
      >
        {/* Subtle Drawer Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70 shrink-0">
          <h2 className="text-lg font-semibold text-slate-900">My Profile</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
            aria-label="Close profile drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Compact Profile Summary Header */}
      <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 to-teal-50/70 border border-sky-200/70 mb-4">
        <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-100 text-slate-400 flex items-center justify-center ring-2 ring-white shadow-xs shrink-0">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={profileForm.username || 'User profile'}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <User className="w-5 h-5" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900 truncate">
            {profileForm.full_name || profileForm.username || user?.username}
          </p>
          <p className="text-xs text-slate-500 truncate">@{profileForm.username || user?.username}</p>
          <p className="text-[11px] text-teal-700 font-semibold mt-0.5 inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{user?.role_name}</span>
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex w-full rounded-xl bg-slate-100 p-1 mb-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab('profile');
            setApiError('');
            setSuccessMsg('');
          }}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'profile'
              ? 'bg-white text-teal-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>View / Edit Profile</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('password');
            setApiError('');
            setSuccessMsg('');
          }}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
            activeTab === 'password'
              ? 'bg-white text-teal-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Change Password</span>
        </button>
      </div>

      {apiError && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{apiError}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {activeTab === 'profile' ? (
        <form noValidate onSubmit={handleSaveProfile} className="space-y-4">
          {loading && <p className="text-xs text-slate-400">Syncing latest profile details...</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Username *
              </label>
              <input
                type="text"
                required
                disabled={isDemoAccount}
                readOnly={isDemoAccount}
                value={profileForm.username}
                onChange={(e) => {
                  if (isDemoAccount) return;
                  setProfileForm((p) => ({ ...p, username: e.target.value }));
                  setProfileErrors((p) => ({ ...p, username: '' }));
                  if (successMsg) setSuccessMsg('');
                }}
                placeholder="e.g. admin"
                className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/25 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
                  profileErrors.username
                    ? 'border-red-500'
                    : 'border-slate-200 focus:border-teal-500'
                }`}
              />
              {isDemoAccount && (
                <p className="mt-1 text-[11px] text-slate-400">
                  Demo account username is locked for Quick Demo Sign-In.
                </p>
              )}
              {profileErrors.username && (
                <p className="mt-1 text-xs text-red-500">{profileErrors.username}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={profileForm.full_name}
                onChange={(e) => {
                  setProfileForm((p) => ({ ...p, full_name: e.target.value }));
                  if (successMsg) setSuccessMsg('');
                }}
                placeholder="e.g. Kasun Perera"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={profileForm.email}
                onChange={(e) => {
                  const nextEmail = e.target.value;
                  setProfileForm((p) => ({ ...p, email: nextEmail }));
                  setProfileErrors((p) => ({
                    ...p,
                    email: nextEmail.trim() ? validateProfileGmail(nextEmail) : '',
                  }));
                  if (successMsg) setSuccessMsg('');
                }}
                placeholder="name@gmail.com"
                className={`w-full pl-10 pr-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                  profileErrors.email ? 'border-red-500' : 'border-slate-200 focus:border-teal-500'
                }`}
              />
            </div>
            {profileErrors.email && (
              <p className="mt-1 text-xs text-red-500">{profileErrors.email}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={profileForm.phone}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setProfileForm((p) => ({ ...p, phone: digitsOnly }));
                  setProfileErrors((p) => ({
                    ...p,
                    phone:
                      digitsOnly.length > 0 && digitsOnly.length < 10
                        ? 'Phone number must be exactly 10 digits'
                        : '',
                  }));
                  if (successMsg) setSuccessMsg('');
                }}
                placeholder="0771234567"
                className={`w-full pl-10 pr-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                  profileErrors.phone ? 'border-red-500' : 'border-slate-200 focus:border-teal-500'
                }`}
              />
            </div>
            {profileErrors.phone && (
              <p className="mt-1 text-xs text-red-500">{profileErrors.phone}</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      ) : (
        <form noValidate onSubmit={handleSavePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Password *
            </label>
            <div className="relative">
              <input
                type={showNewPassword ? 'text' : 'password'}
                required
                value={passwordForm.newPassword}
                onChange={(e) => {
                  const nextNew = e.target.value;
                  setPasswordForm((p) => ({ ...p, newPassword: nextNew }));
                  setPasswordErrors((p) => ({
                    ...p,
                    newPassword:
                      nextNew && nextNew.length < 6
                        ? 'New password must be at least 6 characters'
                        : '',
                    confirmPassword:
                      passwordForm.confirmPassword && passwordForm.confirmPassword !== nextNew
                        ? 'Passwords do not match.'
                        : '',
                  }));
                  if (successMsg) setSuccessMsg('');
                }}
                placeholder="Minimum 6 characters"
                className={`w-full px-3.5 pr-10 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                  passwordErrors.newPassword
                    ? 'border-red-500'
                    : 'border-slate-200 focus:border-teal-500'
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
            {passwordErrors.newPassword && (
              <p className="mt-1 text-xs text-red-500">{passwordErrors.newPassword}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm Password *
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                required
                value={passwordForm.confirmPassword}
                onChange={(e) => {
                  const nextConfirm = e.target.value;
                  setPasswordForm((p) => ({ ...p, confirmPassword: nextConfirm }));
                  setPasswordErrors((p) => ({
                    ...p,
                    confirmPassword:
                      nextConfirm && nextConfirm !== passwordForm.newPassword
                        ? 'Passwords do not match.'
                        : '',
                  }));
                  if (successMsg) setSuccessMsg('');
                }}
                placeholder="Re-enter new password"
                className={`w-full px-3.5 pr-10 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                  passwordErrors.confirmPassword
                    ? 'border-red-500'
                    : 'border-slate-200 focus:border-teal-500'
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
            {passwordErrors.confirmPassword && (
              <p className="mt-1 text-xs text-red-500">{passwordErrors.confirmPassword}</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={
                savingPassword ||
                (Boolean(passwordForm.confirmPassword) &&
                  passwordForm.confirmPassword !== passwordForm.newPassword)
              }
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      )}
        </div>
      </div>
    </div>,
    document.body
  );
}
