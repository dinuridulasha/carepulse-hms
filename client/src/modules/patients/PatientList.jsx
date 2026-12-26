import { useCallback, useEffect, useState } from 'react';
import { Edit2, Eye, Plus, Search, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import StatusBadge from '../../components/StatusBadge';
import AddPatientModal from './AddPatientModal';
import PatientHistory from './PatientHistory';

export default function PatientList() {
  const { user } = useAuth();
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [patientType, setPatientType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [historyPatientId, setHistoryPatientId] = useState(null);

  const canCreate = [ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.NURSE].includes(user?.role_name);
  const canEdit = [ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.NURSE, ROLES.DOCTOR].includes(
    user?.role_name
  );
  const isAdmin = user?.role_name === ROLES.ADMIN;

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/patients', {
        params: {
          search: search.trim() || undefined,
          patient_type: patientType || undefined,
        },
      });
      setPatients(data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load patients.');
    } finally {
      setLoading(false);
    }
  }, [search, patientType]);

  useEffect(() => {
    const timer = setTimeout(fetchPatients, 200);
    return () => clearTimeout(timer);
  }, [fetchPatients]);

  const handleDelete = async (id) => {
    if (!window.confirm(`Delete patient #${id}? This cannot be undone.`)) return;
    try {
      await api.delete(`/patients/${id}`);
      fetchPatients();
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to delete patient.');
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
              placeholder="Search by ID, patient name, or phone..."
              className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <select
            value={patientType}
            onChange={(e) => setPatientType(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="">All Patient Types</option>
            <option value="Outpatient">Outpatient</option>
            <option value="Inpatient">Inpatient</option>
          </select>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setEditingPatient(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition"
          >
            <Plus className="w-4 h-4" />
            <span>Register Patient</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold tracking-wider uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3.5">ID</th>
                <th className="px-4 py-3.5">Patient Name</th>
                <th className="px-4 py-3.5">Gender / DOB</th>
                <th className="px-4 py-3.5">Phone</th>
                <th className="px-4 py-3.5">Blood</th>
                <th className="px-4 py-3.5">Type</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading patients...
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No matching patients found.
                  </td>
                </tr>
              ) : (
                patients.map((p) => (
                  <tr key={p.patient_id} className="hover:bg-sky-50/40 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">#{p.patient_id}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{p.full_name}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {p.gender} · {p.dob ? String(p.dob).slice(0, 10) : '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.phone}</td>
                    <td className="px-4 py-3 text-slate-700">{p.blood_group || '—'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.patient_type} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setHistoryPatientId(p.patient_id)}
                          title="View medical history & documents"
                          className="p-1.5 rounded-lg text-teal-600 hover:bg-teal-50 transition"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPatient(p);
                              setModalOpen(true);
                            }}
                            title="Edit patient"
                            className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 transition"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(p.patient_id)}
                            title="Delete patient"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddPatientModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        patient={editingPatient}
        onSaved={fetchPatients}
      />

      <PatientHistory
        isOpen={Boolean(historyPatientId)}
        onClose={() => setHistoryPatientId(null)}
        patientId={historyPatientId}
      />
    </div>
  );
}
