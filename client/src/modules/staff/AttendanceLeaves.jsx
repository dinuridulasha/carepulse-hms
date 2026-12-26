import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck2, CheckCircle2, ChevronDown } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import StatusBadge from '../../components/StatusBadge';
import { isRequired, validateFields } from '../../utils/validators';

function getEmployeePrimaryName(emp) {
  return emp.full_name || emp.display_name || emp.username || '';
}

function getEmployeeOptionLabel(emp) {
  const primary = getEmployeePrimaryName(emp);
  return emp.designation ? `${primary} — ${emp.designation}` : primary;
}

export default function AttendanceLeaves({ staffList = [] }) {
  const { user } = useAuth();
  const canMark = [ROLES.ADMIN, ROLES.NURSE].includes(user?.role_name);

  const [records, setRecords] = useState([]);
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const [form, setForm] = useState({
    employee_id: '',
    date: new Date().toISOString().split('T')[0],
    status: 'Present',
    leave_reason: '',
  });
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const comboboxRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (comboboxRef.current && !comboboxRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    if (!q) return staffList;
    return staffList.filter((s) =>
      [s.full_name, s.display_name, s.username, s.designation]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [staffList, employeeSearch]);

  const fetchAttendance = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/staff/attendance', {
        params: {
          date: filterDate || undefined,
          status: filterStatus || undefined,
        },
      });
      setRecords(data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load attendance records.');
    } finally {
      setLoading(false);
    }
  }, [filterDate, filterStatus]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  const handleMarkAttendance = async (e) => {
    e.preventDefault();
    const rules = {
      employee_id: isRequired(form.employee_id, 'Please select an employee from the list'),
      date: isRequired(form.date, 'Date is required'),
      status: isRequired(form.status, 'Status is required'),
    };
    if (form.status === 'Leave') {
      rules.leave_reason = isRequired(form.leave_reason, 'Leave reason is required when on Leave');
    }
    const { errors, isValid } = validateFields(rules);
    setFieldErrors(errors);
    if (!isValid) return;

    setError('');
    setSuccess('');
    try {
      await api.post('/staff/attendance', {
        employee_id: Number(form.employee_id),
        date: form.date,
        status: form.status,
        leave_reason: form.status === 'Leave' ? form.leave_reason || null : null,
      });
      setSuccess('Attendance record saved.');
      setForm({
        employee_id: '',
        date: new Date().toISOString().split('T')[0],
        status: 'Present',
        leave_reason: '',
      });
      setEmployeeSearch('');
      setDropdownOpen(false);
      setFieldErrors({});
      fetchAttendance();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record attendance.');
    }
  };

  return (
    <div className="space-y-5">
      {canMark && (
        <form
          noValidate
          onSubmit={handleMarkAttendance}
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <CalendarCheck2 className="w-4 h-4 text-teal-600" />
            <span>Mark Daily Attendance &amp; Leave</span>
          </h3>

          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          {success && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {success}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div ref={comboboxRef} className="relative">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Employee *</label>
              <div className="relative">
                <input
                  type="text"
                  value={employeeSearch}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    const nextText = e.target.value;
                    setEmployeeSearch(nextText);
                    setDropdownOpen(true);
                    setForm((p) => (p.employee_id ? { ...p, employee_id: '' } : p));
                    setFieldErrors((p) => ({ ...p, employee_id: '' }));
                  }}
                  placeholder="Search or select employee..."
                  aria-expanded={dropdownOpen}
                  aria-autocomplete="list"
                  className={`w-full pl-3 pr-8 py-2 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/25 ${
                    fieldErrors.employee_id ? 'border-red-500' : 'border-slate-200'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  tabIndex={-1}
                  aria-label="Toggle employee list"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              {dropdownOpen && (
                <div className="absolute z-20 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg py-1">
                  {filteredEmployees.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-slate-400">
                      No matching employees found.
                    </div>
                  ) : (
                    filteredEmployees.map((s) => {
                      const isSelected = String(s.employee_id) === String(form.employee_id);
                      const primaryName = getEmployeePrimaryName(s);
                      return (
                        <button
                          key={s.employee_id}
                          type="button"
                          onClick={() => {
                            setForm((p) => ({ ...p, employee_id: String(s.employee_id) }));
                            setEmployeeSearch(getEmployeeOptionLabel(s));
                            setFieldErrors((p) => ({ ...p, employee_id: '' }));
                            setDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs transition flex flex-col ${
                            isSelected
                              ? 'bg-teal-50 text-teal-800 font-semibold'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="font-medium text-slate-900">{primaryName}</span>
                          <span className="text-[11px] text-slate-500">
                            @{s.username} · {s.designation}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {fieldErrors.employee_id && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.employee_id}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => {
                  setForm((p) => ({ ...p, date: e.target.value }));
                  setFieldErrors((p) => ({ ...p, date: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.date && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.date}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status *</label>
              <select
                value={form.status}
                onChange={(e) => {
                  setForm((p) => ({ ...p, status: e.target.value }));
                  setFieldErrors((p) => ({ ...p, status: '', leave_reason: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Leave">Leave</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Leave Reason {form.status === 'Leave' ? '*' : ''}
              </label>
              <input
                type="text"
                disabled={form.status !== 'Leave'}
                value={form.leave_reason}
                onChange={(e) => {
                  setForm((p) => ({ ...p, leave_reason: e.target.value }));
                  setFieldErrors((p) => ({ ...p, leave_reason: '' }));
                }}
                placeholder={form.status === 'Leave' ? 'Reason for leave' : 'N/A'}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50"
              />
              {fieldErrors.leave_reason && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.leave_reason}</p>
              )}
            </div>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
            >
              Save Attendance
            </button>
          </div>
        </form>
      )}

      {/* Attendance Log */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">Attendance &amp; Leaves Log</h3>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
            />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="">All Statuses</option>
              <option value="Present">Present</option>
              <option value="Absent">Absent</option>
              <option value="Leave">Leave</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Leave Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading attendance log...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No attendance records found.
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={rec.record_id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {String(rec.date).slice(0, 10)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{rec.username}</p>
                      <p className="text-xs text-slate-500">{rec.designation}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{rec.department_name || '—'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{rec.leave_reason || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
