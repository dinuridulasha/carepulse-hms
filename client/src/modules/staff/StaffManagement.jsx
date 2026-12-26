import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Edit2, Eye, EyeOff, Plus, Search, ShieldCheck, Trash2, User } from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency } from '../../utils/formatters';
import {
  isMinLength,
  isPositiveNumber,
  isRequired,
  isValidEmail,
  validateFields,
} from '../../utils/validators';
import AttendanceLeaves from './AttendanceLeaves';

const EMPTY_STAFF = {
  full_name: '',
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  role_id: '',
  department_id: '',
  designation: '',
  join_date: new Date().toISOString().slice(0, 10),
  basic_salary: '65000',
};

function validateStaffRegistrationEmail(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Email is required';
  if (/[A-Z]/.test(trimmed)) return 'Email must use lowercase letters only.';
  if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(trimmed)) {
    return 'Please enter a valid lowercase @gmail.com address (e.g., name@gmail.com).';
  }
  return '';
}

function StaffAvatar({ name, imageUrl }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const showImage = Boolean(imageUrl && !imgFailed);

  return (
    <div className="relative inline-flex shrink-0">
      <div className="w-9 h-9 relative overflow-hidden rounded-full bg-slate-100 text-slate-400 flex items-center justify-center ring-2 ring-white shadow-sm">
        <User className="w-4 h-4" />
        {showImage && (
          <img
            src={imageUrl}
            alt={name || 'Staff member'}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
      </div>
      <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 border-white flex items-center justify-center shadow-2xs bg-sky-600 text-white">
        <ShieldCheck className="w-2.5 h-2.5" />
      </span>
    </div>
  );
}

export default function StaffManagement() {
  const { user } = useAuth();
  const isAdmin = user?.role_name === ROLES.ADMIN;

  const [tab, setTab] = useState('directory');
  const [staff, setStaff] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [roles, setRoles] = useState([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [form, setForm] = useState(EMPTY_STAFF);
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profilePreviewUrl, setProfilePreviewUrl] = useState('');
  const objectUrlRef = useRef('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const clearPreviewObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
  };

  useEffect(() => {
    return () => clearPreviewObjectUrl();
  }, []);

  const fetchStaffData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [staffRes, deptRes, rolesRes] = await Promise.allSettled([
        api.get('/staff', {
          params: {
            search: search.trim() || undefined,
            department_id: deptFilter || undefined,
          },
        }),
        api.get('/doctors/departments'),
        isAdmin ? api.get('/staff/roles') : Promise.resolve(null),
      ]);

      if (staffRes.status === 'fulfilled') {
        setStaff(staffRes.value.data.data || []);
      } else {
        setError(staffRes.reason?.response?.data?.message || 'Failed to load staff.');
      }

      if (deptRes.status === 'fulfilled') {
        setDepartments(deptRes.value.data.data || []);
      }

      if (rolesRes.status === 'fulfilled' && rolesRes.value) {
        setRoles(rolesRes.value.data.data || []);
      }
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter, isAdmin]);

  useEffect(() => {
    const timer = setTimeout(fetchStaffData, 200);
    return () => clearTimeout(timer);
  }, [fetchStaffData]);

  const nonDoctorRoles = roles.filter(
    (r) => String(r.role_name || '').trim().toLowerCase() !== 'doctor'
  );

  const openAdd = () => {
    clearPreviewObjectUrl();
    setProfileImageFile(null);
    setProfilePreviewUrl('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setEditingStaff(null);
    setFieldErrors({});
    setForm({
      ...EMPTY_STAFF,
      role_id: String(nonDoctorRoles[0]?.role_id || ''),
      department_id: String(departments[0]?.department_id || ''),
    });
    setModalOpen(true);
  };

  const openEdit = (member) => {
    clearPreviewObjectUrl();
    setProfileImageFile(null);
    setProfilePreviewUrl(member.profile_image ? resolveAssetUrl(member.profile_image) : '');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setEditingStaff(member);
    setFieldErrors({});
    setForm({
      full_name: member.full_name || member.display_name || member.username || '',
      username: member.username || '',
      email: member.email || '',
      password: '',
      confirmPassword: '',
      role_id: String(member.role_id || ''),
      department_id: String(member.department_id || ''),
      designation: member.designation || '',
      join_date: member.join_date ? String(member.join_date).slice(0, 10) : '',
      basic_salary: String(member.basic_salary ?? 0),
    });
    setModalOpen(true);
  };

  const handleProfilePhotoChange = (e) => {
    const file = e.target.files?.[0] || null;
    clearPreviewObjectUrl();
    if (!file) {
      setProfileImageFile(null);
      setProfilePreviewUrl(
        editingStaff?.profile_image ? resolveAssetUrl(editingStaff.profile_image) : ''
      );
      setFieldErrors((p) => ({ ...p, profile_image: '' }));
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setProfileImageFile(null);
      setFieldErrors((p) => ({
        ...p,
        profile_image: 'Only JPG, PNG, or WEBP images are allowed',
      }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileImageFile(null);
      setFieldErrors((p) => ({
        ...p,
        profile_image: 'Profile photo must be 2 MB or smaller',
      }));
      return;
    }

    const preview = URL.createObjectURL(file);
    objectUrlRef.current = preview;
    setProfileImageFile(file);
    setProfilePreviewUrl(preview);
    setFieldErrors((p) => ({ ...p, profile_image: '' }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const rules = {
      full_name: isRequired(form.full_name, 'Full name is required'),
      email: editingStaff
        ? isValidEmail(form.email)
        : validateStaffRegistrationEmail(form.email),
      role_id: isRequired(form.role_id, 'System role is required'),
      department_id: isRequired(form.department_id, 'Department is required'),
      designation: isRequired(form.designation, 'Designation is required'),
      join_date: isRequired(form.join_date, 'Join date is required'),
      basic_salary: isPositiveNumber(form.basic_salary, 'Basic salary must be greater than 0'),
    };
    if (!editingStaff) {
      rules.username = isRequired(form.username, 'Employee username is required');
      rules.password = isMinLength(form.password, 6, 'Password must be at least 6 characters');
      rules.confirmPassword = !form.confirmPassword
        ? 'Please confirm your password'
        : form.confirmPassword !== form.password
        ? 'Passwords do not match.'
        : '';
    }
    const { errors, isValid } = validateFields(rules);
    setFieldErrors((prev) => ({ ...errors, profile_image: prev.profile_image || '' }));
    if (!isValid || fieldErrors.profile_image) return;

    setError('');
    try {
      const formData = new FormData();
      formData.append('full_name', form.full_name.trim());
      if (!editingStaff) {
        formData.append('username', form.username);
        formData.append('password', form.password);
      }
      formData.append('email', form.email);
      formData.append('role_id', String(Number(form.role_id)));
      formData.append('department_id', form.department_id ? String(Number(form.department_id)) : '');
      formData.append('designation', form.designation);
      formData.append('join_date', form.join_date);
      formData.append('basic_salary', String(Number(form.basic_salary)));
      if (profileImageFile) {
        formData.append('profile_image', profileImageFile);
      }

      if (editingStaff) {
        await api.put(`/staff/${editingStaff.employee_id}`, formData);
      } else {
        await api.post('/staff', formData);
      }
      clearPreviewObjectUrl();
      setProfileImageFile(null);
      setModalOpen(false);
      fetchStaffData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save staff member.');
    }
  };

  const openDeleteModal = (member) => {
    setDeleteError('');
    setDeleteTarget(member);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await api.delete(`/staff/${deleteTarget.employee_id}`);
      setDeleteTarget(null);
      fetchStaffData();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Unable to delete employee.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
        <button
          type="button"
          onClick={() => setTab('directory')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            tab === 'directory' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Staff Directory
        </button>
        <button
          type="button"
          onClick={() => setTab('attendance')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            tab === 'attendance' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Attendance &amp; Leaves
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {tab === 'attendance' ? (
        <AttendanceLeaves staffList={staff} />
      ) : (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-1 flex-col sm:flex-row gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search staff name, username, email, or designation..."
                  className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.department_id} value={d.department_id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>Register Employee</span>
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold tracking-wider uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Employee</th>
                    <th className="px-4 py-3.5">Role</th>
                    <th className="px-4 py-3.5">Department</th>
                    <th className="px-4 py-3.5">Designation</th>
                    <th className="px-4 py-3.5">Salary</th>
                    <th className="px-4 py-3.5">Status</th>
                    {isAdmin && <th className="px-4 py-3.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Loading staff directory...
                      </td>
                    </tr>
                  ) : staff.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No staff members found.
                      </td>
                    </tr>
                  ) : (
                    staff.map((m) => {
                      const displayName = m.full_name || m.display_name || m.username;
                      return (
                      <tr key={m.employee_id} className="hover:bg-sky-50/40 transition-colors">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <StaffAvatar
                              name={displayName}
                              imageUrl={m.profile_image ? resolveAssetUrl(m.profile_image) : ''}
                            />
                            <div>
                              <p className="font-semibold text-slate-900">{displayName}</p>
                              <p className="text-xs text-slate-500">@{m.username} · {m.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-teal-700 font-medium text-xs">{m.role_name}</td>
                        <td className="px-4 py-3 text-slate-700">{m.department_name || '—'}</td>
                        <td className="px-4 py-3 text-slate-700">{m.designation}</td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {formatCurrency(m.basic_salary)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={m.is_active ? 'Active' : 'Inactive'} />
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEdit(m)}
                                title="Edit employee"
                                className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openDeleteModal(m)}
                                title="Delete employee"
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => {
          clearPreviewObjectUrl();
          setModalOpen(false);
        }}
        title={editingStaff ? `Edit Employee — ${editingStaff.username}` : 'Register New Employee'}
      >
        <form noValidate onSubmit={handleSave} className="space-y-4">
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
              {fieldErrors.profile_image && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.profile_image}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => {
                setForm((p) => ({ ...p, full_name: e.target.value }));
                setFieldErrors((p) => ({ ...p, full_name: '' }));
              }}
              placeholder="e.g. Kasun Perera"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {fieldErrors.full_name && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.full_name}</p>
            )}
          </div>

          {!editingStaff && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
                  <input
                    type="text"
                    required
                    value={form.username}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, username: e.target.value }));
                      setFieldErrors((p) => ({ ...p, username: '' }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  {fieldErrors.username && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.username}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password *</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={form.password}
                      onChange={(e) => {
                        const nextPassword = e.target.value;
                        setForm((p) => ({ ...p, password: nextPassword }));
                        setFieldErrors((p) => ({
                          ...p,
                          password: '',
                          confirmPassword:
                            form.confirmPassword && form.confirmPassword !== nextPassword
                              ? 'Passwords do not match.'
                              : '',
                        }));
                      }}
                      placeholder="Min. 6 characters"
                      className={`w-full px-3 pr-10 py-2 rounded-xl border text-sm ${
                        fieldErrors.password ? 'border-red-500' : 'border-slate-200'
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
                  {fieldErrors.password && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>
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
                    value={form.confirmPassword}
                    onChange={(e) => {
                      const nextConfirm = e.target.value;
                      setForm((p) => ({ ...p, confirmPassword: nextConfirm }));
                      setFieldErrors((p) => ({
                        ...p,
                        confirmPassword:
                          nextConfirm && nextConfirm !== form.password
                            ? 'Passwords do not match.'
                            : '',
                      }));
                    }}
                    placeholder="Re-enter password"
                    className={`w-full px-3 pr-10 py-2 rounded-xl border text-sm ${
                      fieldErrors.confirmPassword ? 'border-red-500' : 'border-slate-200'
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
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => {
                  const nextEmail = e.target.value;
                  setForm((p) => ({ ...p, email: nextEmail }));
                  setFieldErrors((p) => ({
                    ...p,
                    email:
                      !editingStaff && nextEmail.trim()
                        ? validateStaffRegistrationEmail(nextEmail)
                        : '',
                  }));
                }}
                placeholder={editingStaff ? undefined : 'name@gmail.com'}
                className={`w-full px-3 py-2 rounded-xl border text-sm ${
                  fieldErrors.email ? 'border-red-500' : 'border-slate-200'
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">System Role *</label>
              <select
                required
                value={form.role_id}
                onChange={(e) => {
                  setForm((p) => ({ ...p, role_id: e.target.value }));
                  setFieldErrors((p) => ({ ...p, role_id: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">Select role...</option>
                {(editingStaff ? roles : nonDoctorRoles).map((r) => (
                  <option key={r.role_id} value={r.role_id}>
                    {r.role_name}
                  </option>
                ))}
              </select>
              {fieldErrors.role_id && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.role_id}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department *</label>
              <select
                value={form.department_id}
                onChange={(e) => {
                  setForm((p) => ({ ...p, department_id: e.target.value }));
                  setFieldErrors((p) => ({ ...p, department_id: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">Select department...</option>
                {departments.map((d) => (
                  <option key={d.department_id} value={d.department_id}>
                    {d.name}
                  </option>
                ))}
              </select>
              {fieldErrors.department_id && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.department_id}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Designation *</label>
              <input
                type="text"
                required
                value={form.designation}
                onChange={(e) => {
                  setForm((p) => ({ ...p, designation: e.target.value }));
                  setFieldErrors((p) => ({ ...p, designation: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.designation && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.designation}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Join Date *</label>
              <input
                type="date"
                required
                value={form.join_date}
                onChange={(e) => {
                  setForm((p) => ({ ...p, join_date: e.target.value }));
                  setFieldErrors((p) => ({ ...p, join_date: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.join_date && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.join_date}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Basic Salary (Rs.) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.basic_salary}
                onChange={(e) => {
                  setForm((p) => ({ ...p, basic_salary: e.target.value }));
                  setFieldErrors((p) => ({ ...p, basic_salary: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.basic_salary && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.basic_salary}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
            >
              {editingStaff ? 'Update Employee' : 'Register Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError('');
          }
        }}
        title="Confirm Employee Deletion"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          {deleteError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {deleteError}
            </div>
          )}

          <p className="text-sm text-slate-600 leading-relaxed">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-slate-900">
              &quot;{deleteTarget?.username}&quot;
            </span>
            ? This action cannot be undone.
          </p>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError('');
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={confirmDelete}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
