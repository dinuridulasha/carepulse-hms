import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Plus, RefreshCw, XCircle } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import { formatDoctorName } from '../../utils/formatters';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import BookAppointmentModal from './BookAppointmentModal';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SESSION_HORIZON_DAYS = 30;

function parseSchedule(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

function formatMinutes12h(totalMinutes) {
  const hours24 = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

function formatRange12h(rawRange) {
  const trimmed = String(rawRange || '').trim();
  const match = trimmed.match(/^(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})$/);
  if (!match) return trimmed;
  const startMins = Number(match[1]) * 60 + Number(match[2]);
  const endMins = Number(match[3]) * 60 + Number(match[4]);
  return `${formatMinutes12h(startMins)} - ${formatMinutes12h(endMins)}`;
}

function generateUpcomingSessions(scheduleRaw, daysCount = SESSION_HORIZON_DAYS) {
  const schedule = parseSchedule(scheduleRaw);
  const sessions = [];
  const today = new Date();

  for (let offset = 0; offset < daysCount; offset += 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const isoDate = `${year}-${month}-${day}`;
    const displayDate = `${year}.${month}.${day}`;
    const weekday = WEEKDAYS[d.getDay()];

    const dayRanges = Array.isArray(schedule[weekday]) ? schedule[weekday] : [];
    for (const rawRange of dayRanges) {
      const formattedRange = formatRange12h(rawRange);
      if (!formattedRange) continue;
      sessions.push({
        key: `${isoDate}|${formattedRange}`,
        appointment_date: isoDate,
        time_slot: formattedRange,
        label: `${displayDate} — ${weekday} (${formattedRange})`,
      });
    }
  }

  return sessions;
}

export default function AppointmentCalendar() {
  const { user } = useAuth();
  const canBook = [ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.DOCTOR].includes(user?.role_name);
  const canManage = [ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.DOCTOR, ROLES.NURSE].includes(
    user?.role_name
  );

  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [bookOpen, setBookOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    appointment_date: '',
    time_slot: '',
  });
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [apptRes, docRes] = await Promise.all([
        api.get('/appointments', {
          params: {
            date: selectedDate || undefined,
            doctor_id: doctorFilter || undefined,
            status: statusFilter || undefined,
          },
        }),
        api.get('/doctors'),
      ]);
      setAppointments(apptRes.data.data || []);
      setDoctors(docRes.data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, doctorFilter, statusFilter]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const handleStatusChange = async (id, status) => {
    try {
      await api.patch(`/appointments/${id}/status`, { status });
      fetchAppointments();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update appointment status.');
    }
  };

  const rescheduleDoctor = useMemo(() => {
    if (!rescheduleTarget) return null;
    return doctors.find((d) => String(d.doctor_id) === String(rescheduleTarget.doctor_id)) || null;
  }, [rescheduleTarget, doctors]);

  const rescheduleSessions = useMemo(() => {
    if (!rescheduleDoctor) return [];
    return generateUpcomingSessions(rescheduleDoctor.schedule_json, SESSION_HORIZON_DAYS);
  }, [rescheduleDoctor]);

  const hasNoRescheduleSessions = Boolean(rescheduleTarget && rescheduleSessions.length === 0);

  const selectedRescheduleKey = useMemo(() => {
    if (!rescheduleForm.appointment_date || !rescheduleForm.time_slot) return '';
    return `${rescheduleForm.appointment_date}|${rescheduleForm.time_slot}`;
  }, [rescheduleForm.appointment_date, rescheduleForm.time_slot]);

  const openReschedule = (appt) => {
    const doc = doctors.find((d) => String(d.doctor_id) === String(appt.doctor_id)) || null;
    const sessions = doc ? generateUpcomingSessions(doc.schedule_json, SESSION_HORIZON_DAYS) : [];
    const currentDate = String(appt.appointment_date || '').slice(0, 10);
    const currentKey = `${currentDate}|${appt.time_slot || ''}`;
    const matched = sessions.find((s) => s.key === currentKey) || sessions[0] || null;

    setRescheduleTarget(appt);
    setRescheduleForm({
      appointment_date: matched ? matched.appointment_date : '',
      time_slot: matched ? matched.time_slot : '',
    });
  };

  const handleRescheduleSessionChange = (sessionKey) => {
    const chosen = rescheduleSessions.find((s) => s.key === sessionKey);
    setRescheduleForm({
      appointment_date: chosen ? chosen.appointment_date : '',
      time_slot: chosen ? chosen.time_slot : '',
    });
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (
      !rescheduleTarget ||
      hasNoRescheduleSessions ||
      !rescheduleForm.appointment_date ||
      !rescheduleForm.time_slot
    ) {
      return;
    }
    setRescheduleSubmitting(true);
    try {
      await api.patch(`/appointments/${rescheduleTarget.appointment_id}/reschedule`, rescheduleForm);
      setRescheduleTarget(null);
      fetchAppointments();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reschedule appointment.');
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      {/* Filter & Date Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-sky-600" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            />
          </div>

          <button
            type="button"
            onClick={() => setSelectedDate(selectedDate === todayStr ? '' : todayStr)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
              selectedDate === todayStr
                ? 'bg-sky-50 text-sky-700 border-sky-200'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {selectedDate === todayStr ? 'Showing Today' : 'Today Only'}
          </button>

          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="">All Doctors</option>
            {doctors.map((d) => (
              <option key={d.doctor_id} value={d.doctor_id}>
                {formatDoctorName(d)} ({d.department_name})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Rescheduled">Rescheduled</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        {canBook && (
          <button
            type="button"
            onClick={() => setBookOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Book Appointment</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Appointments List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold tracking-wider uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Date &amp; Slot</th>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Doctor &amp; Dept</th>
                <th className="px-4 py-3.5">Notes</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading appointments...
                  </td>
                </tr>
              ) : appointments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No appointments match your current filter.
                  </td>
                </tr>
              ) : (
                appointments.map((appt) => {
                  const isFinal = ['Completed', 'Cancelled'].includes(appt.status);
                  return (
                    <tr key={appt.appointment_id} className="hover:bg-sky-50/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium text-slate-900">
                            {String(appt.appointment_date).slice(0, 10)}
                          </p>
                          {appt.queue_number != null && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                              Appointment No: #{appt.queue_number}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {appt.time_slot}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{appt.patient_name}</p>
                        <p className="text-xs text-slate-500">{appt.patient_phone}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {formatDoctorName(appt.doctor_name)}
                        </p>
                        <p className="text-xs text-teal-700">{appt.department_name}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">
                        {appt.notes || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={appt.status} />
                      </td>
                      <td className="px-4 py-3">
                        {canManage && !isFinal ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStatusChange(appt.appointment_id, 'Completed')}
                              title="Mark Completed"
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openReschedule(appt)}
                              title="Reschedule"
                              className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(appt.appointment_id, 'Cancelled')}
                              title="Cancel Appointment"
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="block text-right text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <BookAppointmentModal
        isOpen={bookOpen}
        onClose={() => setBookOpen(false)}
        onBooked={fetchAppointments}
        defaultDate={selectedDate}
      />

      {/* Reschedule Modal */}
      <Modal
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={`Reschedule Appointment #${rescheduleTarget?.appointment_id || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRescheduleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Available Session (Date &amp; Time) *
            </label>
            <select
              required
              disabled={hasNoRescheduleSessions}
              value={selectedRescheduleKey}
              onChange={(e) => handleRescheduleSessionChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              {hasNoRescheduleSessions ? (
                <option value="">No upcoming sessions available</option>
              ) : (
                rescheduleSessions.map((session) => (
                  <option key={session.key} value={session.key}>
                    {session.label}
                  </option>
                ))
              )}
            </select>
            {hasNoRescheduleSessions && (
              <p className="mt-1 text-xs text-rose-600">
                No upcoming sessions available for this doctor.
              </p>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setRescheduleTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={rescheduleSubmitting || hasNoRescheduleSessions}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold"
            >
              {rescheduleSubmitting ? 'Saving...' : 'Save New Slot'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
