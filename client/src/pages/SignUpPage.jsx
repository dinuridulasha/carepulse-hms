import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Droplets,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  MapPin,
  Phone,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import api from '../services/api';
import {
  isMinLength,
  isPastOrTodayDate,
  isRequired,
  validateFields,
} from '../utils/validators';

const NATIONALITIES = [
  'Sri Lankan',
  'Indian',
  'Maldivian',
  'British',
  'Australian',
  'American',
  'Other',
];

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateSignUpEmail(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed || !EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address (e.g. name@example.com)';
  }
  return '';
}

function normalizeSriLankanMobile(rawMobile) {
  const digits = String(rawMobile || '').replace(/[\s()-]/g, '').replace(/^\+94/, '').replace(/^0/, '');
  return digits ? `+94${digits}` : '';
}

export default function SignUpPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    nationality: 'Sri Lankan',
    mobileLocal: '',
    full_name: '',
    dob: '',
    email: '',
    gender: 'Male',
    blood_group: '',
    address: '',
    password: '',
    confirmPassword: '',
  });

  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (apiError) setApiError('');
  };

  const handleMobileChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9);
    setForm((prev) => ({ ...prev, mobileLocal: digitsOnly }));
    setErrors((prev) => ({
      ...prev,
      mobileLocal:
        digitsOnly.length > 0 && digitsOnly.length < 9
          ? 'Please enter a valid 9-digit mobile number (e.g. 771234567)'
          : '',
    }));
    if (apiError) setApiError('');
  };

  const validateStep1 = () => {
    const { errors: stepErrors, isValid } = validateFields({
      nationality: isRequired(form.nationality, 'Nationality is required'),
      mobileLocal: !/^\d{9}$/.test(form.mobileLocal)
        ? 'Please enter a valid 9-digit mobile number (e.g. 771234567)'
        : '',
      full_name: isRequired(form.full_name, 'Full name is required'),
      dob: isPastOrTodayDate(form.dob, 'Date of birth cannot be in the future'),
    });
    setErrors(stepErrors);
    return isValid;
  };

  const validateStep2 = (emailValue = form.email) => {
    const trimmedEmail = String(emailValue || '').trim();
    const { errors: stepErrors, isValid } = validateFields({
      email: validateSignUpEmail(trimmedEmail),
      gender: isRequired(form.gender, 'Please select your gender'),
      password: isMinLength(form.password, 6, 'Password must be at least 6 characters'),
      confirmPassword:
        !form.confirmPassword
          ? 'Please confirm your password'
          : form.password !== form.confirmPassword
          ? 'Passwords do not match'
          : '',
    });
    setErrors(stepErrors);
    return isValid;
  };

  const handleNext = (e) => {
    e.preventDefault();
    setApiError('');
    if (validateStep1()) {
      setStep(2);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    const trimmedEmail = form.email.trim();
    if (trimmedEmail !== form.email) {
      setForm((prev) => ({ ...prev, email: trimmedEmail }));
    }
    if (!validateStep2(trimmedEmail)) return;

    setSubmitting(true);
    try {
      const payload = {
        nationality: form.nationality.trim(),
        phone: normalizeSriLankanMobile(form.mobileLocal),
        full_name: form.full_name.trim(),
        dob: form.dob,
        email: trimmedEmail,
        gender: form.gender,
        blood_group: form.blood_group || null,
        address: form.address.trim() || null,
        password: form.password,
      };
      const { data } = await api.post('/auth/register-patient', payload);
      setSuccessMessage(
        data?.message || 'Patient account created successfully. You can now sign in.'
      );
    } catch (err) {
      setApiError(
        err.response?.data?.message || 'Unable to create account right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 sm:py-14">
        <div className="w-full max-w-4xl rounded-3xl bg-gradient-to-br from-slate-900 via-teal-800 to-sky-700 p-2 sm:p-3 shadow-2xl shadow-sky-950/15">
          <div className="grid grid-cols-1 md:grid-cols-12 rounded-2xl overflow-hidden">
            {/* Left Branding Panel */}
            <div className="md:col-span-5 text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute -bottom-16 -right-16 w-56 h-56 rounded-full bg-teal-400/15 blur-2xl pointer-events-none" />
              <div className="absolute -top-12 -left-12 w-44 h-44 rounded-full bg-sky-400/15 blur-2xl pointer-events-none" />

              <div className="relative z-10">
                <Link to="/" className="inline-flex items-center gap-3 group">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-400 to-sky-500 flex items-center justify-center shadow-lg shadow-teal-950/40">
                    <Activity className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-lg font-bold tracking-tight leading-tight">CarePulse HMS</p>
                    <p className="text-[11px] uppercase tracking-wider text-teal-200 font-semibold">
                      Patient Portal
                    </p>
                  </div>
                </Link>

                <div className="mt-10">
                  <h1 className="text-2xl sm:text-3xl font-bold leading-snug tracking-tight">
                    Welcome to CarePulse HMS
                  </h1>
                  <p className="mt-3 text-sm text-teal-50/90 leading-relaxed">
                    Register as a patient to manage appointments, medical records, and bills online.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Form Panel */}
            <div className="md:col-span-7 bg-white rounded-2xl p-7 sm:p-10 flex flex-col justify-between">
              <div>
                <Link
                  to="/"
                  className="text-sm text-slate-500 hover:text-teal-600 inline-flex items-center gap-1.5 mb-4 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Home</span>
                </Link>
            {/* 2-Step Progress Bar */}
            <div className="mb-7">
              <div className="flex items-center justify-between text-xs font-semibold mb-2.5">
                <span className={step === 1 ? 'text-teal-700' : 'text-teal-600'}>
                  Step 1: Contact & Identity
                </span>
                <span className={step === 2 ? 'text-teal-700' : 'text-slate-400'}>
                  Step 2: Account & Details
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="h-2 rounded-full bg-gradient-to-r from-teal-500 to-sky-500 transition-all" />
                <div
                  className={`h-2 rounded-full transition-all ${
                    step === 2
                      ? 'bg-gradient-to-r from-teal-500 to-sky-500'
                      : 'bg-slate-200'
                  }`}
                />
              </div>
            </div>

            {apiError && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{apiError}</span>
              </div>
            )}

            {successMessage ? (
              <div className="py-6 text-center space-y-5">
                <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Registration Complete</h2>
                  <p className="mt-2 text-sm text-slate-600">{successMessage}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white text-sm font-semibold shadow-md shadow-teal-600/20 transition"
                >
                  Continue to Sign In
                </button>
              </div>
            ) : step === 1 ? (
              <form onSubmit={handleNext} noValidate className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Create Patient Account</h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Enter your contact and identity information to begin.
                  </p>
                </div>

                {/* Nationality */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nationality <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={form.nationality}
                      onChange={(e) => updateField('nationality', e.target.value)}
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                        errors.nationality ? 'border-red-400' : 'border-slate-200 focus:border-teal-500'
                      }`}
                    >
                      {NATIONALITIES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>
                  {errors.nationality && (
                    <p className="mt-1 text-xs text-red-600">{errors.nationality}</p>
                  )}
                </div>

                {/* Mobile Number (+94 prefix) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <div
                    className={`flex rounded-xl border overflow-hidden focus-within:ring-2 focus-within:ring-teal-500/25 ${
                      errors.mobileLocal
                        ? 'border-red-400'
                        : 'border-slate-200 focus-within:border-teal-500'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 px-3.5 bg-slate-50 border-r border-slate-200 text-sm font-semibold text-slate-700 select-none">
                      <Phone className="w-3.5 h-3.5 text-teal-600" />
                      +94
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={9}
                      value={form.mobileLocal}
                      onChange={handleMobileChange}
                      placeholder="771234567"
                      className="flex-1 px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none"
                    />
                  </div>
                  {errors.mobileLocal && (
                    <p className="mt-1 text-xs text-red-600">{errors.mobileLocal}</p>
                  )}
                </div>

                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={form.full_name}
                      onChange={(e) => updateField('full_name', e.target.value)}
                      placeholder="e.g. Kasun Perera"
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                        errors.full_name ? 'border-red-400' : 'border-slate-200 focus:border-teal-500'
                      }`}
                    />
                  </div>
                  {errors.full_name && (
                    <p className="mt-1 text-xs text-red-600">{errors.full_name}</p>
                  )}
                </div>

                {/* Date of Birth */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Date of Birth <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      max={new Date().toISOString().split('T')[0]}
                      value={form.dob}
                      onChange={(e) => updateField('dob', e.target.value)}
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                        errors.dob ? 'border-red-400' : 'border-slate-200 focus:border-teal-500'
                      }`}
                    />
                  </div>
                  {errors.dob && (
                    <p className="mt-1 text-xs text-red-600">{errors.dob}</p>
                  )}
                </div>

                {/* Step 1 Actions */}
                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  <button
                    type="submit"
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white text-sm font-semibold shadow-md shadow-teal-600/20 transition"
                  >
                    Next
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Account & Medical Info</h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Complete your login credentials and basic clinical profile.
                  </p>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => {
                        const nextEmail = e.target.value;
                        updateField('email', nextEmail);
                        if (errors.email) {
                          setErrors((prev) => ({
                            ...prev,
                            email: validateSignUpEmail(nextEmail),
                          }));
                        }
                      }}
                      onBlur={() => {
                        if (form.email.trim()) {
                          setErrors((prev) => ({
                            ...prev,
                            email: validateSignUpEmail(form.email),
                          }));
                        }
                      }}
                      placeholder="you@example.com"
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                        errors.email ? 'border-red-400' : 'border-slate-200 focus:border-teal-500'
                      }`}
                    />
                  </div>
                  {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                </div>

                {/* Gender & Blood Group */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Gender <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={form.gender}
                      onChange={(e) => updateField('gender', e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                        errors.gender ? 'border-red-400' : 'border-slate-200 focus:border-teal-500'
                      }`}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                    {errors.gender && (
                      <p className="mt-1 text-xs text-red-600">{errors.gender}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Blood Group <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <div className="relative">
                      <Droplets className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={form.blood_group}
                        onChange={(e) => updateField('blood_group', e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                      >
                        <option value="">Not specified</option>
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Address (Optional) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Address <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => updateField('address', e.target.value)}
                      placeholder="Street, city, postal code"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={form.password}
                      onChange={(e) => updateField('password', e.target.value)}
                      placeholder="Minimum 6 characters"
                      className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                        errors.password ? 'border-red-400' : 'border-slate-200 focus:border-teal-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-xs text-red-600">{errors.password}</p>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Confirm Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={form.confirmPassword}
                      onChange={(e) => updateField('confirmPassword', e.target.value)}
                      placeholder="Re-enter your password"
                      className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                        errors.confirmPassword
                          ? 'border-red-400'
                          : 'border-slate-200 focus:border-teal-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="mt-1 text-xs text-red-600">{errors.confirmPassword}</p>
                  )}
                </div>

                {/* Step 2 Actions */}
                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setErrors({});
                      setApiError('');
                      setStep(1);
                    }}
                    disabled={submitting}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-60"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-700 hover:to-sky-700 text-white text-sm font-semibold shadow-md shadow-teal-600/20 transition disabled:opacity-60"
                  >
                    {submitting ? 'Creating Account...' : 'Create Account'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Bottom Login Link */}
          <div className="mt-7 pt-5 border-t border-slate-100 text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-teal-600 hover:text-teal-700">
              Sign in
            </Link>
          </div>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
