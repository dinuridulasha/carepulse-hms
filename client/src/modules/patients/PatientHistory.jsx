import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  FileText,
  FlaskConical,
  Pill,
  Upload,
} from 'lucide-react';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import api, { resolveAssetUrl } from '../../services/api';
import { formatDoctorName } from '../../utils/formatters';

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

export default function PatientHistory({ isOpen, onClose, patientId }) {
  const [history, setHistory] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Document upload state
  const [file, setFile] = useState(null);
  const [docDiagnosis, setDocDiagnosis] = useState('');
  const [docDoctorId, setDocDoctorId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState('');

  const loadHistory = useCallback(async () => {
    if (!patientId) return;
    setLoading(true);
    setError('');
    try {
      const [histRes, docsRes] = await Promise.allSettled([
        api.get(`/patients/${patientId}/history`),
        api.get('/doctors'),
      ]);
      if (histRes.status === 'fulfilled') {
        setHistory(histRes.value.data.data);
      } else {
        setError(histRes.reason?.response?.data?.message || 'Failed to load patient history.');
      }
      if (docsRes.status === 'fulfilled') {
        setDoctors(docsRes.value.data.data || []);
      }
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    if (isOpen && patientId) {
      setUploadSuccess('');
      loadHistory();
    }
  }, [isOpen, patientId, loadHistory]);

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError('');
    setUploadSuccess('');

    try {
      const formData = new FormData();
      formData.append('document', file);
      if (docDiagnosis.trim()) formData.append('diagnosis', docDiagnosis.trim());
      if (docDoctorId) formData.append('doctor_id', docDoctorId);

      await api.post(`/patients/${patientId}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setFile(null);
      setDocDiagnosis('');
      setUploadSuccess('Document uploaded successfully.');
      await loadHistory();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload document.');
    } finally {
      setUploading(false);
    }
  };

  const patient = history?.patient;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={patient ? `Medical History — ${patient.full_name} (#${patient.patient_id})` : 'Patient Medical History'}
      maxWidth="max-w-4xl"
    >
      {loading && <p className="text-sm text-slate-500 py-8 text-center">Loading medical history...</p>}

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && patient && (
        <div className="space-y-6">
          {/* Patient Demographics Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-sky-50/70 border border-sky-100 text-xs">
            <div>
              <p className="text-slate-500">Type</p>
              <div className="mt-1">
                <StatusBadge status={patient.patient_type} />
              </div>
            </div>
            <div>
              <p className="text-slate-500">Gender / Blood Group</p>
              <p className="mt-1 font-semibold text-slate-900">
                {patient.gender} · {patient.blood_group || 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Phone</p>
              <p className="mt-1 font-semibold text-slate-900">{patient.phone}</p>
            </div>
            <div>
              <p className="text-slate-500">Emergency Contact</p>
              <p className="mt-1 font-semibold text-slate-900 truncate">
                {patient.emergency_contact || 'Not set'}
              </p>
            </div>
          </div>

          {/* Upload Medical Document */}
          <form
            onSubmit={handleUploadDocument}
            className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Upload className="w-4 h-4 text-sky-600" />
              <span>Upload Medical Document / External Report</span>
            </div>

            {uploadSuccess && (
              <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                {uploadSuccess}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="file"
                required
                accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.doc,.docx"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-sky-100 file:text-sky-700 file:font-medium"
              />
              <input
                type="text"
                value={docDiagnosis}
                onChange={(e) => setDocDiagnosis(e.target.value)}
                placeholder="Document title / diagnosis note"
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
              />
              <select
                value={docDoctorId}
                onChange={(e) => setDocDoctorId(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
              >
                <option value="">Attending doctor (optional)</option>
                {doctors.map((d) => (
                  <option key={d.doctor_id} value={d.doctor_id}>
                    {formatDoctorName(d)} ({d.specialization})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={uploading || !file}
                className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold transition"
              >
                {uploading ? 'Uploading...' : 'Upload Document'}
              </button>
            </div>
          </form>

          {/* Past Diagnoses & Prescriptions (EMR) */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-600" />
              <span>Diagnoses, Prescriptions &amp; Attachments ({history.medical_records?.length || 0})</span>
            </h3>
            {history.medical_records?.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No EMR records found.</p>
            ) : (
              <div className="space-y-3">
                {history.medical_records.map((rec) => {
                  const rxList = parsePrescriptions(rec.prescriptions_json);
                  return (
                    <div key={rec.record_id} className="p-4 rounded-xl border border-slate-200 bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{rec.diagnosis}</p>
                        <span className="text-xs text-slate-500">
                          {formatDoctorName(rec.doctor_name)} · {new Date(rec.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {rec.treatment_history && (
                        <p className="mt-1.5 text-xs text-slate-600">{rec.treatment_history}</p>
                      )}
                      {rxList.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {rxList.map((rx, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-xs"
                            >
                              <Pill className="w-3 h-3" />
                              {rx.medicine_name || rx.name} — {rx.dosage} ({rx.frequency})
                            </span>
                          ))}
                        </div>
                      )}
                      {rec.attachment_url && (
                        <a
                          href={resolveAssetUrl(rec.attachment_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>View Attached Medical Document</span>
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Lab Reports */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-amber-600" />
              <span>Laboratory Reports ({history.lab_tests?.length || 0})</span>
            </h3>
            {history.lab_tests?.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No laboratory tests recorded.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">Test</th>
                      <th className="px-3 py-2">Ordered By</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {history.lab_tests.map((test) => (
                      <tr key={test.test_id}>
                        <td className="px-3 py-2 font-medium text-slate-900">{test.test_name}</td>
                        <td className="px-3 py-2 text-slate-600">
                          {formatDoctorName(test.doctor_name)}
                        </td>
                        <td className="px-3 py-2">
                          <StatusBadge status={test.status} />
                        </td>
                        <td className="px-3 py-2 text-slate-700">{test.result_data || 'Pending'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
