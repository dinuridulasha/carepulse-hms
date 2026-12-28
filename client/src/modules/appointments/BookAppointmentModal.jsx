import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Hash } from 'lucide-react';
import Modal from '../../components/Modal';
import api from '../../services/api';
import { formatCurrency, formatDoctorName } from '../../utils/formatters';
import { isRequired, validateFields } from '../../utils/validators';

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

export default function BookAppointmentModal({ isOpen, onClose, onBooked, defaultDate = '' }) {
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [form, setForm] = useState({
    patient_id: '',
    doctor_id: '',
    appointment_date: '',
    time_slot: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [queueInfo, setQueueInfo] = useState(null);
  const [loadingQueue, setLoadingQueue] = useState(false);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => String(d.doctor_id) === String(form.doctor_id)) || null,
    [doctors, form.doctor_id]
  );

  const upcomingSessions = useMemo(() => {
    if (!selectedDoctor) return [];
    return generateUpcomingSessions(selectedDoctor.schedule_json, SESSION_HORIZON_DAYS);
  }, [selectedDoctor]);

  const hasNoSessions = Boolean(selectedDoctor && upcomingSessions.length === 0);

  const selectedSessionKey = useMemo(() => {
    if (!form.appointment_date || !form.time_slot) return '';
    return `${form.appointment_date}|${form.time_slot}`;
  }, [form.appointment_date, form.time_slot]);

  useEffect(() => {
    if (upcomingSessions.length === 0) {
      setForm((prev) =>
        prev.appointment_date === '' && prev.time_slot === ''
          ? prev
          : { ...prev, appointment_date: '', time_slot: '' }
      );
      return;
    }

    const currentKey = `${form.appointment_date}|${form.time_slot}`;
    const alreadyValid = upcomingSessions.some((s) => s.key === currentKey);
    if (!alreadyValid) {
      const preferred =
        (defaultDate && upcomingSessions.find((s) => s.appointment_date === defaultDate)) ||
        upcomingSessions[0];
      setForm((prev) => ({
        ...prev,
        appointment_date: preferred.appointment_date,
        time_slot: preferred.time_slot,
      }));
      setFieldErrors((prev) => (prev.session ? { ...prev, session: '' } : prev));
    }
  }, [upcomingSessions, defaultDate, form.appointment_date, form.time_slot]);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setFieldErrors({});

    Promise.all([api.get('/patients'), api.get('/doctors')])
      .then(([patRes, docRes]) => {
        const patList = patRes.data.data || [];
        const docList = docRes.data.data || [];
        setPatients(patList);
        setDoctors(docList);
        setForm((prev) => ({
          ...prev,
          patient_id: prev.patient_id || String(patList[0]?.patient_id || ''),
          doctor_id: prev.doctor_id || String(docList[0]?.doctor_id || ''),
        }));
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load patients and doctors.');
      });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !form.doctor_id || !form.appointment_date || !form.time_slot || hasNoSessions) {
      setQueueInfo(null);
      return;
    }

    let active = true;
    setLoadingQueue(true);
    api
      .get('/appointments/next-queue', {
        params: {
          doctor_id: form.doctor_id,
          appointment_date: form.appointment_date,
          time_slot: form.time_slot,
        },
      })
      .then(({ data }) => {
        if (active) setQueueInfo(data?.data || null);
      })
      .catch(() => {
        if (active) setQueueInfo(null);
      })
      .finally(() => {
        if (active) setLoadingQueue(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, form.doctor_id, form.appointment_date, form.time_slot, hasNoSessions]);

  const handleSessionChange = (sessionKey) => {
    const chosen = upcomingSessions.find((s) => s.key === sessionKey);
    setForm((prev) => ({
      ...prev,
      appointment_date: chosen ? chosen.appointment_date : '',
      time_slot: chosen ? chosen.time_slot : '',
    }));
    setFieldErrors((prev) => ({ ...prev, session: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { errors, isValid } = validateFields({
      patient_id: isRequired(form.patient_id, 'Patient is required'),
      doctor_id: isRequired(form.doctor_id, 'Doctor is required'),
      session: hasNoSessions
        ? 'No upcoming sessions available for this doctor.'
        : isRequired(selectedSessionKey, 'Please select an available session'),
    });
    setFieldErrors(errors);
    if (!isValid || hasNoSessions || !form.appointment_date || !form.time_slot) return;

    setError('');
    setSubmitting(true);
    try {
      await api.post('/appointments', {
        patient_id: Number(form.patient_id),
        doctor_id: Number(form.doctor_id),
        appointment_date: form.appointment_date,
        time_slot: form.time_slot,
        notes: form.notes.trim() || null,
      });
      onBooked();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to book appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Book New Appointment">
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Patient *</label>
          <select
            required
            value={form.patient_id}
            onChange={(e) => {
              setForm((p) => ({ ...p, patient_id: e.target.value }));
              setFieldErrors((p) => ({ ...p, patient_id: '' }));
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="">Select patient...</option>
            {patients.map((p) => (
              <option key={p.patient_id} value={p.patient_id}>
                #{p.patient_id} — {p.full_name} ({p.phone})
              </option>
            ))}
          </select>
          {fieldErrors.patient_id && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.patient_id}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Doctor *</label>
          <select
            required
            value={form.doctor_id}
            onChange={(e) => {
              setForm((p) => ({ ...p, doctor_id: e.target.value }));
              setFieldErrors((p) => ({ ...p, doctor_id: '', session: '' }));
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="">Select doctor...</option>
            {doctors.map((d) => (
              <option key={d.doctor_id} value={d.doctor_id}>
                {formatDoctorName(d)} — {d.department_name} ({formatCurrency(d.consultation_fee)})
              </option>
            ))}
          </select>
          {fieldErrors.doctor_id && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.doctor_id}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Available Session (Date &amp; Time) *
          </label>
          <select
            required
            disabled={!selectedDoctor || hasNoSessions}
            value={selectedSessionKey}
            onChange={(e) => handleSessionChange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
          >
            {!selectedDoctor ? (
              <option value="">Select a doctor first...</option>
            ) : hasNoSessions ? (
              <option value="">No upcoming sessions available</option>
            ) : (
              upcomingSessions.map((session) => (
                <option key={session.key} value={session.key}>
                  {session.label}
                </option>
              ))
            )}
          </select>
          {hasNoSessions ? (
            <p className="mt-1 text-xs text-rose-600">
              No upcoming sessions available for this doctor.
            </p>
          ) : (
            <>
              {fieldErrors.session && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.session}</p>
              )}
              {selectedDoctor && selectedSessionKey && (
                <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-xs font-semibold text-teal-800 dark:text-teal-200">
                  <Hash className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  {loadingQueue ? (
                    <span>Checking session queue...</span>
                  ) : (
                    <span>
                      Booked: {queueInfo?.booked_count ?? 0} | Appointment No: #
                      {queueInfo?.next_queue ?? 1}
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Clinical Notes</label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Reason for visit or chief complaint..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || hasNoSessions}
            className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold"
          >
            {submitting ? 'Booking...' : 'Book Appointment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
