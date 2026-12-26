const { pool } = require('../config/db');
const { asyncHandler, createHttpError } = require('../utils/asyncHandler');
const { buildUpdateFields } = require('../utils/dbHelpers');
const {
  assertEnum,
  assertPositiveInt,
  assertRequired,
  assertTodayOrFutureDate,
} = require('../utils/validators');

const VALID_APPOINTMENT_STATUSES = ['Scheduled', 'Completed', 'Cancelled', 'Rescheduled'];

async function ensureSlotAvailable(doctorId, appointmentDate, timeSlot, excludeAppointmentId = null) {
  const params = [doctorId, appointmentDate, timeSlot];
  let excludeSql = '';
  if (excludeAppointmentId) {
    excludeSql = 'AND appointment_id != ?';
    params.push(excludeAppointmentId);
  }

  const [conflicts] = await pool.query(
    `SELECT appointment_id FROM appointments
     WHERE doctor_id = ?
       AND appointment_date = ?
       AND time_slot = ?
       AND status IN ('Scheduled', 'Rescheduled')
       ${excludeSql}
     LIMIT 1`,
    params
  );

  if (conflicts.length > 0) {
    throw createHttpError(409, 'This doctor already has an appointment booked for that time slot.');
  }
}

/**
 * GET /api/appointments
 * Lists appointments with optional filters: doctor_id, patient_id, date, start_date, end_date, status.
 */
const getAllAppointments = asyncHandler(async (req, res) => {
  const { doctor_id, patient_id, date, start_date, end_date, status } = req.query;
  const conditions = [];
  const params = [];

  if (doctor_id) {
    conditions.push('ap.doctor_id = ?');
    params.push(doctor_id);
  }
  if (patient_id) {
    conditions.push('ap.patient_id = ?');
    params.push(patient_id);
  }
  if (date) {
    conditions.push('ap.appointment_date = ?');
    params.push(date);
  }
  if (start_date) {
    conditions.push('ap.appointment_date >= ?');
    params.push(start_date);
  }
  if (end_date) {
    conditions.push('ap.appointment_date <= ?');
    params.push(end_date);
  }
  if (status) {
    conditions.push('ap.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT ap.*,
            p.full_name AS patient_name, p.phone AS patient_phone,
            COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name, d.specialization, d.consultation_fee,
            dept.name AS department_name
     FROM appointments ap
     INNER JOIN patients p ON ap.patient_id = p.patient_id
     INNER JOIN doctors d ON ap.doctor_id = d.doctor_id
     INNER JOIN users u ON d.user_id = u.user_id
     INNER JOIN departments dept ON d.department_id = dept.department_id
     ${whereClause}
     ORDER BY ap.appointment_date DESC, ap.time_slot ASC`,
    params
  );

  res.json({ success: true, data: rows });
});

const getAppointmentById = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT ap.*,
            p.full_name AS patient_name, p.phone AS patient_phone,
            COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name, d.specialization, d.consultation_fee,
            dept.name AS department_name
     FROM appointments ap
     INNER JOIN patients p ON ap.patient_id = p.patient_id
     INNER JOIN doctors d ON ap.doctor_id = d.doctor_id
     INNER JOIN users u ON d.user_id = u.user_id
     INNER JOIN departments dept ON d.department_id = dept.department_id
     WHERE ap.appointment_id = ?
     LIMIT 1`,
    [req.params.id]
  );

  if (rows.length === 0) {
    throw createHttpError(404, 'Appointment not found.');
  }

  res.json({ success: true, data: rows[0] });
});

const createAppointment = asyncHandler(async (req, res) => {
  const { patient_id, doctor_id, appointment_date, time_slot, notes = null } = req.body;
  assertPositiveInt(patient_id, 'patient_id');
  assertPositiveInt(doctor_id, 'doctor_id');
  assertTodayOrFutureDate(appointment_date, 'Appointment date');
  assertRequired(time_slot, 'Time slot');

  await ensureSlotAvailable(doctor_id, appointment_date, time_slot);

  const [result] = await pool.query(
    `INSERT INTO appointments (patient_id, doctor_id, appointment_date, time_slot, status, notes)
     VALUES (?, ?, ?, ?, 'Scheduled', ?)`,
    [patient_id, doctor_id, appointment_date, time_slot, notes]
  );

  const [rows] = await pool.query('SELECT * FROM appointments WHERE appointment_id = ?', [
    result.insertId,
  ]);
  req.auditAction = `BOOK_APPOINTMENT #${result.insertId}`;

  res.status(201).json({ success: true, data: rows[0] });
});

const updateAppointment = asyncHandler(async (req, res) => {
  const appointmentId = req.params.id;
  if (req.body.patient_id !== undefined) assertPositiveInt(req.body.patient_id, 'patient_id');
  if (req.body.doctor_id !== undefined) assertPositiveInt(req.body.doctor_id, 'doctor_id');
  if (req.body.appointment_date !== undefined) {
    assertTodayOrFutureDate(req.body.appointment_date, 'Appointment date');
  }
  if (req.body.time_slot !== undefined) assertRequired(req.body.time_slot, 'Time slot');
  if (req.body.status !== undefined) {
    assertEnum(req.body.status, VALID_APPOINTMENT_STATUSES, 'appointment status');
  }

  const [existingRows] = await pool.query(
    'SELECT * FROM appointments WHERE appointment_id = ? LIMIT 1',
    [appointmentId]
  );
  if (existingRows.length === 0) {
    throw createHttpError(404, 'Appointment not found.');
  }

  const existing = existingRows[0];
  const nextDoctorId = req.body.doctor_id || existing.doctor_id;
  const nextDate = req.body.appointment_date || existing.appointment_date;
  const nextSlot = req.body.time_slot || existing.time_slot;
  const nextStatus = req.body.status || existing.status;

  if (['Scheduled', 'Rescheduled'].includes(nextStatus)) {
    await ensureSlotAvailable(nextDoctorId, nextDate, nextSlot, appointmentId);
  }

  const built = buildUpdateFields(req.body, [
    'patient_id',
    'doctor_id',
    'appointment_date',
    'time_slot',
    'status',
    'notes',
  ]);
  if (!built) {
    throw createHttpError(400, 'No valid appointment fields provided.');
  }

  await pool.query(`UPDATE appointments SET ${built.clause} WHERE appointment_id = ?`, [
    ...built.values,
    appointmentId,
  ]);

  const [updated] = await pool.query('SELECT * FROM appointments WHERE appointment_id = ?', [
    appointmentId,
  ]);
  req.auditAction = `UPDATE_APPOINTMENT #${appointmentId}`;

  res.json({ success: true, data: updated[0] });
});

const rescheduleAppointment = asyncHandler(async (req, res) => {
  const appointmentId = req.params.id;
  const { appointment_date, time_slot, notes } = req.body;

  assertTodayOrFutureDate(appointment_date, 'Appointment date');
  assertRequired(time_slot, 'Time slot');

  const [existingRows] = await pool.query(
    'SELECT * FROM appointments WHERE appointment_id = ? LIMIT 1',
    [appointmentId]
  );
  if (existingRows.length === 0) {
    throw createHttpError(404, 'Appointment not found.');
  }

  await ensureSlotAvailable(existingRows[0].doctor_id, appointment_date, time_slot, appointmentId);

  await pool.query(
    `UPDATE appointments
     SET appointment_date = ?, time_slot = ?, status = 'Rescheduled', notes = COALESCE(?, notes)
     WHERE appointment_id = ?`,
    [appointment_date, time_slot, notes || null, appointmentId]
  );

  const [updated] = await pool.query('SELECT * FROM appointments WHERE appointment_id = ?', [
    appointmentId,
  ]);
  req.auditAction = `RESCHEDULE_APPOINTMENT #${appointmentId}`;

  res.json({ success: true, data: updated[0] });
});

const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const { status, notes } = req.body;
  const allowedStatuses = ['Scheduled', 'Completed', 'Cancelled', 'Rescheduled'];
  if (!allowedStatuses.includes(status)) {
    throw createHttpError(400, `Invalid status. Allowed: ${allowedStatuses.join(', ')}.`);
  }

  const [result] = await pool.query(
    'UPDATE appointments SET status = ?, notes = COALESCE(?, notes) WHERE appointment_id = ?',
    [status, notes || null, req.params.id]
  );
  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Appointment not found.');
  }

  const [updated] = await pool.query('SELECT * FROM appointments WHERE appointment_id = ?', [
    req.params.id,
  ]);
  req.auditAction = `APPOINTMENT_STATUS_${status.toUpperCase()} #${req.params.id}`;

  res.json({ success: true, data: updated[0] });
});

const deleteAppointment = asyncHandler(async (req, res) => {
  const [result] = await pool.query('DELETE FROM appointments WHERE appointment_id = ?', [
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Appointment not found.');
  }
  req.auditAction = `DELETE_APPOINTMENT #${req.params.id}`;
  res.json({ success: true, message: 'Appointment deleted successfully.' });
});

module.exports = {
  getAllAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  rescheduleAppointment,
  updateAppointmentStatus,
  deleteAppointment,
};
