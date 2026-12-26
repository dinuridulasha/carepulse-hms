const { pool } = require('../config/db');
const { asyncHandler, createHttpError } = require('../utils/asyncHandler');
const { buildUpdateFields } = require('../utils/dbHelpers');
const { assertPositiveInt, assertRequired } = require('../utils/validators');

const getAllRecords = asyncHandler(async (req, res) => {
  const { patient_id, doctor_id, search = '' } = req.query;
  const conditions = [];
  const params = [];

  if (patient_id) {
    conditions.push('mr.patient_id = ?');
    params.push(patient_id);
  }
  if (doctor_id) {
    conditions.push('mr.doctor_id = ?');
    params.push(doctor_id);
  }
  if (search.trim()) {
    const term = `%${search.trim()}%`;
    conditions.push('(p.full_name LIKE ? OR mr.diagnosis LIKE ?)');
    params.push(term, term);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT mr.*, p.full_name AS patient_name, COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name, d.specialization
     FROM medical_records mr
     INNER JOIN patients p ON mr.patient_id = p.patient_id
     INNER JOIN doctors d ON mr.doctor_id = d.doctor_id
     INNER JOIN users u ON d.user_id = u.user_id
     ${whereClause}
     ORDER BY mr.created_at DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

const getRecordsByPatient = asyncHandler(async (req, res) => {
  const { patientId } = req.params;
  const [patients] = await pool.query('SELECT * FROM patients WHERE patient_id = ? LIMIT 1', [
    patientId,
  ]);
  if (patients.length === 0) {
    throw createHttpError(404, 'Patient not found.');
  }

  const [[records], [labTests]] = await Promise.all([
    pool.query(
      `SELECT mr.*, COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name, d.specialization, dept.name AS department_name
       FROM medical_records mr
       INNER JOIN doctors d ON mr.doctor_id = d.doctor_id
       INNER JOIN users u ON d.user_id = u.user_id
       INNER JOIN departments dept ON d.department_id = dept.department_id
       WHERE mr.patient_id = ?
       ORDER BY mr.created_at DESC`,
      [patientId]
    ),
    pool.query(
      `SELECT lt.*, COALESCE(NULLIF(d.full_name, ''), u.username) AS ordered_by_doctor
       FROM lab_tests lt
       INNER JOIN doctors d ON lt.doctor_id = d.doctor_id
       INNER JOIN users u ON d.user_id = u.user_id
       WHERE lt.patient_id = ?
       ORDER BY lt.created_at DESC`,
      [patientId]
    ),
  ]);

  res.json({
    success: true,
    data: {
      patient: patients[0],
      records,
      lab_tests: labTests,
    },
  });
});

const getRecordById = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT mr.*, p.full_name AS patient_name, COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name, d.specialization
     FROM medical_records mr
     INNER JOIN patients p ON mr.patient_id = p.patient_id
     INNER JOIN doctors d ON mr.doctor_id = d.doctor_id
     INNER JOIN users u ON d.user_id = u.user_id
     WHERE mr.record_id = ?
     LIMIT 1`,
    [req.params.id]
  );

  if (rows.length === 0) {
    throw createHttpError(404, 'Medical record not found.');
  }

  res.json({ success: true, data: rows[0] });
});

const createMedicalRecord = asyncHandler(async (req, res) => {
  const {
    patient_id,
    doctor_id,
    appointment_id = null,
    diagnosis,
    prescriptions_json = null,
    treatment_history = null,
    attachment_url = null,
  } = req.body;

  let resolvedDoctorId = doctor_id ? Number(doctor_id) : null;
  if (!resolvedDoctorId) {
    const [docRows] = await pool.query(
      'SELECT doctor_id FROM doctors WHERE user_id = ? LIMIT 1',
      [req.user.user_id]
    );
    if (docRows.length > 0) {
      resolvedDoctorId = docRows[0].doctor_id;
    }
  }

  assertPositiveInt(patient_id, 'patient_id');
  assertPositiveInt(resolvedDoctorId, 'doctor_id');
  const resolvedDiagnosis = assertRequired(diagnosis, 'Diagnosis');
  const resolvedAttachmentUrl = req.file ? `/uploads/${req.file.filename}` : attachment_url;

  if (Array.isArray(prescriptions_json)) {
    for (const rx of prescriptions_json) {
      if (!rx.medicine_id) {
        throw createHttpError(400, 'Each prescription item must reference a valid medicine.');
      }
      assertPositiveInt(rx.quantity, 'Prescription quantity');
    }
  }

  const serializedPrescriptions =
    prescriptions_json && typeof prescriptions_json !== 'string'
      ? JSON.stringify(prescriptions_json)
      : prescriptions_json;

  // Single atomic insert for the complete medical record
  const [result] = await pool.query(
    `INSERT INTO medical_records
      (patient_id, doctor_id, appointment_id, diagnosis, prescriptions_json, treatment_history, attachment_url)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      patient_id,
      resolvedDoctorId,
      appointment_id,
      resolvedDiagnosis,
      serializedPrescriptions,
      treatment_history,
      resolvedAttachmentUrl,
    ]
  );

  const [created] = await pool.query('SELECT * FROM medical_records WHERE record_id = ?', [
    result.insertId,
  ]);
  req.auditAction = `CREATE_EMR #${result.insertId} (Patient #${patient_id})`;

  res.status(201).json({ success: true, data: created[0] });
});

const updateMedicalRecord = asyncHandler(async (req, res) => {
  const built = buildUpdateFields(
    req.body,
    ['appointment_id', 'diagnosis', 'prescriptions_json', 'treatment_history', 'attachment_url'],
    ['prescriptions_json']
  );

  if (!built) {
    throw createHttpError(400, 'No valid EMR fields provided for update.');
  }

  const [result] = await pool.query(
    `UPDATE medical_records SET ${built.clause} WHERE record_id = ?`,
    [...built.values, req.params.id]
  );
  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Medical record not found.');
  }

  const [updated] = await pool.query('SELECT * FROM medical_records WHERE record_id = ?', [
    req.params.id,
  ]);
  req.auditAction = `UPDATE_EMR #${req.params.id}`;

  res.json({ success: true, data: updated[0] });
});

const deleteMedicalRecord = asyncHandler(async (req, res) => {
  const [result] = await pool.query('DELETE FROM medical_records WHERE record_id = ?', [
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Medical record not found.');
  }
  req.auditAction = `DELETE_EMR #${req.params.id}`;
  res.json({ success: true, message: 'Medical record deleted successfully.' });
});

module.exports = {
  getAllRecords,
  getRecordsByPatient,
  getRecordById,
  createMedicalRecord,
  updateMedicalRecord,
  deleteMedicalRecord,
};
