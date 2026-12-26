import { Printer } from 'lucide-react';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDoctorName } from '../../utils/formatters';

export default function LabReportPrint({ isOpen, onClose, test }) {
  if (!test) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Laboratory Diagnostic Report" maxWidth="max-w-2xl">
      <div className="print-area space-y-6 text-slate-900">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-bold text-sky-800">CarePulse Hospital Management System</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Department of Pathology &amp; Clinical Diagnostics
            </p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p className="font-semibold text-slate-800">Report #{test.test_id}</p>
            <p>Issued: {new Date().toLocaleDateString()}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div>
            <p className="text-slate-500">Patient Name</p>
            <p className="font-semibold text-slate-900 text-sm mt-0.5">{test.patient_name}</p>
            <p className="text-slate-600 mt-0.5">{test.patient_phone || ''}</p>
          </div>
          <div>
            <p className="text-slate-500">Referring Physician</p>
            <p className="font-semibold text-slate-900 text-sm mt-0.5">
              {formatDoctorName(test.doctor_name)}
            </p>
            <p className="text-slate-600 mt-0.5">{test.specialization || ''}</p>
          </div>
          <div>
            <p className="text-slate-500">Sample Collected</p>
            <p className="font-medium text-slate-800 mt-0.5">
              {test.sample_collected_at
                ? new Date(test.sample_collected_at).toLocaleString()
                : 'Not recorded'}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Report Status</p>
            <div className="mt-1">
              <StatusBadge status={test.status} />
            </div>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="bg-sky-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
            <span className="text-sm font-semibold text-sky-900">{test.test_name}</span>
            <span className="text-xs font-semibold text-slate-700">
              Charge: {formatCurrency(test.test_charge)}
            </span>
          </div>
          <div className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Diagnostic Findings / Result Data
            </p>
            <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
              {test.result_data || 'Pending laboratory analysis.'}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Electronically verified by CarePulse Laboratory System</span>
          <span>Authorized Signatory</span>
        </div>
      </div>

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
          <span>Print Report</span>
        </button>
      </div>
    </Modal>
  );
}
