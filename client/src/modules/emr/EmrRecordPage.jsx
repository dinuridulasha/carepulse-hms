import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  FileText,
  Paperclip,
  Pill,
  Plus,
  Trash2,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import { formatDoctorName } from '../../utils/formatters';
import { isRequired, validateFields } from '../../utils/validators';

const EMPTY_RX = {
  medicine_id: '',
  medicine_name: '',
  dosage: '1 tablet',
  frequency: 'Twice daily',
  duration: '5 days',
  quantity: 10,
};

function parsePrescriptions(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function EmrRecordPage() {
  const { user } = useAuth();
  const canCreate = [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE].includes(user?.role_name);

  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [appointments, setAppointments] = useState([]);

  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [records, setRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  const [form, setForm] = useState({
    doctor_id: user?.doctor_id ? String(user.doctor_id) : '',
    appointment_id: '',
    diagnosis: '',
    treatment_history: '',
  });
  const [prescriptions, setPrescriptions] = useState([]);
  const [attachmentFile, setAttachmentFile] = useState(null);
  const fileInputRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    Promise.allSettled([
      api.get('/patients'),
      api.get('/doctors'),
      api.get('/pharmacy/inventory'),
    ]).then(([patRes, docRes, medRes]) => {
      if (patRes.status === 'fulfilled') {
        const list = patRes.value.data.data || [];
        setPatients(list);
        if (list.length > 0) setSelectedPatientId(String(list[0].patient_id));
      }
      if (docRes.status === 'fulfilled') {
        const docList = docRes.value.data.data || [];
        setDoctors(docList);
        setForm((prev) => ({
          ...prev,
          doctor_id: prev.doctor_id || String(docList[0]?.doctor_id || ''),
        }));
      }
      if (medRes.status === 'fulfilled') {
        setMedicines(medRes.value.data.data || []);
      }
    });
  }, []);

  const fetchPatientEmr = useCallback(async () => {
    if (!selectedPatientId) return;
    setLoadingRecords(true);
    setError('');
    try {
      const [emrRes, apptRes] = await Promise.allSettled([
        api.get(`/emr/patient/${selectedPatientId}`),
        api.get('/appointments', { params: { patient_id: selectedPatientId } }),
      ]);
      if (emrRes.status === 'fulfilled') {
        setRecords(emrRes.value.data.data?.records || []);
      }
      if (apptRes.status === 'fulfilled' && apptRes.value) {
        setAppointments(apptRes.value.data.data || []);
      }
    } finally {
      setLoadingRecords(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    fetchPatientEmr();
  }, [fetchPatientEmr]);

  const addPrescriptionRow = () => {
    const firstMed = medicines[0];
    setPrescriptions((prev) => [
      ...prev,
      {
        ...EMPTY_RX,
        medicine_id: firstMed ? String(firstMed.medicine_id) : '',
        medicine_name: firstMed ? firstMed.name : '',
      },
    ]);
  };

  const updatePrescriptionRow = (index, field, value) => {
    setPrescriptions((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        if (field === 'medicine_id') {
          const med = medicines.find((m) => String(m.medicine_id) === String(value));
          return {
            ...item,
            medicine_id: value,
            medicine_name: med ? med.name : item.medicine_name,
          };
        }
        return { ...item, [field]: value };
      })
    );
  };

  const removePrescriptionRow = (index) => {
    setPrescriptions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleCreateRecord = async (e) => {
    e.preventDefault();
    if (saving) return;

    const invalidRx = prescriptions.some(
      (rx) => !rx.medicine_id || !Number.isInteger(Number(rx.quantity)) || Number(rx.quantity) < 1
    );
    const { errors, isValid } = validateFields({
      patient_id: isRequired(selectedPatientId, 'Please select a patient'),
      doctor_id: isRequired(form.doctor_id, 'Attending doctor is required'),
      diagnosis: isRequired(form.diagnosis, 'Diagnosis is required'),
      prescriptions: invalidRx ? 'All prescribed medicines must have a valid quantity (>= 1)' : '',
    });
    setFieldErrors(errors);
    if (!isValid) return;

    setSaving(true);
    setError('');
    setSuccessMsg('');

    try {
      // Create a single EMR record first, then attach any uploaded file to that record_id
      const emrRes = await api.post('/emr', {
        patient_id: Number(selectedPatientId),
        doctor_id: form.doctor_id ? Number(form.doctor_id) : undefined,
        appointment_id: form.appointment_id ? Number(form.appointment_id) : null,
        diagnosis: form.diagnosis.trim(),
        prescriptions_json: prescriptions,
        treatment_history: form.treatment_history || null,
        attachment_url: null,
      });

      const createdRecordId = emrRes.data?.data?.record_id;
      if (attachmentFile && createdRecordId) {
        const fd = new FormData();
        fd.append('document', attachmentFile);
        fd.append('record_id', String(createdRecordId));
        await api.post(`/patients/${selectedPatientId}/documents`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      setForm((prev) => ({
        ...prev,
        appointment_id: '',
        diagnosis: '',
        treatment_history: '',
      }));
      setPrescriptions([]);
      setAttachmentFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setSuccessMsg('Medical record saved to patient EMR.');
      fetchPatientEmr();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save medical record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: New EMR Entry Form */}
      <div className="xl:col-span-6 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-600" />
              <span>Clinical Consultation &amp; EMR Entry</span>
            </h2>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
              {successMsg}
            </div>
          )}

          <form noValidate onSubmit={handleCreateRecord} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Patient *</label>
                <select
                  required
                  value={selectedPatientId}
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setFieldErrors((p) => ({ ...p, patient_id: '' }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="">Select patient...</option>
                  {patients.map((p) => (
                    <option key={p.patient_id} value={p.patient_id}>
                      #{p.patient_id} — {p.full_name}
                    </option>
                  ))}
                </select>
                {fieldErrors.patient_id && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.patient_id}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Linked Appointment
                </label>
                <select
                  value={form.appointment_id}
                  onChange={(e) => setForm((p) => ({ ...p, appointment_id: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="">Walk-in / Unlinked</option>
                  {appointments.map((a) => (
                    <option key={a.appointment_id} value={a.appointment_id}>
                      #{a.appointment_id} · {String(a.appointment_date).slice(0, 10)} ({a.time_slot})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {canCreate && (
              <>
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
                    {doctors.map((d) => (
                      <option key={d.doctor_id} value={d.doctor_id}>
                        {formatDoctorName(d)} ({d.specialization})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.doctor_id && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.doctor_id}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Diagnosis *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={form.diagnosis}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, diagnosis: e.target.value }));
                      setFieldErrors((p) => ({ ...p, diagnosis: '' }));
                    }}
                    placeholder="Primary diagnosis and clinical observations..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  {fieldErrors.diagnosis && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.diagnosis}</p>
                  )}
                </div>

                {/* Dynamic Prescription Builder */}
                <div className="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Pill className="w-3.5 h-3.5 text-teal-600" />
                      Prescriptions (from Pharmacy Inventory)
                    </span>
                    <button
                      type="button"
                      onClick={addPrescriptionRow}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Medicine
                    </button>
                  </div>

                  {prescriptions.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No medicines added yet. Click &quot;Add Medicine&quot; to prescribe.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {prescriptions.map((rx, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200"
                        >
                          <select
                            value={rx.medicine_id}
                            onChange={(e) =>
                              updatePrescriptionRow(idx, 'medicine_id', e.target.value)
                            }
                            className="col-span-5 px-2 py-1.5 rounded-md border border-slate-200 text-xs bg-white"
                          >
                            {medicines.map((m) => (
                              <option key={m.medicine_id} value={m.medicine_id}>
                                {m.name} (Qty: {m.stock_quantity})
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={rx.dosage}
                            onChange={(e) => updatePrescriptionRow(idx, 'dosage', e.target.value)}
                            placeholder="Dosage"
                            className="col-span-2 px-2 py-1.5 rounded-md border border-slate-200 text-xs"
                          />
                          <input
                            type="text"
                            value={rx.frequency}
                            onChange={(e) =>
                              updatePrescriptionRow(idx, 'frequency', e.target.value)
                            }
                            placeholder="Freq"
                            className="col-span-3 px-2 py-1.5 rounded-md border border-slate-200 text-xs"
                          />
                          <input
                            type="number"
                            min="1"
                            value={rx.quantity}
                            onChange={(e) =>
                              updatePrescriptionRow(idx, 'quantity', Number(e.target.value))
                            }
                            className="col-span-1 px-1.5 py-1.5 rounded-md border border-slate-200 text-xs text-center"
                          />
                          <button
                            type="button"
                            onClick={() => removePrescriptionRow(idx)}
                            className="col-span-1 flex justify-center text-rose-500 hover:text-rose-700"
                            aria-label="Remove prescription item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {fieldErrors.prescriptions && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.prescriptions}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Treatment History &amp; Plan
                  </label>
                  <textarea
                    rows={3}
                    value={form.treatment_history}
                    onChange={(e) => setForm((p) => ({ ...p, treatment_history: e.target.value }))}
                    placeholder="Procedures performed, follow-up instructions, vitals..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                    Attach Medical Report (Optional)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.doc,.docx"
                    onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                    className="text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-sky-50 file:text-sky-700 file:font-medium"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold transition"
                >
                  {saving ? 'Saving EMR Record...' : 'Save Medical Record'}
                </button>
              </>
            )}
          </form>
        </div>
      </div>

      {/* Right: Patient EMR Timeline */}
      <div className="xl:col-span-6 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <h3 className="text-base font-semibold text-slate-900 mb-4">
            Patient EMR History ({records.length})
          </h3>

          {loadingRecords ? (
            <p className="text-sm text-slate-500 py-8 text-center">Loading medical records...</p>
          ) : records.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No medical records recorded for this patient yet.
            </p>
          ) : (
            <div className="space-y-4">
              {records.map((rec) => {
                const rxList = parsePrescriptions(rec.prescriptions_json);
                return (
                  <div
                    key={rec.record_id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{rec.diagnosis}</p>
                        <p className="text-xs text-teal-700">
                          {formatDoctorName(rec.doctor_name)} · {rec.department_name || rec.specialization}
                        </p>
                      </div>
                      <span className="text-xs text-slate-400">
                        {new Date(rec.created_at).toLocaleString()}
                      </span>
                    </div>

                    {rec.treatment_history && (
                      <p className="text-xs text-slate-700 whitespace-pre-line">
                        {rec.treatment_history}
                      </p>
                    )}

                    {rxList.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {rxList.map((rx, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-xs"
                          >
                            <Pill className="w-3 h-3" />
                            {rx.medicine_name || rx.name} — {rx.dosage}, {rx.frequency} (x
                            {rx.quantity})
                          </span>
                        ))}
                      </div>
                    )}

                    {rec.attachment_url && (
                      <a
                        href={resolveAssetUrl(rec.attachment_url)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:underline pt-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View Attached Report</span>
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
