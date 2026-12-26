import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer, ShieldAlert } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import { formatCurrency, formatDoctorName } from '../../utils/formatters';
import StatusBadge from '../../components/StatusBadge';

const REPORT_TABS = [
  {
    key: 'patients',
    label: 'Patient Reports',
    endpoint: '/reports/patients',
    roles: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST],
  },
  {
    key: 'appointments',
    label: 'Appointment Reports',
    endpoint: '/reports/appointments',
    roles: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST],
  },
  {
    key: 'revenue',
    label: 'Revenue Reports',
    endpoint: '/reports/revenue',
    roles: [ROLES.ADMIN, ROLES.ACCOUNTANT],
  },
  {
    key: 'pharmacy',
    label: 'Pharmacy Reports',
    endpoint: '/reports/pharmacy',
    roles: [ROLES.ADMIN, ROLES.PHARMACIST, ROLES.ACCOUNTANT],
  },
  {
    key: 'lab',
    label: 'Laboratory Reports',
    endpoint: '/reports/lab',
    roles: [ROLES.ADMIN, ROLES.LAB, ROLES.DOCTOR, ROLES.ACCOUNTANT],
  },
  {
    key: 'staff',
    label: 'Staff Reports',
    endpoint: '/reports/staff',
    roles: [ROLES.ADMIN, ROLES.ACCOUNTANT],
  },
  {
    key: 'audit-logs',
    label: 'Audit Logs',
    endpoint: '/reports/audit-logs',
    roles: [ROLES.ADMIN],
  },
];

function downloadCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csv = [
    headers.join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ReportsAnalytics() {
  const { user } = useAuth();
  const allowedTabs = useMemo(
    () => REPORT_TABS.filter((t) => t.roles.includes(user?.role_name)),
    [user?.role_name]
  );

  const [activeTab, setActiveTab] = useState(allowedTabs[0]?.key || 'patients');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [auditModule, setAuditModule] = useState('');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!allowedTabs.some((t) => t.key === activeTab) && allowedTabs.length > 0) {
      setActiveTab(allowedTabs[0].key);
    }
  }, [allowedTabs, activeTab]);

  const currentTabConfig = allowedTabs.find((t) => t.key === activeTab);

  const fetchReport = useCallback(async () => {
    if (!currentTabConfig) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(currentTabConfig.endpoint, {
        params: {
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          module: activeTab === 'audit-logs' && auditModule ? auditModule : undefined,
        },
      });
      setReportData(data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load report data.');
    } finally {
      setLoading(false);
    }
  }, [currentTabConfig, startDate, endDate, activeTab, auditModule]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExportCsv = () => {
    if (!reportData) return;
    let exportRows = [];
    if (activeTab === 'patients') exportRows = reportData.recentPatients || [];
    if (activeTab === 'appointments') exportRows = reportData.byDoctor || [];
    if (activeTab === 'revenue') exportRows = reportData.recentPayments || [];
    if (activeTab === 'pharmacy') exportRows = reportData.topMedicines || [];
    if (activeTab === 'lab') exportRows = reportData.byTestName || [];
    if (activeTab === 'staff') exportRows = reportData.byDepartment || [];
    if (activeTab === 'audit-logs') exportRows = Array.isArray(reportData) ? reportData : [];

    if (exportRows.length === 0) {
      alert('No tabular rows available to export for the current filter.');
      return;
    }
    downloadCsv(`hms-${activeTab}-report.csv`, exportRows);
  };

  if (allowedTabs.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
        <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <p className="text-sm text-slate-600">No reports are enabled for your role.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="no-print flex flex-wrap gap-2 bg-white rounded-2xl border border-slate-200 p-2">
        {allowedTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              activeTab === t.key
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters & Export/Print Actions */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">From</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
            />
          </div>

          {activeTab === 'audit-logs' && (
            <select
              value={auditModule}
              onChange={(e) => setAuditModule(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="">All Modules</option>
              <option value="auth">auth</option>
              <option value="patients">patients</option>
              <option value="doctors">doctors</option>
              <option value="appointments">appointments</option>
              <option value="emr">emr</option>
              <option value="laboratory">laboratory</option>
              <option value="pharmacy">pharmacy</option>
              <option value="billing">billing</option>
              <option value="staff">staff</option>
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <Download className="w-3.5 h-3.5 text-teal-600" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Printable Report Body */}
      <div className="print-area bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-sky-600" />
              <span>{currentTabConfig?.label}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generated {new Date().toLocaleString()}
              {startDate || endDate ? ` · Range: ${startDate || 'Start'} to ${endDate || 'Present'}` : ''}
            </p>
          </div>
        </div>

        {loading && <p className="text-sm text-slate-500 py-8 text-center">Loading report...</p>}

        {/* 1. Patient Report */}
        {!loading && activeTab === 'patients' && reportData && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(reportData.byType || []).map((row) => (
                <div key={row.patient_type} className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100">
                  <p className="text-xs text-slate-500">{row.patient_type}</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">{row.count}</p>
                </div>
              ))}
              {(reportData.byGender || []).map((row) => (
                <div key={row.gender} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">{row.gender}</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">{row.count}</p>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">ID</th>
                    <th className="px-3 py-2">Full Name</th>
                    <th className="px-3 py-2">Gender</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Phone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData.recentPatients || []).map((p) => (
                    <tr key={p.patient_id}>
                      <td className="px-3 py-2 font-mono">#{p.patient_id}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{p.full_name}</td>
                      <td className="px-3 py-2">{p.gender}</td>
                      <td className="px-3 py-2"><StatusBadge status={p.patient_type} /></td>
                      <td className="px-3 py-2">{p.phone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 2. Appointment Report */}
        {!loading && activeTab === 'appointments' && reportData && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(reportData.byStatus || []).map((s) => (
                <div key={s.status} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <StatusBadge status={s.status} />
                  <p className="text-xl font-bold text-slate-900 mt-2">{s.count}</p>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">Doctor</th>
                    <th className="px-3 py-2">Specialization</th>
                    <th className="px-3 py-2 text-right">Appointments</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData.byDoctor || []).map((d) => (
                    <tr key={d.doctor_id}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {formatDoctorName(d.doctor_name)}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{d.specialization}</td>
                      <td className="px-3 py-2 text-right font-semibold">{d.total_appointments}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. Revenue Report */}
        {!loading && activeTab === 'revenue' && reportData && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                ['Consultation', reportData.categoryTotals?.consultation_fee],
                ['Lab Charges', reportData.categoryTotals?.lab_charges],
                ['Pharmacy', reportData.categoryTotals?.pharmacy_charges],
                ['Admissions', reportData.categoryTotals?.admission_charges],
                ['Total Billed', reportData.categoryTotals?.total_billed],
              ].map(([label, val]) => (
                <div key={label} className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="text-lg font-bold text-slate-900 mt-1">
                    {formatCurrency(val || 0)}
                  </p>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">Payment #</th>
                    <th className="px-3 py-2">Patient</th>
                    <th className="px-3 py-2">Method</th>
                    <th className="px-3 py-2">Paid At</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData.recentPayments || []).map((pay) => (
                    <tr key={pay.payment_id}>
                      <td className="px-3 py-2 font-mono">#{pay.payment_id}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{pay.patient_name}</td>
                      <td className="px-3 py-2">{pay.payment_method}</td>
                      <td className="px-3 py-2">{new Date(pay.paid_at).toLocaleString()}</td>
                      <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                        {formatCurrency(pay.amount_paid)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. Pharmacy Report */}
        {!loading && activeTab === 'pharmacy' && reportData && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-100">
                <p className="text-xs text-slate-500">Total SKUs / Units</p>
                <p className="text-lg font-bold text-slate-900 mt-1">
                  {reportData.valuation?.total_skus ?? 0} SKUs · {reportData.valuation?.total_units ?? 0} units
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-100">
                <p className="text-xs text-slate-500">Inventory Valuation</p>
                <p className="text-lg font-bold text-slate-900 mt-1">
                  {formatCurrency(reportData.valuation?.total_inventory_value || 0)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-100">
                <p className="text-xs text-slate-500">Low Stock / Expiring</p>
                <p className="text-lg font-bold text-slate-900 mt-1">
                  {reportData.lowStock?.length ?? 0} Low · {reportData.expiringSoon?.length ?? 0} Expiring
                </p>
              </div>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">Medicine</th>
                    <th className="px-3 py-2">Batch No</th>
                    <th className="px-3 py-2 text-right">Units Sold</th>
                    <th className="px-3 py-2 text-right">Sales Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData.topMedicines || []).map((m) => (
                    <tr key={m.medicine_id}>
                      <td className="px-3 py-2 font-medium text-slate-900">{m.name}</td>
                      <td className="px-3 py-2 font-mono">{m.batch_no}</td>
                      <td className="px-3 py-2 text-right">{m.units_sold}</td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {formatCurrency(m.sales_revenue || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. Laboratory Report */}
        {!loading && activeTab === 'lab' && reportData && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(reportData.byStatus || []).map((s) => (
                <div key={s.status} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <StatusBadge status={s.status} />
                  <p className="text-lg font-bold text-slate-900 mt-2">
                    {s.count} tests ({formatCurrency(s.total_charges || 0)})
                  </p>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">Test Name</th>
                    <th className="px-3 py-2 text-right">Volume</th>
                    <th className="px-3 py-2 text-right">Total Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData.byTestName || []).map((t) => (
                    <tr key={t.test_name}>
                      <td className="px-3 py-2 font-medium text-slate-900">{t.test_name}</td>
                      <td className="px-3 py-2 text-right">{t.count}</td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {formatCurrency(t.total_revenue || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6. Staff Report */}
        {!loading && activeTab === 'staff' && reportData && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(reportData.attendanceSummary || []).map((a) => (
                <div key={a.status} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <StatusBadge status={a.status} />
                  <p className="text-xl font-bold text-slate-900 mt-2">{a.count} entries</p>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2">Department</th>
                    <th className="px-3 py-2 text-right">Staff Count</th>
                    <th className="px-3 py-2 text-right">Monthly Payroll</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData.byDepartment || []).map((d) => (
                    <tr key={d.department_name}>
                      <td className="px-3 py-2 font-medium text-slate-900">{d.department_name}</td>
                      <td className="px-3 py-2 text-right">{d.staff_count}</td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {formatCurrency(d.monthly_payroll || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. Audit Logs (Admin Only) */}
        {!loading && activeTab === 'audit-logs' && Array.isArray(reportData) && (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2">Timestamp</th>
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Module</th>
                  <th className="px-3 py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                      No audit logs found.
                    </td>
                  </tr>
                ) : (
                  reportData.map((log) => (
                    <tr key={log.log_id}>
                      <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {log.username || 'System'}
                      </td>
                      <td className="px-3 py-2 text-teal-700">{log.role_name || '—'}</td>
                      <td className="px-3 py-2 font-mono">{log.module}</td>
                      <td className="px-3 py-2 text-slate-800">{log.action}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
