const STATUS_STYLES = {
  Inpatient: 'bg-amber-50 text-amber-800 border-amber-200/80',
  Outpatient: 'bg-sky-50 text-sky-800 border-sky-200/80',
  Scheduled: 'bg-sky-50 text-sky-800 border-sky-200/80',
  Rescheduled: 'bg-indigo-50 text-indigo-800 border-indigo-200/80',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  Cancelled: 'bg-rose-50 text-rose-800 border-rose-200/80',
  Admitted: 'bg-amber-50 text-amber-800 border-amber-200/80',
  Discharged: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  Requested: 'bg-amber-50 text-amber-800 border-amber-200/80',
  'Sample Collected': 'bg-sky-50 text-sky-800 border-sky-200/80',
  Paid: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  Partial: 'bg-amber-50 text-amber-800 border-amber-200/80',
  Pending: 'bg-rose-50 text-rose-800 border-rose-200/80',
  Active: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200/80',
  Present: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  Absent: 'bg-rose-50 text-rose-800 border-rose-200/80',
  Leave: 'bg-amber-50 text-amber-800 border-amber-200/80',
};

const DOT_STYLES = {
  Inpatient: 'bg-amber-500',
  Outpatient: 'bg-sky-500',
  Scheduled: 'bg-sky-500',
  Rescheduled: 'bg-indigo-500',
  Completed: 'bg-emerald-500',
  Cancelled: 'bg-rose-500',
  Admitted: 'bg-amber-500',
  Discharged: 'bg-emerald-500',
  Requested: 'bg-amber-500',
  'Sample Collected': 'bg-sky-500',
  Paid: 'bg-emerald-500',
  Partial: 'bg-amber-500',
  Pending: 'bg-rose-500',
  Active: 'bg-emerald-500',
  Inactive: 'bg-slate-400',
  Present: 'bg-emerald-500',
  Absent: 'bg-rose-500',
  Leave: 'bg-amber-500',
};

export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200/80';
  const dot = DOT_STYLES[status] || 'bg-slate-400';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border shadow-2xs ${style}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      <span>{status}</span>
    </span>
  );
}
