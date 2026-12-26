import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BedDouble,
  CalendarCheck,
  Clock,
  DollarSign,
  FlaskConical,
  Pill,
  Stethoscope,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import { formatCurrency, formatDoctorName } from '../../utils/formatters';
import StatusBadge from '../../components/StatusBadge';

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [todaysAppointments, setTodaysAppointments] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const today = new Date().toISOString().slice(0, 10);

    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const canViewAppointments = [
          ROLES.ADMIN,
          ROLES.DOCTOR,
          ROLES.NURSE,
          ROLES.RECEPTIONIST,
        ].includes(user?.role_name);
        const isAdmin = user?.role_name === ROLES.ADMIN;

        const [dashRes, apptRes, logsRes] = await Promise.allSettled([
          api.get('/reports/dashboard'),
          canViewAppointments
            ? api.get('/appointments', { params: { date: today } })
            : Promise.resolve(null),
          isAdmin
            ? api.get('/reports/audit-logs', { params: { limit: 8 } })
            : Promise.resolve(null),
        ]);

        if (!active) return;

        if (dashRes.status === 'fulfilled') {
          setSummary(dashRes.value.data.data);
        } else {
          setError(dashRes.reason?.response?.data?.message || 'Failed to load dashboard metrics.');
        }

        if (apptRes.status === 'fulfilled' && apptRes.value) {
          setTodaysAppointments(apptRes.value.data.data || []);
        }

        if (logsRes.status === 'fulfilled' && logsRes.value) {
          setRecentLogs(logsRes.value.data.data || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [user?.role_name]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-36 rounded-3xl bg-white border border-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const formattedDate = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const kpiCards = [
    {
      label: 'Total Patients',
      value: summary?.totalPatients ?? 0,
      sub: `${summary?.inpatients ?? 0} Inpatient · ${summary?.outpatients ?? 0} Outpatient`,
      icon: Users,
      iconBg: 'bg-sky-100/90 text-sky-700 ring-4 ring-sky-50',
      cardBg: 'bg-gradient-to-br from-sky-50/60 via-white to-white border-sky-100/90',
      borderHover: 'hover:border-sky-300',
    },
    {
      label: "Today's Appointments",
      value: summary?.todaysAppointments ?? 0,
      sub: `${summary?.scheduledToday ?? 0} Scheduled · ${summary?.completedToday ?? 0} Completed`,
      icon: CalendarCheck,
      iconBg: 'bg-teal-100/90 text-teal-700 ring-4 ring-teal-50',
      cardBg: 'bg-gradient-to-br from-teal-50/60 via-white to-white border-teal-100/90',
      borderHover: 'hover:border-teal-300',
    },
    {
      label: 'Revenue Collected',
      value: formatCurrency(summary?.revenueSummary?.totalCollected ?? 0),
      sub: `Pending: ${formatCurrency(summary?.revenueSummary?.pendingBalance ?? 0)}`,
      icon: DollarSign,
      iconBg: 'bg-emerald-100/90 text-emerald-700 ring-4 ring-emerald-50',
      cardBg: 'bg-gradient-to-br from-emerald-50/60 via-white to-white border-emerald-100/90',
      borderHover: 'hover:border-emerald-300',
    },
    {
      label: 'Pending Lab Requests',
      value: summary?.pendingLabRequests ?? 0,
      sub: 'Requested or Sample Collected',
      icon: FlaskConical,
      iconBg: 'bg-amber-100/90 text-amber-700 ring-4 ring-amber-50',
      cardBg: 'bg-gradient-to-br from-amber-50/60 via-white to-white border-amber-100/90',
      borderHover: 'hover:border-amber-300',
    },
    {
      label: 'Pharmacy Alerts',
      value: summary?.pharmacyAlerts?.totalAlerts ?? 0,
      sub: `${summary?.pharmacyAlerts?.lowStockCount ?? 0} Low Stock · ${summary?.pharmacyAlerts?.expiringCount ?? 0} Expiring`,
      icon: Pill,
      iconBg: 'bg-rose-100/90 text-rose-700 ring-4 ring-rose-50',
      cardBg: 'bg-gradient-to-br from-rose-50/60 via-white to-white border-rose-100/90',
      borderHover: 'hover:border-rose-300',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Clean Light Welcome Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-600">
              {formattedDate}
            </p>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {getTimeGreeting()}, {user?.username || 'Doctor'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 max-w-xl">
              Live clinical overview for your{' '}
              <span className="font-semibold text-sky-700">{user?.role_name}</span> workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-sky-50 border border-sky-200/80 text-xs font-semibold text-sky-800">
              <BedDouble className="w-4 h-4 text-sky-600" />
              <span>{summary?.activeAdmissions ?? 0} Active Admissions</span>
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-teal-50 border border-teal-200/80 text-xs font-semibold text-teal-800">
              <Stethoscope className="w-4 h-4 text-teal-600" />
              <span>{summary?.totalDoctors ?? 0} Active Doctors</span>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-2xl border p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 ${card.cardBg} ${card.borderHover}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    {card.label}
                  </p>
                  <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 truncate">
                    {card.value}
                  </p>
                </div>
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${card.iconBg}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <p className="mt-3.5 text-xs font-medium text-slate-500">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Quick Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Appointments */}
        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-600" />
              <h2 className="text-sm font-semibold text-slate-900">Today&apos;s Appointments</h2>
            </div>
            <Link
              to="/appointments"
              className="text-xs font-semibold text-sky-600 hover:text-sky-700"
            >
              View Calendar →
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {todaysAppointments.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">
                No appointments scheduled for today (or restricted for your role).
              </p>
            ) : (
              todaysAppointments.slice(0, 6).map((appt) => (
                <div
                  key={appt.appointment_id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-sky-50/40 transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{appt.patient_name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {formatDoctorName(appt.doctor_name)} · {appt.department_name} · {appt.time_slot}
                    </p>
                  </div>
                  <StatusBadge status={appt.status} />
                </div>
              ))
            )}
          </div>
        </section>

        {/* Recent System Activity */}
        <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-teal-600" />
              <h2 className="text-sm font-semibold text-slate-900">Recent System Activity</h2>
            </div>
            {user?.role_name === ROLES.ADMIN && (
              <Link to="/reports" className="text-xs font-semibold text-teal-600 hover:text-teal-700">
                Full Audit Trail →
              </Link>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {recentLogs.length > 0 ? (
              recentLogs.map((log) => (
                <div
                  key={log.log_id}
                  className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-sky-50/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{log.action}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {log.username || 'System'} · Module: {log.module}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))
            ) : (
              <div className="p-6 space-y-3.5 text-sm text-slate-600">
                <div className="flex items-center justify-between">
                  <span>Active Inpatient Admissions</span>
                  <span className="font-semibold text-slate-900">
                    {summary?.activeAdmissions ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Registered Doctors</span>
                  <span className="font-semibold text-slate-900">
                    {summary?.totalDoctors ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Today&apos;s Revenue Collected</span>
                  <span className="font-semibold text-emerald-700">
                    {formatCurrency(summary?.revenueSummary?.todaysRevenue ?? 0)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
