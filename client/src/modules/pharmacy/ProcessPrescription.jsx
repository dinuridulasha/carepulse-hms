import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Pill, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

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

export default function ProcessPrescription({ medicines = [], onDispensed }) {
  const [patients, setPatients] = useState([]);
  const [sales, setSales] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [emrPrescriptions, setEmrPrescriptions] = useState([]);
  const [items, setItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const availableMedicines = medicines.filter((m) => m.stock_quantity > 0 && !m.is_expired);

  const loadPatientsAndSales = useCallback(async () => {
    const [patRes, salesRes] = await Promise.allSettled([
      api.get('/patients'),
      api.get('/pharmacy/sales'),
    ]);
    if (patRes.status === 'fulfilled') {
      const list = patRes.value.data.data || [];
      setPatients(list);
      setPatientId((prev) => prev || String(list[0]?.patient_id || ''));
    }
    if (salesRes.status === 'fulfilled') {
      setSales(salesRes.value.data.data || []);
    }
  }, []);

  useEffect(() => {
    loadPatientsAndSales();
  }, [loadPatientsAndSales]);

  useEffect(() => {
    if (!patientId) return;
    api
      .get(`/emr/patient/${patientId}`)
      .then(({ data }) => {
        const records = data.data?.records || [];
        const latestWithRx = records.find((r) => parsePrescriptions(r.prescriptions_json).length > 0);
        setEmrPrescriptions(latestWithRx ? parsePrescriptions(latestWithRx.prescriptions_json) : []);
      })
      .catch(() => setEmrPrescriptions([]));
  }, [patientId]);

  const addLineItem = () => {
    const first = availableMedicines[0];
    if (!first) return;
    setItems((prev) => [...prev, { medicine_id: String(first.medicine_id), quantity: 1 }]);
  };

  const loadFromEmr = () => {
    const mapped = emrPrescriptions
      .map((rx) => {
        const med = availableMedicines.find(
          (m) =>
            String(m.medicine_id) === String(rx.medicine_id) ||
            m.name.toLowerCase() === String(rx.medicine_name || rx.name || '').toLowerCase()
        );
        if (!med) return null;
        return {
          medicine_id: String(med.medicine_id),
          quantity: Math.max(1, Number(rx.quantity) || 1),
        };
      })
      .filter(Boolean);

    if (mapped.length === 0) {
      setError('No matching in-stock medicines found from the latest EMR prescription.');
      return;
    }
    setError('');
    setItems(mapped);
  };

  const updateItem = (idx, field, val) => {
    setItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: field === 'quantity' ? Number(val) : val } : row))
    );
  };

  const removeItem = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const totalEstimate = items.reduce((sum, row) => {
    const med = medicines.find((m) => String(m.medicine_id) === String(row.medicine_id));
    return sum + (med ? Number(med.unit_price) * (Number(row.quantity) || 0) : 0);
  }, 0);

  const handleDispense = async (e) => {
    e.preventDefault();
    if (!patientId) {
      setError('Please select a patient.');
      return;
    }
    if (items.length === 0) {
      setError('Please add at least one medicine to dispense.');
      return;
    }

    for (const row of items) {
      const qty = Number(row.quantity);
      const med = medicines.find((m) => String(m.medicine_id) === String(row.medicine_id));
      if (!med) {
        setError('Selected medicine was not found.');
        return;
      }
      if (!Number.isInteger(qty) || qty <= 0) {
        setError(`Quantity for "${med.name}" must be at least 1.`);
        return;
      }
      if (qty > med.stock_quantity) {
        setError(
          `Insufficient stock for "${med.name}". Available: ${med.stock_quantity}, requested: ${qty}.`
        );
        return;
      }
    }

    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      await api.post('/pharmacy/sales', {
        patient_id: Number(patientId),
        items: items.map((i) => ({
          medicine_id: Number(i.medicine_id),
          quantity: Number(i.quantity),
        })),
      });
      setItems([]);
      setSuccess('Prescription dispensed and inventory stock updated automatically.');
      await loadPatientsAndSales();
      if (onDispensed) onDispensed();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to dispense prescription.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <div className="xl:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-teal-600" />
            <span>Dispense Prescription (Auto-Deduct Stock)</span>
          </h3>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form noValidate onSubmit={handleDispense} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Patient *</label>
            <select
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {patients.map((p) => (
                <option key={p.patient_id} value={p.patient_id}>
                  #{p.patient_id} — {p.full_name} ({p.phone})
                </option>
              ))}
            </select>
          </div>

          {emrPrescriptions.length > 0 && (
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between gap-3">
              <div className="text-xs text-sky-900">
                <p className="font-semibold">Latest EMR Prescription Detected</p>
                <p className="text-sky-700 mt-0.5">
                  {emrPrescriptions.map((r) => `${r.medicine_name || r.name} (x${r.quantity || 1})`).join(', ')}
                </p>
              </div>
              <button
                type="button"
                onClick={loadFromEmr}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shrink-0"
              >
                Load Rx
              </button>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Medicines to Dispense</span>
              <button
                type="button"
                onClick={addLineItem}
                disabled={availableMedicines.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Medicine</span>
              </button>
            </div>

            {items.length === 0 ? (
              <p className="text-xs text-slate-500 p-3 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center">
                Add medicines manually or click &quot;Load Rx&quot; if an EMR prescription exists.
              </p>
            ) : (
              <div className="space-y-2">
                {items.map((item, idx) => {
                  const selectedMed = medicines.find(
                    (m) => String(m.medicine_id) === String(item.medicine_id)
                  );
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <select
                        value={item.medicine_id}
                        onChange={(e) => updateItem(idx, 'medicine_id', e.target.value)}
                        className="col-span-7 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                      >
                        {availableMedicines.map((m) => (
                          <option key={m.medicine_id} value={m.medicine_id}>
                            {m.name} ({formatCurrency(m.unit_price)} · Stock: {m.stock_quantity})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        max={selectedMed?.stock_quantity || 999}
                        value={item.quantity}
                        onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                        className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white text-center"
                      />
                      <span className="col-span-2 text-xs font-semibold text-slate-800 text-right">
                        {formatCurrency((Number(selectedMed?.unit_price) || 0) * (item.quantity || 0))}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="col-span-1 flex justify-center text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Total Dispense Amount</p>
              <p className="text-lg font-bold text-slate-900">{formatCurrency(totalEstimate)}</p>
            </div>
            <button
              type="submit"
              disabled={submitting || items.length === 0}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-semibold"
            >
              {submitting ? 'Processing...' : 'Dispense & Deduct Stock'}
            </button>
          </div>
        </form>
      </div>

      {/* Recent Dispensing Log */}
      <div className="xl:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <h3 className="text-base font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Pill className="w-4 h-4 text-sky-600" />
          <span>Recent Pharmacy Sales</span>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Medicine</th>
                <th className="px-3 py-2">Qty</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sales.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                    No pharmacy sales recorded yet.
                  </td>
                </tr>
              ) : (
                sales.slice(0, 12).map((s) => (
                  <tr key={s.sale_id}>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{s.patient_name}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {s.medicine_name} ({s.batch_no})
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{s.quantity}</td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900 text-right">
                      {formatCurrency(s.total_price)}
                    </td>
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
