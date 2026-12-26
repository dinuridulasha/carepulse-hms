import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ClipboardCheck,
  FlaskConical,
  Plus,
  Printer,
  Search,
  TestTube2,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import { formatCurrency, formatDoctorName } from '../../utils/formatters';
import { isPositiveNumber, isRequired, validateFields } from '../../utils/validators';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import LabReportPrint from './LabReportPrint';

export default function LabTestList() {
  const { user } = useAuth();
  const canRequest = [ROLES.ADMIN, ROLES.DOCTOR, ROLES.LAB].includes(user?.role_name);
  const canCollect = [ROLES.ADMIN, ROLES.LAB, ROLES.NURSE].includes(user?.role_name);
  const canEnterResult = [ROLES.ADMIN, ROLES.LAB].includes(user?.role_name);

  const [tests, setTests] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [requestOpen, setRequestOpen] = useState(false);
  const [requestForm, setRequestForm] = useState({
    patient_id: '',
    doctor_id: user?.doctor_id ? String(user.doctor_id) : '',
    test_name: '',
    test_charge: '1500',
  });

  const [resultTarget, setResultTarget] = useState(null);
  const [resultForm, setResultForm] = useState({ result_data: '', test_charge: '' });
  const [requestFieldErrors, setRequestFieldErrors] = useState({});
  const [resultFieldErrors, setResultFieldErrors] = useState({});
  const [printTest, setPrintTest] = useState(null);

  const fetchLabTests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/lab', {
        params: {
          status: statusFilter || undefined,
          search: search.trim() || undefined,
        },
      });
      setTests(data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load laboratory tests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(fetchLabTests, 200);
    return () => clearTimeout(timer);
  }, [fetchLabTests]);

  useEffect(() => {
    if (!canRequest) return;
    Promise.allSettled([api.get('/patients'), api.get('/doctors')]).then(([patRes, docRes]) => {
      if (patRes.status === 'fulfilled') {
        const list = patRes.value.data.data || [];
        setPatients(list);
        setRequestForm((p) => ({ ...p, patient_id: p.patient_id || String(list[0]?.patient_id || '') }));
      }
      if (docRes.status === 'fulfilled') {
        const docList = docRes.value.data.data || [];
        setDoctors(docList);
        setRequestForm((p) => ({ ...p, doctor_id: p.doctor_id || String(docList[0]?.doctor_id || '') }));
      }
    });
  }, [canRequest]);

  const handleRequestTest = async (e) => {
    e.preventDefault();
    const { errors, isValid } = validateFields({
      patient_id: isRequired(requestForm.patient_id, 'Patient is required'),
      doctor_id: isRequired(requestForm.doctor_id, 'Requesting doctor is required'),
      test_name: isRequired(requestForm.test_name, 'Test name is required'),
      test_charge: isPositiveNumber(
        requestForm.test_charge,
        'Test charge must be greater than 0'
      ),
    });
    setRequestFieldErrors(errors);
    if (!isValid) return;

    setError('');
    try {
      await api.post('/lab', {
        patient_id: Number(requestForm.patient_id),
        doctor_id: requestForm.doctor_id ? Number(requestForm.doctor_id) : undefined,
        test_name: requestForm.test_name,
        test_charge: Number(requestForm.test_charge || 0),
      });
      setRequestOpen(false);
      setRequestForm((p) => ({ ...p, test_name: '', test_charge: '1500' }));
      fetchLabTests();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to request lab test.');
    }
  };

  const handleCollectSample = async (id) => {
    try {
      await api.patch(`/lab/${id}/sample`, {});
      fetchLabTests();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark sample collected.');
    }
  };

  const openResultModal = (test) => {
    setResultTarget(test);
    setResultFieldErrors({});
    setResultForm({
      result_data: test.result_data || '',
      test_charge: String(test.test_charge ?? 0),
    });
  };

  const handleSubmitResult = async (e) => {
    e.preventDefault();
    if (!resultTarget) return;
    const { errors, isValid } = validateFields({
      result_data: isRequired(resultForm.result_data, 'Test results cannot be empty'),
      test_charge: isPositiveNumber(
        resultForm.test_charge,
        'Final test charge must be greater than 0'
      ),
    });
    setResultFieldErrors(errors);
    if (!isValid) return;
    try {
      await api.patch(`/lab/${resultTarget.test_id}/result`, {
        result_data: resultForm.result_data,
        test_charge: Number(resultForm.test_charge || 0),
      });
      setResultTarget(null);
      fetchLabTests();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit lab result.');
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
              placeholder="Search patient name or test..."
              className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="Requested">Requested</option>
            <option value="Sample Collected">Sample Collected</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        {canRequest && (
          <button
            type="button"
            onClick={() => setRequestOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Request Lab Test</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Lab Tests Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold tracking-wider uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Test</th>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Ordered By</th>
                <th className="px-4 py-3.5">Charge</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading laboratory requests...
                  </td>
                </tr>
              ) : tests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No laboratory tests found.
                  </td>
                </tr>
              ) : (
                tests.map((test) => (
                  <tr key={test.test_id} className="hover:bg-sky-50/40 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 flex items-center gap-1.5">
                        <FlaskConical className="w-3.5 h-3.5 text-sky-600" />
                        {test.test_name}
                      </p>
                      {test.result_data && (
                        <p className="text-xs text-slate-500 mt-0.5 max-w-xs truncate">
                          Result: {test.result_data}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{test.patient_name}</p>
                      <p className="text-xs text-slate-500">{test.patient_phone}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatDoctorName(test.doctor_name)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {formatCurrency(test.test_charge)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={test.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {canCollect && test.status === 'Requested' && (
                          <button
                            type="button"
                            onClick={() => handleCollectSample(test.test_id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold"
                          >
                            <TestTube2 className="w-3.5 h-3.5" />
                            <span>Collect Sample</span>
                          </button>
                        )}
                        {canEnterResult && test.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => openResultModal(test)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>Enter Result</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPrintTest(test)}
                          title="Print Lab Report"
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Request Lab Test Modal */}
      <Modal
        isOpen={requestOpen}
        onClose={() => {
          setRequestOpen(false);
          setRequestFieldErrors({});
        }}
        title="Request Lab Test"
      >
        <form noValidate onSubmit={handleRequestTest} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Patient *</label>
            <select
              required
              value={requestForm.patient_id}
              onChange={(e) => {
                setRequestForm((p) => ({ ...p, patient_id: e.target.value }));
                setRequestFieldErrors((p) => ({ ...p, patient_id: '' }));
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
            {requestFieldErrors.patient_id && (
              <p className="mt-1 text-xs text-rose-600">{requestFieldErrors.patient_id}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Requesting Doctor *
            </label>
            <select
              required
              value={requestForm.doctor_id}
              onChange={(e) => {
                setRequestForm((p) => ({ ...p, doctor_id: e.target.value }));
                setRequestFieldErrors((p) => ({ ...p, doctor_id: '' }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {doctors.map((d) => (
                <option key={d.doctor_id} value={d.doctor_id}>
                  {formatDoctorName(d)} ({d.specialization})
                </option>
              ))}
            </select>
            {requestFieldErrors.doctor_id && (
              <p className="mt-1 text-xs text-rose-600">{requestFieldErrors.doctor_id}</p>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Test Name *</label>
              <input
                type="text"
                required
                value={requestForm.test_name}
                onChange={(e) => {
                  setRequestForm((p) => ({ ...p, test_name: e.target.value }));
                  setRequestFieldErrors((p) => ({ ...p, test_name: '' }));
                }}
                placeholder="e.g. Complete Blood Count (CBC)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {requestFieldErrors.test_name && (
                <p className="mt-1 text-xs text-rose-600">{requestFieldErrors.test_name}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Test Charge (Rs.) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={requestForm.test_charge}
                onChange={(e) => {
                  setRequestForm((p) => ({ ...p, test_charge: e.target.value }));
                  setRequestFieldErrors((p) => ({ ...p, test_charge: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {requestFieldErrors.test_charge && (
                <p className="mt-1 text-xs text-rose-600">{requestFieldErrors.test_charge}</p>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setRequestOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
            >
              Submit Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Enter Lab Result Modal */}
      <Modal
        isOpen={Boolean(resultTarget)}
        onClose={() => setResultTarget(null)}
        title={`Enter Lab Result — ${resultTarget?.test_name || ''}`}
      >
        <form noValidate onSubmit={handleSubmitResult} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Test Result Findings *
            </label>
            <textarea
              required
              rows={4}
              value={resultForm.result_data}
              onChange={(e) => {
                setResultForm((p) => ({ ...p, result_data: e.target.value }));
                setResultFieldErrors((p) => ({ ...p, result_data: '' }));
              }}
              placeholder="Enter diagnostic values, reference ranges, and remarks..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {resultFieldErrors.result_data && (
              <p className="mt-1 text-xs text-rose-600">{resultFieldErrors.result_data}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Final Test Charge (Rs.) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={resultForm.test_charge}
              onChange={(e) => {
                setResultForm((p) => ({ ...p, test_charge: e.target.value }));
                setResultFieldErrors((p) => ({ ...p, test_charge: '' }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {resultFieldErrors.test_charge && (
              <p className="mt-1 text-xs text-rose-600">{resultFieldErrors.test_charge}</p>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setResultTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
            >
              Mark Completed &amp; Save
            </button>
          </div>
        </form>
      </Modal>

      <LabReportPrint isOpen={Boolean(printTest)} onClose={() => setPrintTest(null)} test={printTest} />
    </div>
  );
}
