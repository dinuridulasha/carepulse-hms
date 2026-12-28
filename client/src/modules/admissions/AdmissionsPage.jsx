import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, BedDouble, LogOut, Plus, Search } from 'lucide-react';
import api from '../../services/api';
import { formatCurrency, formatDoctorName } from '../../utils/formatters';
import {
  isNonNegativeNumber,
  isRequired,
  validateFields,
} from '../../utils/validators';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';

function getLocalTodayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function AdmissionsPage() {
  const [admissions, setAdmissions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Admit Patient Modal state
  const [admitOpen, setAdmitOpen] = useState(false);
  const [form, setForm] = useState({
    patient_id: '',
    doctor_id: '',
    ward_bed_no: '',
    admit_date: getLocalTodayIso(),
    daily_charge: '5000.00',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [dischargingId, setDischargingId] = useState(null);

  const fetchAdmissions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admissions', {
        params: {
          status: statusFilter || undefined,
          search: search.trim() || undefined,
        },
      });
      setAdmissions(data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admissions.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(fetchAdmissions, 200);
    return () => clearTimeout(timer);
  }, [fetchAdmissions]);

  useEffect(() => {
    Promise.all([api.get('/patients'), api.get('/doctors')])
      .then(([patRes, docRes]) => {
        const patList = patRes.data.data || [];
        const docList = docRes.data.data || [];
        setPatients(patList);
        setDoctors(docList);
        setForm((prev) => ({
          ...prev,
          patient_id: prev.patient_id || String(patList[0]?.patient_id || ''),
          doctor_id: prev.doctor_id || String(docList[0]?.doctor_id || ''),
        }));
      })
      .catch(() => {});
  }, []);

  const openAdmitModal = () => {
    setFieldErrors({});
    setError('');
    setForm({
      patient_id: String(patients[0]?.patient_id || ''),
      doctor_id: String(doctors[0]?.doctor_id || ''),
      ward_bed_no: '',
      admit_date: getLocalTodayIso(),
      daily_charge: '5000.00',
    });
    setAdmitOpen(true);
  };

  const handleAdmitSubmit = async (e) => {
    e.preventDefault();
    const { errors, isValid } = validateFields({
      patient_id: isRequired(form.patient_id, 'Patient is required'),
      doctor_id: isRequired(form.doctor_id, 'Attending doctor is required'),
      ward_bed_no: isRequired(form.ward_bed_no, 'Ward / Bed number is required'),
      admit_date: isRequired(form.admit_date, 'Admit date is required'),
      daily_charge: isNonNegativeNumber(form.daily_charge, 'Daily charge must be 0 or greater'),
    });
    setFieldErrors(errors);
    if (!isValid) return;

    setSubmitting(true);
    setError('');
    try {
      await api.post('/admissions', {
        patient_id: Number(form.patient_id),
        doctor_id: Number(form.doctor_id),
        ward_bed_no: form.ward_bed_no.trim(),
        admit_date: form.admit_date,
        daily_charge: Number(form.daily_charge),
      });
      setAdmitOpen(false);
      fetchAdmissions();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to admit patient.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDischarge = async (admissionId) => {
    if (dischargingId) return;
    setDischargingId(admissionId);
    setError('');
    try {
      await api.patch(`/admissions/${admissionId}/discharge`);
      fetchAdmissions();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to discharge patient.');
    } finally {
      setDischargingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by admission ID, patient, doctor, or ward/bed..."
              className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="">All Statuses</option>
            <option value="Admitted">Admitted</option>
            <option value="Discharged">Discharged</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openAdmitModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Admit Patient</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Admissions Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold tracking-wider uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Admission ID</th>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Doctor</th>
                <th className="px-4 py-3.5">Ward / Bed</th>
                <th className="px-4 py-3.5">Admit Date</th>
                <th className="px-4 py-3.5">Discharge Date</th>
                <th className="px-4 py-3.5">Daily Charge</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Loading admissions...
                  </td>
                </tr>
              ) : admissions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    No admission records found.
                  </td>
                </tr>
              ) : (
                admissions.map((adm) => (
                  <tr key={adm.admission_id} className="hover:bg-sky-50/40 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      #{adm.admission_id}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{adm.patient_name}</p>
                      <p className="text-xs text-slate-500">{adm.patient_phone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {formatDoctorName(adm.doctor_name)}
                      </p>
                      <p className="text-xs text-teal-700">{adm.department_name}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                        <BedDouble className="w-3.5 h-3.5 text-teal-600" />
                        {adm.ward_bed_no}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {adm.admit_date ? String(adm.admit_date).slice(0, 10) : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {adm.discharge_date ? String(adm.discharge_date).slice(0, 10) : '—'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {formatCurrency(adm.daily_charge)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={adm.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {adm.status === 'Admitted' ? (
                        <button
                          type="button"
                          disabled={dischargingId === adm.admission_id}
                          onClick={() => handleDischarge(adm.admission_id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition disabled:opacity-60 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>
                            {dischargingId === adm.admission_id ? 'Discharging...' : 'Discharge'}
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admit Patient Modal */}
      <Modal
        isOpen={admitOpen}
        onClose={() => setAdmitOpen(false)}
        title="Admit Patient to Ward"
        maxWidth="max-w-lg"
      >
        <form noValidate onSubmit={handleAdmitSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Patient *</label>
            <select
              required
              value={form.patient_id}
              onChange={(e) => {
                setForm((p) => ({ ...p, patient_id: e.target.value }));
                setFieldErrors((p) => ({ ...p, patient_id: '' }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">Select patient...</option>
              {patients.map((p) => (
                <option key={p.patient_id} value={p.patient_id}>
                  #{p.patient_id} — {p.full_name} ({p.phone}){p.patient_type ? ` [${p.patient_type}]` : ''}
                </option>
              ))}
            </select>
            {fieldErrors.patient_id && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.patient_id}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Attending Doctor *
            </label>
            <select
              required
              value={form.doctor_id}
              onChange={(e) => {
                setForm((p) => ({ ...p, doctor_id: e.target.value }));
                setFieldErrors((p) => ({ ...p, doctor_id: '' }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">Select doctor...</option>
              {doctors.map((d) => (
                <option key={d.doctor_id} value={d.doctor_id}>
                  {formatDoctorName(d)} — {d.department_name}
                </option>
              ))}
            </select>
            {fieldErrors.doctor_id && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.doctor_id}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ward / Bed No *
            </label>
            <input
              type="text"
              required
              value={form.ward_bed_no}
              onChange={(e) => {
                setForm((p) => ({ ...p, ward_bed_no: e.target.value }));
                setFieldErrors((p) => ({ ...p, ward_bed_no: '' }));
              }}
              placeholder="e.g. Ward A - Bed 04"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {fieldErrors.ward_bed_no && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.ward_bed_no}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admit Date *
              </label>
              <input
                type="date"
                required
                value={form.admit_date}
                onChange={(e) => {
                  setForm((p) => ({ ...p, admit_date: e.target.value }));
                  setFieldErrors((p) => ({ ...p, admit_date: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.admit_date && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.admit_date}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Daily Charge (Rs.) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.daily_charge}
                onChange={(e) => {
                  setForm((p) => ({ ...p, daily_charge: e.target.value }));
                  setFieldErrors((p) => ({ ...p, daily_charge: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.daily_charge && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.daily_charge}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setAdmitOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? 'Admitting...' : 'Admit Patient'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
