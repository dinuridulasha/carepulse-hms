import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Calculator, CreditCard, Plus, Printer, Receipt } from 'lucide-react';
import api from '../../services/api';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency } from '../../utils/formatters';
import {
  isNonNegativeNumber,
  isPositiveNumber,
  isRequired,
  validateFields,
} from '../../utils/validators';
import PrintReceiptModal from './PrintReceiptModal';

const PAYMENT_METHODS = ['Cash', 'Card', 'Insurance', 'Bank Transfer', 'Mobile Payment'];

export default function BillingPage() {
  const [bills, setBills] = useState([]);
  const [patients, setPatients] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Auto-calculate invoice panel
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [charges, setCharges] = useState({
    consultation_fee: '0.00',
    lab_charges: '0.00',
    pharmacy_charges: '0.00',
    admission_charges: '0.00',
  });
  const [calculating, setCalculating] = useState(false);
  const [creatingBill, setCreatingBill] = useState(false);

  // Payment modal
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ amount_paid: '', payment_method: 'Cash' });
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [billFieldErrors, setBillFieldErrors] = useState({});
  const [paymentFieldErrors, setPaymentFieldErrors] = useState({});

  // Print receipt modal
  const [printBillId, setPrintBillId] = useState(null);

  const fetchBills = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/billing', {
        params: { payment_status: statusFilter || undefined },
      });
      setBills(data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load billing records.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchBills();
  }, [fetchBills]);

  useEffect(() => {
    api
      .get('/patients')
      .then(({ data }) => {
        const list = data.data || [];
        setPatients(list);
        if (list.length > 0) setSelectedPatientId(String(list[0].patient_id));
      })
      .catch(() => {});
  }, []);

  const handleCalculateCharges = useCallback(async (pid) => {
    if (!pid) return;
    setCalculating(true);
    setError('');
    try {
      const { data } = await api.get(`/billing/calculate/${pid}`);
      const d = data.data;
      setCharges({
        consultation_fee: Number(d.consultation_fee || 0).toFixed(2),
        lab_charges: Number(d.lab_charges || 0).toFixed(2),
        pharmacy_charges: Number(d.pharmacy_charges || 0).toFixed(2),
        admission_charges: Number(d.admission_charges || 0).toFixed(2),
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to calculate patient charges.');
    } finally {
      setCalculating(false);
    }
  }, []);

  useEffect(() => {
    if (selectedPatientId) {
      handleCalculateCharges(selectedPatientId);
    }
  }, [selectedPatientId, handleCalculateCharges]);

  const computedTotal =
    Number(charges.consultation_fee || 0) +
    Number(charges.lab_charges || 0) +
    Number(charges.pharmacy_charges || 0) +
    Number(charges.admission_charges || 0);

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    const { errors, isValid } = validateFields({
      patient_id: isRequired(selectedPatientId, 'Please select a patient'),
      consultation_fee: isNonNegativeNumber(charges.consultation_fee, 'Must be 0 or greater'),
      lab_charges: isNonNegativeNumber(charges.lab_charges, 'Must be 0 or greater'),
      pharmacy_charges: isNonNegativeNumber(charges.pharmacy_charges, 'Must be 0 or greater'),
      admission_charges: isNonNegativeNumber(charges.admission_charges, 'Must be 0 or greater'),
    });
    setBillFieldErrors(errors);
    if (!isValid) return;

    setCreatingBill(true);
    setError('');
    try {
      await api.post('/billing', {
        patient_id: Number(selectedPatientId),
        consultation_fee: Number(charges.consultation_fee || 0),
        lab_charges: Number(charges.lab_charges || 0),
        pharmacy_charges: Number(charges.pharmacy_charges || 0),
        admission_charges: Number(charges.admission_charges || 0),
      });
      await fetchBills();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate invoice.');
    } finally {
      setCreatingBill(false);
    }
  };

  const openPaymentModal = (bill) => {
    const remaining = Math.max(0, Number(bill.total_amount) - Number(bill.amount_paid || 0));
    setPaymentTarget(bill);
    setPaymentFieldErrors({});
    setPaymentForm({
      amount_paid: remaining.toFixed(2),
      payment_method: 'Cash',
    });
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!paymentTarget) return;
    const remaining = Math.max(
      0,
      Number((Number(paymentTarget.total_amount) - Number(paymentTarget.amount_paid || 0)).toFixed(2))
    );
    let amountError = isPositiveNumber(
      paymentForm.amount_paid,
      'Payment amount must be greater than 0'
    );
    if (!amountError && Number(paymentForm.amount_paid) > remaining) {
      amountError = `Amount cannot exceed remaining balance (${formatCurrency(remaining)})`;
    }
    const { errors, isValid } = validateFields({
      amount_paid: amountError,
      payment_method: isRequired(paymentForm.payment_method, 'Payment method is required'),
    });
    setPaymentFieldErrors(errors);
    if (!isValid) return;

    setRecordingPayment(true);
    setError('');
    try {
      await api.post(`/billing/${paymentTarget.bill_id}/payments`, {
        amount_paid: Number(paymentForm.amount_paid),
        payment_method: paymentForm.payment_method,
      });
      setPaymentTarget(null);
      fetchBills();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setRecordingPayment(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Auto-Calculate & Generate Invoice Panel */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-sky-600" />
              <span>Generate Consolidated Patient Invoice</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Automatically aggregates Consultation, Laboratory, Pharmacy, and Inpatient Admission charges.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCalculateCharges(selectedPatientId)}
            disabled={calculating || !selectedPatientId}
            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            {calculating ? 'Calculating...' : 'Recalculate Charges'}
          </button>
        </div>

        <form noValidate onSubmit={handleCreateInvoice} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Patient *</label>
            <select
              required
              value={selectedPatientId}
              onChange={(e) => {
                setSelectedPatientId(e.target.value);
                setBillFieldErrors((p) => ({ ...p, patient_id: '' }));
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
            {billFieldErrors.patient_id && (
              <p className="mt-1 text-xs text-rose-600">{billFieldErrors.patient_id}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Consultation (Rs.)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={charges.consultation_fee}
              onChange={(e) => {
                setCharges((c) => ({ ...c, consultation_fee: e.target.value }));
                setBillFieldErrors((p) => ({ ...p, consultation_fee: '' }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {billFieldErrors.consultation_fee && (
              <p className="mt-1 text-xs text-rose-600">{billFieldErrors.consultation_fee}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Lab (Rs.)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={charges.lab_charges}
              onChange={(e) => {
                setCharges((c) => ({ ...c, lab_charges: e.target.value }));
                setBillFieldErrors((p) => ({ ...p, lab_charges: '' }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {billFieldErrors.lab_charges && (
              <p className="mt-1 text-xs text-rose-600">{billFieldErrors.lab_charges}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pharmacy (Rs.)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={charges.pharmacy_charges}
              onChange={(e) => {
                setCharges((c) => ({ ...c, pharmacy_charges: e.target.value }));
                setBillFieldErrors((p) => ({ ...p, pharmacy_charges: '' }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {billFieldErrors.pharmacy_charges && (
              <p className="mt-1 text-xs text-rose-600">{billFieldErrors.pharmacy_charges}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Admission (Rs.)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={charges.admission_charges}
              onChange={(e) => {
                setCharges((c) => ({ ...c, admission_charges: e.target.value }));
                setBillFieldErrors((p) => ({ ...p, admission_charges: '' }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {billFieldErrors.admission_charges && (
              <p className="mt-1 text-xs text-rose-600">{billFieldErrors.admission_charges}</p>
            )}
          </div>

          <div className="md:col-span-6 flex items-center justify-between pt-3 border-t border-slate-100">
            <div className="text-sm">
              <span className="text-slate-500">Invoice Total: </span>
              <span className="text-lg font-bold text-slate-900">
                {formatCurrency(computedTotal)}
              </span>
            </div>
            <button
              type="submit"
              disabled={creatingBill || !selectedPatientId}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>{creatingBill ? 'Generating...' : 'Generate Invoice'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Invoices List */}
      <section className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-teal-600" />
            <span>Invoices &amp; Payments</span>
          </h3>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
          >
            <option value="">All Payment Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Partial">Partial</option>
            <option value="Paid">Paid</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold tracking-wider uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Bill #</th>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Breakdown</th>
                <th className="px-4 py-3.5">Total / Paid</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading invoices...
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                bills.map((bill) => (
                  <tr key={bill.bill_id} className="hover:bg-sky-50/40 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">#{bill.bill_id}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{bill.patient_name}</p>
                      <p className="text-xs text-slate-500">{bill.patient_phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      Consult {formatCurrency(bill.consultation_fee)} · Lab{' '}
                      {formatCurrency(bill.lab_charges)} · Rx{' '}
                      {formatCurrency(bill.pharmacy_charges)} · Adm{' '}
                      {formatCurrency(bill.admission_charges)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {formatCurrency(bill.total_amount)}
                      </p>
                      <p className="text-xs text-emerald-700">
                        Paid: {formatCurrency(bill.amount_paid || 0)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={bill.payment_status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {bill.payment_status !== 'Paid' && (
                          <button
                            type="button"
                            onClick={() => openPaymentModal(bill)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Pay</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPrintBillId(bill.bill_id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Receipt</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Record Payment Modal */}
      <Modal
        isOpen={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        title={`Record Payment — Invoice #${paymentTarget?.bill_id || ''}`}
        maxWidth="max-w-md"
      >
        <form noValidate onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Amount Paid (Rs.) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={paymentForm.amount_paid}
              onChange={(e) => {
                setPaymentForm((p) => ({ ...p, amount_paid: e.target.value }));
                setPaymentFieldErrors((p) => ({ ...p, amount_paid: '' }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            {paymentFieldErrors.amount_paid && (
              <p className="mt-1 text-xs text-rose-600">{paymentFieldErrors.amount_paid}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Payment Method *
            </label>
            <select
              value={paymentForm.payment_method}
              onChange={(e) => {
                setPaymentForm((p) => ({ ...p, payment_method: e.target.value }));
                setPaymentFieldErrors((p) => ({ ...p, payment_method: '' }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            {paymentFieldErrors.payment_method && (
              <p className="mt-1 text-xs text-rose-600">{paymentFieldErrors.payment_method}</p>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPaymentTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={recordingPayment}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              {recordingPayment ? 'Recording...' : 'Confirm Payment'}
            </button>
          </div>
        </form>
      </Modal>

      <PrintReceiptModal
        isOpen={Boolean(printBillId)}
        onClose={() => setPrintBillId(null)}
        billId={printBillId}
      />
    </div>
  );
}
