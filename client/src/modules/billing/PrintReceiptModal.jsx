import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

function ReceiptContent({ bill }) {
  return (
    <div className="space-y-5 text-slate-900">
      <div className="flex items-start justify-between border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold text-sky-800">CarePulse Hospital Management System</h2>
          <p className="text-xs text-slate-500 mt-0.5">Official Billing Invoice &amp; Receipt</p>
        </div>
        <div className="text-right text-xs text-slate-500">
          <p className="font-semibold text-slate-900">Invoice #{bill.bill_id}</p>
          <p>Date: {new Date(bill.created_at).toLocaleDateString()}</p>
        </div>
      </div>

      <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
        <div>
          <p className="text-slate-500">Billed To</p>
          <p className="text-sm font-semibold text-slate-900 mt-0.5">{bill.patient_name}</p>
          <p className="text-slate-600">{bill.patient_phone}</p>
        </div>
        <div className="text-right">
          <p className="text-slate-500 mb-1">Status</p>
          <StatusBadge status={bill.payment_status} />
        </div>
      </div>

      <div className="border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5 text-left">Charge Category</th>
              <th className="px-4 py-2.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="px-4 py-2.5">Consultation Fees</td>
              <td className="px-4 py-2.5 text-right font-medium">
                {formatCurrency(bill.consultation_fee)}
              </td>
            </tr>
            <tr>
              <td className="px-4 py-2.5">Laboratory &amp; Diagnostic Charges</td>
              <td className="px-4 py-2.5 text-right font-medium">
                {formatCurrency(bill.lab_charges)}
              </td>
            </tr>
            <tr>
              <td className="px-4 py-2.5">Pharmacy &amp; Medication Charges</td>
              <td className="px-4 py-2.5 text-right font-medium">
                {formatCurrency(bill.pharmacy_charges)}
              </td>
            </tr>
            <tr>
              <td className="px-4 py-2.5">Inpatient Ward &amp; Admission Charges</td>
              <td className="px-4 py-2.5 text-right font-medium">
                {formatCurrency(bill.admission_charges)}
              </td>
            </tr>
          </tbody>
          <tfoot className="bg-sky-50/70 border-t border-slate-200 text-sm">
            <tr>
              <td className="px-4 py-2.5 font-semibold text-slate-900">Total Billed</td>
              <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                {formatCurrency(bill.total_amount)}
              </td>
            </tr>
            <tr>
              <td className="px-4 py-2 text-emerald-700 font-medium">Amount Paid</td>
              <td className="px-4 py-2 text-right font-semibold text-emerald-700">
                -{formatCurrency(bill.amount_paid || 0)}
              </td>
            </tr>
            <tr>
              <td className="px-4 py-2.5 font-semibold text-rose-700">Balance Due</td>
              <td className="px-4 py-2.5 text-right font-bold text-rose-700">
                {formatCurrency(bill.balance_due ?? 0)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {bill.payments?.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Payment Transactions
          </p>
          <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
            {bill.payments.map((pay) => (
              <div key={pay.payment_id} className="px-3.5 py-2 flex items-center justify-between">
                <span>
                  #{pay.payment_id} · {pay.payment_method} ·{' '}
                  {new Date(pay.paid_at).toLocaleString()}
                </span>
                <span className="font-semibold text-emerald-700">
                  {formatCurrency(pay.amount_paid)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-center text-[11px] text-slate-400 pt-2 border-t border-slate-200">
        Thank you for choosing CarePulse Hospital. Computer-generated receipt.
      </p>
    </div>
  );
}

export default function PrintReceiptModal({ isOpen, onClose, billId }) {
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !billId) return;
    setLoading(true);
    api
      .get(`/billing/${billId}`)
      .then(({ data }) => setBill(data.data))
      .catch(() => setBill(null))
      .finally(() => setLoading(false));
  }, [isOpen, billId]);

  const showPrintSheet = Boolean(isOpen && !loading && bill);

  return (
    <>
      <div className="print:hidden">
        <Modal
          isOpen={isOpen}
          onClose={onClose}
          title={`Invoice & Payment Receipt #${billId || ''}`}
          maxWidth="max-w-2xl"
        >
          {loading && <p className="text-sm text-slate-500 py-8 text-center">Loading receipt...</p>}

          {!loading && bill && (
            <>
              <ReceiptContent bill={bill} />

              <div className="no-print mt-6 pt-4 border-t border-slate-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Receipt</span>
                </button>
              </div>
            </>
          )}
        </Modal>
      </div>

      {showPrintSheet &&
        createPortal(
          <div className="hidden print:block receipt-print-sheet">
            <ReceiptContent bill={bill} />
          </div>,
          document.body
        )}
    </>
  );
}
