import { useEffect, useState } from 'react';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import Modal from '../../components/Modal';
import api from '../../services/api';
import { formatDoctorName } from '../../utils/formatters';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function parseSchedule(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

export default function DoctorSchedule({ isOpen, onClose, doctor, onSaved }) {
  const [schedule, setSchedule] = useState({});
  const [newSlot, setNewSlot] = useState({ day: 'Monday', range: '09:00-13:00' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [slotError, setSlotError] = useState('');

  useEffect(() => {
    if (doctor) {
      setSchedule(parseSchedule(doctor.schedule_json));
    }
    setError('');
    setSlotError('');
  }, [doctor, isOpen]);

  const handleAddSlot = () => {
    const range = newSlot.range.trim();
    if (!range) {
      setSlotError('Time slot range is required (e.g., 09:00-13:00)');
      return;
    }
    if (!/^\d{2}:\d{2}\s*-\s*\d{2}:\d{2}$/.test(range)) {
      setSlotError('Use HH:MM-HH:MM format (e.g., 09:00-13:00)');
      return;
    }
    setSlotError('');
    setSchedule((prev) => {
      const existing = prev[newSlot.day] || [];
      if (existing.includes(range)) return prev;
      return {
        ...prev,
        [newSlot.day]: [...existing, range],
      };
    });
  };

  const handleRemoveSlot = (day, idx) => {
    setSchedule((prev) => {
      const updatedDay = (prev[day] || []).filter((_, i) => i !== idx);
      const next = { ...prev };
      if (updatedDay.length === 0) {
        delete next[day];
      } else {
        next[day] = updatedDay;
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!doctor) return;
    setSaving(true);
    setError('');
    try {
      await api.put(`/doctors/${doctor.doctor_id}/schedule`, {
        schedule_json: schedule,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update schedule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={doctor ? `Weekly Schedule — ${formatDoctorName(doctor)}` : 'Doctor Schedule'}
      maxWidth="max-w-2xl"
    >
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
          <select
            value={newSlot.day}
            onChange={(e) => setNewSlot((prev) => ({ ...prev, day: e.target.value }))}
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <div className="flex-1">
            <input
              type="text"
              value={newSlot.range}
              onChange={(e) => {
                setNewSlot((prev) => ({ ...prev, range: e.target.value }));
                setSlotError('');
              }}
              placeholder="e.g. 09:00-13:00"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
            />
            {slotError && <p className="mt-1 text-xs text-rose-600">{slotError}</p>}
          </div>
          <button
            type="button"
            onClick={handleAddSlot}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>Add Slot</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {DAYS.map((day) => {
            const slots = schedule[day] || [];
            return (
              <div key={day} className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-slate-800 w-28 shrink-0">{day}</span>
                <div className="flex-1 flex flex-wrap gap-2">
                  {slots.length === 0 ? (
                    <span className="text-xs text-slate-400">Unavailable</span>
                  ) : (
                    slots.map((slot, idx) => (
                      <span
                        key={slot}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-xs font-medium"
                      >
                        <span>{slot}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSlot(day, idx)}
                          className="text-sky-500 hover:text-rose-600"
                          aria-label={`Remove ${slot}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold"
          >
            {saving ? 'Saving...' : 'Save Schedule'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
