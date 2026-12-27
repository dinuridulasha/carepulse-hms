import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import Modal from '../../components/Modal';
import api from '../../services/api';
import {
  isPastOrTodayDate,
  isRequired,
  validateFields,
} from '../../utils/validators';

const INITIAL_FORM = {
  full_name: '',
  dob: '',
  gender: 'Male',
  nationality: 'Sri Lankan',
  phone: '',
  address: '',
  blood_group: '',
  emergency_contact: '',
  patient_type: 'Outpatient',
};

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const NATIONALITIES = [
  'Sri Lankan',
  'Indian',
  'Maldivian',
  'British',
  'Australian',
  'American',
  'Other',
];

export default function AddPatientModal({ isOpen, onClose, patient = null, onSaved }) {
  const isEditing = Boolean(patient?.patient_id);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (patient) {
      setForm({
        full_name: patient.full_name || '',
        dob: patient.dob ? String(patient.dob).slice(0, 10) : '',
        gender: patient.gender || 'Male',
        nationality: patient.nationality || '',
        phone: patient.phone || '',
        address: patient.address || '',
        blood_group: patient.blood_group || '',
        emergency_contact: patient.emergency_contact || '',
        patient_type: patient.patient_type || 'Outpatient',
      });
    } else {
      setForm(INITIAL_FORM);
    }
    setError('');
    setFieldErrors({});
  }, [patient, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'phone' || name === 'emergency_contact') {
      const digitsOnly = value.replace(/\D/g, '').slice(0, 10);
      setForm((prev) => ({ ...prev, [name]: digitsOnly }));
      setFieldErrors((prev) => ({
        ...prev,
        [name]:
          digitsOnly.length > 0 && digitsOnly.length < 10
            ? name === 'phone'
              ? 'Phone number must be exactly 10 digits'
              : 'Emergency contact must be exactly 10 digits'
            : '',
      }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { errors, isValid } = validateFields({
      full_name: isRequired(form.full_name, 'Full name is required'),
      dob: isPastOrTodayDate(form.dob, 'Date of birth cannot be in the future'),
      gender: isRequired(form.gender, 'Gender is required'),
      phone: /^\d{10}$/.test(form.phone)
        ? ''
        : 'Phone number must be exactly 10 digits',
      blood_group: isRequired(form.blood_group, 'Blood group is required'),
      emergency_contact: /^\d{10}$/.test(form.emergency_contact)
        ? ''
        : 'Emergency contact must be exactly 10 digits',
    });
    setFieldErrors(errors);
    if (!isValid) return;

    setError('');
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        nationality: form.nationality ? form.nationality.trim() : null,
        blood_group: form.blood_group || null,
        address: form.address || null,
        emergency_contact: form.emergency_contact || null,
      };
      if (isEditing) {
        await api.put(`/patients/${patient.patient_id}`, payload);
      } else {
        await api.post('/patients', payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save patient details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Patient #${patient.patient_id}` : 'Register New Patient'}
      maxWidth="max-w-2xl"
    >
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              name="full_name"
              required
              value={form.full_name}
              onChange={handleChange}
              placeholder="Patient full name"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {fieldErrors.full_name && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.full_name}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth *</label>
            <input
              type="date"
              name="dob"
              required
              value={form.dob}
              onChange={handleChange}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {fieldErrors.dob && <p className="mt-1 text-xs text-rose-600">{fieldErrors.dob}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Gender *</label>
            <select
              name="gender"
              value={form.gender}
              onChange={handleChange}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
            {fieldErrors.gender && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.gender}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
            <input
              type="text"
              name="phone"
              inputMode="numeric"
              maxLength={10}
              required
              value={form.phone}
              onChange={handleChange}
              placeholder="0771234567"
              className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                fieldErrors.phone ? 'border-red-500' : 'border-slate-200'
              }`}
            />
            {fieldErrors.phone && (
              <p className="text-xs text-red-500 mt-1">{fieldErrors.phone}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Blood Group *</label>
            <select
              name="blood_group"
              value={form.blood_group}
              onChange={handleChange}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg || 'none'} value={bg}>
                  {bg || 'Select blood group'}
                </option>
              ))}
            </select>
            {fieldErrors.blood_group && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.blood_group}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Patient Type *</label>
            <select
              name="patient_type"
              value={form.patient_type}
              onChange={handleChange}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="Outpatient">Outpatient</option>
              <option value="Inpatient">Inpatient</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact *</label>
          <input
            type="text"
            name="emergency_contact"
            inputMode="numeric"
            maxLength={10}
            value={form.emergency_contact}
            onChange={handleChange}
            placeholder="0771234567"
            className={`w-full px-3.5 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${
              fieldErrors.emergency_contact ? 'border-red-500' : 'border-slate-200'
            }`}
          />
          {fieldErrors.emergency_contact && (
            <p className="text-xs text-red-500 mt-1">{fieldErrors.emergency_contact}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Nationality <span className="text-slate-400 font-normal">(Optional)</span>
          </label>
          <select
            name="nationality"
            value={form.nationality}
            onChange={handleChange}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="">Not specified</option>
            {NATIONALITIES.map((nat) => (
              <option key={nat} value={nat}>
                {nat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
          <textarea
            name="address"
            rows={2}
            value={form.address}
            onChange={handleChange}
            placeholder="Street, city, postal code"
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-semibold transition"
          >
            {submitting ? 'Saving...' : isEditing ? 'Update Patient' : 'Register Patient'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
