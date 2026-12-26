import { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, CalendarClock, Camera, Edit2, Eye, EyeOff, Plus, Search, Stethoscope, User } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import { formatCurrency, formatDoctorName } from '../../utils/formatters';
import {
  isMinLength,
  isPositiveNumber,
  isRequired,
  isValidEmail,
  validateFields,
} from '../../utils/validators';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import DoctorSchedule from './DoctorSchedule';

function validateAddDoctorEmail(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Email is required';
  if (/[A-Z]/.test(trimmed)) return 'Email must use lowercase letters only.';
  if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(trimmed)) {
    return 'Please enter a valid lowercase @gmail.com address (e.g., name@gmail.com).';
  }
  return '';
}

function DoctorAvatar({ name, imageUrl }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const showImage = Boolean(imageUrl && !imgFailed);

  return (
    <div className="relative inline-flex shrink-0">
      <div className="w-12 h-12 relative overflow-hidden rounded-full bg-slate-100 text-slate-400 flex items-center justify-center ring-2 ring-white shadow-sm">
        <User className="w-5 h-5" />
        {showImage && (
          <img
            src={imageUrl}
            alt={name || 'Doctor'}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
      </div>
      <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 border-white flex items-center justify-center shadow-2xs bg-teal-600 text-white">
        <Stethoscope className="w-2.5 h-2.5" />
      </span>
    </div>
  );
}

export default function DoctorList() {
  const { user } = useAuth();
  const isAdmin = user?.role_name === ROLES.ADMIN;
  const canEditSchedule = [ROLES.ADMIN, ROLES.DOCTOR].includes(user?.role_name);

  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [deptFilter, setDeptFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Doctor modal state
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [doctorForm, setDoctorForm] = useState({
    full_name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    department_id: '',
    specialization: '',
    consultation_fee: '2500',
    status: 'Active',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [savingDoctor, setSavingDoctor] = useState(false);
  const [doctorFieldErrors, setDoctorFieldErrors] = useState({});
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profilePreviewUrl, setProfilePreviewUrl] = useState('');
  const objectUrlRef = useRef('');

  const clearPreviewObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
  };

  useEffect(() => {
    return () => clearPreviewObjectUrl();
  }, []);

  // Department modal state
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [deptForm, setDeptForm] = useState({ name: '', description: '' });
  const [deptFieldErrors, setDeptFieldErrors] = useState({});

  // Schedule modal state
  const [scheduleDoctor, setScheduleDoctor] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [docsRes, deptsRes] = await Promise.allSettled([
        api.get('/doctors', {
          params: {
            department_id: deptFilter || undefined,
            search: search.trim() || undefined,
          },
        }),
        api.get('/doctors/departments'),
      ]);

      const errors = [];

      if (docsRes.status === 'fulfilled') {
        setDoctors(docsRes.value.data.data || []);
      } else {
        const msg =
          docsRes.reason?.response?.data?.message ||
          docsRes.reason?.message ||
          'Failed to load doctors.';
        errors.push(msg);
      }

      if (deptsRes.status === 'fulfilled') {
        setDepartments(deptsRes.value.data.data || []);
      } else {
        const msg =
          deptsRes.reason?.response?.data?.message ||
          deptsRes.reason?.message ||
          'Failed to load departments.';
        errors.push(msg);
      }

      if (errors.length > 0) {
        setError(errors.join(' '));
      }
    } finally {
      setLoading(false);
    }
  }, [deptFilter, search]);

  useEffect(() => {
    const timer = setTimeout(fetchData, 200);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const openAddDoctor = () => {
    clearPreviewObjectUrl();
    setProfileImageFile(null);
    setProfilePreviewUrl('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setEditingDoctor(null);
    setDoctorFieldErrors({});
    setDoctorForm({
      full_name: '',
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
      department_id: departments[0]?.department_id ? String(departments[0].department_id) : '',
      specialization: '',
      consultation_fee: '2500',
      status: 'Active',
    });
    setDoctorModalOpen(true);
  };

  const openEditDoctor = (doc) => {
    clearPreviewObjectUrl();
    setProfileImageFile(null);
    setProfilePreviewUrl(doc.profile_image ? resolveAssetUrl(doc.profile_image) : '');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setEditingDoctor(doc);
    setDoctorFieldErrors({});
    setDoctorForm({
      full_name: doc.full_name || doc.display_name || doc.username || '',
      username: doc.username || '',
      email: doc.email || '',
      password: '',
      confirmPassword: '',
      department_id: doc.department_id ? String(doc.department_id) : '',
      specialization: doc.specialization || '',
      consultation_fee: String(doc.consultation_fee ?? 0),
      status: doc.is_active ? 'Active' : 'Inactive',
    });
    setDoctorModalOpen(true);
  };

  const handleProfilePhotoChange = (e) => {
    const file = e.target.files?.[0] || null;
    clearPreviewObjectUrl();
    if (!file) {
      setProfileImageFile(null);
      setProfilePreviewUrl(
        editingDoctor?.profile_image ? resolveAssetUrl(editingDoctor.profile_image) : ''
      );
      setDoctorFieldErrors((p) => ({ ...p, profile_image: '' }));
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setProfileImageFile(null);
      setDoctorFieldErrors((p) => ({
        ...p,
        profile_image: 'Only JPG, PNG, or WEBP images are allowed',
      }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileImageFile(null);
      setDoctorFieldErrors((p) => ({
        ...p,
        profile_image: 'Profile photo must be 2 MB or smaller',
      }));
      return;
    }

    const preview = URL.createObjectURL(file);
    objectUrlRef.current = preview;
    setProfileImageFile(file);
    setProfilePreviewUrl(preview);
    setDoctorFieldErrors((p) => ({ ...p, profile_image: '' }));
  };

  const handleSaveDoctor = async (e) => {
    e.preventDefault();
    const parsedDeptId = Number(doctorForm.department_id);
    const rules = {
      full_name: isRequired(doctorForm.full_name, 'Full name is required'),
      email: editingDoctor
        ? isValidEmail(doctorForm.email)
        : validateAddDoctorEmail(doctorForm.email),
      department_id: !doctorForm.department_id
        ? 'Department is required'
        : !Number.isInteger(parsedDeptId) || parsedDeptId <= 0
        ? 'Please select a valid department'
        : '',
      specialization: isRequired(doctorForm.specialization, 'Specialization is required'),
      consultation_fee: isPositiveNumber(
        doctorForm.consultation_fee,
        'Consultation fee must be greater than 0'
      ),
    };
    if (!editingDoctor) {
      rules.username = isRequired(doctorForm.username, 'Username is required');
      rules.password = isMinLength(doctorForm.password, 6, 'Password must be at least 6 characters');
      rules.confirmPassword = !doctorForm.confirmPassword
        ? 'Please confirm your password'
        : doctorForm.confirmPassword !== doctorForm.password
        ? 'Passwords do not match.'
        : '';
    }
    const { errors, isValid } = validateFields(rules);
    setDoctorFieldErrors((prev) => ({ ...errors, profile_image: prev.profile_image || '' }));
    if (!isValid || doctorFieldErrors.profile_image) return;

    setSavingDoctor(true);
    setError('');
    try {
      const numericDeptId = Number(doctorForm.department_id);
      const numericFee = Number(doctorForm.consultation_fee);

      let payload;
      if (profileImageFile) {
        const formData = new FormData();
        formData.append('full_name', doctorForm.full_name.trim());
        formData.append('email', doctorForm.email.trim());
        formData.append('department_id', String(numericDeptId));
        formData.append('specialization', doctorForm.specialization.trim());
        formData.append('consultation_fee', String(numericFee));
        formData.append('profile_image', profileImageFile);

        if (editingDoctor) {
          formData.append('is_active', doctorForm.status === 'Active' ? 'true' : 'false');
        } else {
          formData.append('username', doctorForm.username.trim());
          formData.append('password', doctorForm.password);
        }
        payload = formData;
      } else {
        payload = editingDoctor
          ? {
              full_name: doctorForm.full_name.trim(),
              email: doctorForm.email.trim(),
              department_id: numericDeptId,
              specialization: doctorForm.specialization.trim(),
              consultation_fee: numericFee,
              is_active: doctorForm.status === 'Active',
            }
          : {
              full_name: doctorForm.full_name.trim(),
              username: doctorForm.username.trim(),
              email: doctorForm.email.trim(),
              password: doctorForm.password,
              department_id: numericDeptId,
              specialization: doctorForm.specialization.trim(),
              consultation_fee: numericFee,
            };
      }

      if (editingDoctor) {
        await api.put(`/doctors/${editingDoctor.doctor_id}`, payload);
      } else {
        await api.post('/doctors', payload);
      }
      clearPreviewObjectUrl();
      setProfileImageFile(null);
      setDoctorModalOpen(false);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save doctor.');
    } finally {
      setSavingDoctor(false);
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    const { errors, isValid } = validateFields({
      name: isRequired(deptForm.name, 'Department name is required'),
    });
    setDeptFieldErrors(errors);
    if (!isValid) return;

    setError('');
    try {
      await api.post('/doctors/departments', deptForm);
      setDeptForm({ name: '', description: '' });
      setDeptModalOpen(false);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create department.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctor name, email, or specialization..."
              className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="">All Departments</option>
            {departments.map((dept) => (
              <option key={dept.department_id} value={dept.department_id}>
                {dept.name} ({dept.doctor_count})
              </option>
            ))}
          </select>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDeptModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-700"
            >
              <Building2 className="w-4 h-4 text-teal-600" />
              <span>Add Department</span>
            </button>
            <button
              type="button"
              onClick={openAddDoctor}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Add Doctor</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Doctors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {loading ? (
          <p className="text-sm text-slate-500 col-span-full text-center py-8">Loading doctors...</p>
        ) : doctors.length === 0 ? (
          <p className="text-sm text-slate-500 col-span-full text-center py-8">No doctors found.</p>
        ) : (
          doctors.map((doc) => (
            <div
              key={doc.doctor_id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-sky-200 transition-all duration-200 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <DoctorAvatar
                      name={formatDoctorName(doc)}
                      imageUrl={doc.profile_image ? resolveAssetUrl(doc.profile_image) : ''}
                    />
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 truncate">
                        {formatDoctorName(doc)}
                      </h3>
                      <p className="text-xs font-semibold text-teal-700 mt-0.5 truncate">
                        {doc.specialization}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={doc.is_active ? 'Active' : 'Inactive'} />
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                  <p>
                    <span className="text-slate-400">Department:</span>{' '}
                    <span className="font-semibold text-slate-800">{doc.department_name}</span>
                  </p>
                  <p>
                    <span className="text-slate-400">Username:</span> @{doc.username}
                  </p>
                  <p className="truncate">
                    <span className="text-slate-400">Email:</span> {doc.email}
                  </p>
                  <p>
                    <span className="text-slate-400">Consultation Fee:</span>{' '}
                    <span className="font-bold text-sky-700">
                      {formatCurrency(doc.consultation_fee)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                {canEditSchedule && (
                  <button
                    type="button"
                    onClick={() => setScheduleDoctor(doc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold transition"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>Schedule</span>
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => openEditDoctor(doc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold transition"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add/Edit Doctor Modal */}
      <Modal
        isOpen={doctorModalOpen}
        onClose={() => {
          clearPreviewObjectUrl();
          setDoctorModalOpen(false);
        }}
        title={editingDoctor ? `Edit ${formatDoctorName(editingDoctor)}` : 'Add New Doctor'}
      >
        <form noValidate onSubmit={handleSaveDoctor} className="space-y-4">
          {/* Optional Profile Photo Upload */}
          <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="w-12 h-12 rounded-full overflow-hidden bg-gradient-to-br from-sky-600 to-teal-500 text-white flex items-center justify-center ring-2 ring-white shadow-xs shrink-0">
              {profilePreviewUrl ? (
                <img
                  src={profilePreviewUrl}
                  alt="Profile preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-5 h-5 text-white/90" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Profile Photo (Optional · JPG, PNG, WEBP · Max 2MB)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleProfilePhotoChange}
                className="block w-full text-xs text-slate-600 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-sky-50 file:text-sky-700 file:font-medium hover:file:bg-sky-100"
              />
              {doctorFieldErrors.profile_image && (
                <p className="mt-1 text-xs text-rose-600">{doctorFieldErrors.profile_image}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={doctorForm.full_name}
              onChange={(e) => {
                setDoctorForm((p) => ({ ...p, full_name: e.target.value }));
                setDoctorFieldErrors((p) => ({ ...p, full_name: '' }));
              }}
              placeholder="e.g. Dr. John Jones"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {doctorFieldErrors.full_name && (
              <p className="mt-1 text-xs text-rose-600">{doctorFieldErrors.full_name}</p>
            )}
          </div>

          {!editingDoctor && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
                  <input
                    type="text"
                    required
                    value={doctorForm.username}
                    onChange={(e) => {
                      setDoctorForm((p) => ({ ...p, username: e.target.value }));
                      setDoctorFieldErrors((p) => ({ ...p, username: '' }));
                    }}
                    placeholder="dr_jones"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  {doctorFieldErrors.username && (
                    <p className="mt-1 text-xs text-rose-600">{doctorFieldErrors.username}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password *</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={doctorForm.password}
                      onChange={(e) => {
                        const nextPassword = e.target.value;
                        setDoctorForm((p) => ({ ...p, password: nextPassword }));
                        setDoctorFieldErrors((p) => ({
                          ...p,
                          password: '',
                          confirmPassword:
                            doctorForm.confirmPassword && doctorForm.confirmPassword !== nextPassword
                              ? 'Passwords do not match.'
                              : '',
                        }));
                      }}
                      placeholder="Min. 6 characters"
                      className={`w-full px-3 pr-10 py-2 rounded-xl border text-sm ${
                        doctorFieldErrors.password ? 'border-red-500' : 'border-slate-200'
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
                  {doctorFieldErrors.password && (
                    <p className="mt-1 text-xs text-rose-600">{doctorFieldErrors.password}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm Password *
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={doctorForm.confirmPassword}
                    onChange={(e) => {
                      const nextConfirm = e.target.value;
                      setDoctorForm((p) => ({ ...p, confirmPassword: nextConfirm }));
                      setDoctorFieldErrors((p) => ({
                        ...p,
                        confirmPassword:
                          nextConfirm && nextConfirm !== doctorForm.password
                            ? 'Passwords do not match.'
                            : '',
                      }));
                    }}
                    placeholder="Re-enter password"
                    className={`w-full px-3 pr-10 py-2 rounded-xl border text-sm ${
                      doctorFieldErrors.confirmPassword ? 'border-red-500' : 'border-slate-200'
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
                {doctorFieldErrors.confirmPassword && (
                  <p className="mt-1 text-xs text-rose-600">{doctorFieldErrors.confirmPassword}</p>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
            <input
              type="email"
              required
              value={doctorForm.email}
              onChange={(e) => {
                const nextEmail = e.target.value;
                setDoctorForm((p) => ({ ...p, email: nextEmail }));
                setDoctorFieldErrors((p) => ({
                  ...p,
                  email:
                    !editingDoctor && nextEmail.trim()
                      ? validateAddDoctorEmail(nextEmail)
                      : '',
                }));
              }}
              placeholder={editingDoctor ? 'doctor@hms.local' : 'name@gmail.com'}
              className={`w-full px-3 py-2 rounded-xl border text-sm ${
                doctorFieldErrors.email ? 'border-red-500' : 'border-slate-200'
              }`}
            />
            {doctorFieldErrors.email && (
              <p className="mt-1 text-xs text-rose-600">{doctorFieldErrors.email}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department *</label>
              <select
                required
                value={doctorForm.department_id}
                onChange={(e) => {
                  setDoctorForm((p) => ({ ...p, department_id: e.target.value }));
                  setDoctorFieldErrors((p) => ({ ...p, department_id: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">Select department...</option>
                {departments.map((d) => (
                  <option key={d.department_id} value={String(d.department_id)}>
                    {d.name}
                  </option>
                ))}
              </select>
              {doctorFieldErrors.department_id && (
                <p className="mt-1 text-xs text-rose-600">{doctorFieldErrors.department_id}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Consultation Fee (Rs.) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={doctorForm.consultation_fee}
                onChange={(e) => {
                  setDoctorForm((p) => ({ ...p, consultation_fee: e.target.value }));
                  setDoctorFieldErrors((p) => ({ ...p, consultation_fee: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {doctorFieldErrors.consultation_fee && (
                <p className="mt-1 text-xs text-rose-600">{doctorFieldErrors.consultation_fee}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Specialization *</label>
            <input
              type="text"
              required
              value={doctorForm.specialization}
              onChange={(e) => {
                setDoctorForm((p) => ({ ...p, specialization: e.target.value }));
                setDoctorFieldErrors((p) => ({ ...p, specialization: '' }));
              }}
              placeholder="e.g. Cardiologist"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {doctorFieldErrors.specialization && (
              <p className="mt-1 text-xs text-rose-600">{doctorFieldErrors.specialization}</p>
            )}
          </div>

          {editingDoctor && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Account Status
              </label>
              <select
                value={doctorForm.status}
                onChange={(e) => setDoctorForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setDoctorModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingDoctor}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
            >
              {savingDoctor ? 'Saving...' : 'Save Doctor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Department Modal */}
      <Modal
        isOpen={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        title="Add Hospital Department"
        maxWidth="max-w-md"
      >
        <form noValidate onSubmit={handleCreateDepartment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Department Name *
            </label>
            <input
              type="text"
              required
              value={deptForm.name}
              onChange={(e) => {
                setDeptForm((p) => ({ ...p, name: e.target.value }));
                setDeptFieldErrors((p) => ({ ...p, name: '' }));
              }}
              placeholder="e.g. Dermatology"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {deptFieldErrors.name && (
              <p className="mt-1 text-xs text-rose-600">{deptFieldErrors.name}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={deptForm.description}
              onChange={(e) => setDeptForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setDeptModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
            >
              Create Department
            </button>
          </div>
        </form>
      </Modal>

      <DoctorSchedule
        isOpen={Boolean(scheduleDoctor)}
        onClose={() => setScheduleDoctor(null)}
        doctor={scheduleDoctor}
        onSaved={fetchData}
      />
    </div>
  );
}
