const { pool } = require('../config/db');
const { asyncHandler, createHttpError } = require('../utils/asyncHandler');
const { buildUpdateFields } = require('../utils/dbHelpers');
const {
  assertEnum,
  assertPositiveInt,
  assertPositiveNumber,
  assertRequired,
} = require('../utils/validators');

const VALID_LAB_STATUSES = ['Requested', 'Sample Collected', 'Completed'];

const getAllLabTests = asyncHandler(async (req, res) => {
  const { status, patient_id, doctor_id, search = '' } = req.query;
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('lt.status = ?');
    params.push(status);
  }
  if (patient_id) {
    conditions.push('lt.patient_id = ?');
    params.push(patient_id);
  }
  if (doctor_id) {
    conditions.push('lt.doctor_id = ?');
    params.push(doctor_id);
  }
  if (search.trim()) {
    const term = `%${search.trim()}%`;
    conditions.push('(p.full_name LIKE ? OR lt.test_name LIKE ?)');
    params.push(term, term);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT lt.*, p.full_name AS patient_name, p.phone AS patient_phone,
            COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name, d.specialization
     FROM lab_tests lt
     INNER JOIN patients p ON lt.patient_id = p.patient_id
     INNER JOIN doctors d ON lt.doctor_id = d.doctor_id
     INNER JOIN users u ON d.user_id = u.user_id
     ${whereClause}
     ORDER BY lt.created_at DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

const getLabTestById = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT lt.*, p.full_name AS patient_name, COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name
     FROM lab_tests lt
     INNER JOIN patients p ON lt.patient_id = p.patient_id
     INNER JOIN doctors d ON lt.doctor_id = d.doctor_id
     INNER JOIN users u ON d.user_id = u.user_id
     WHERE lt.test_id = ?
     LIMIT 1`,
    [req.params.id]
  );

  if (rows.length === 0) {
    throw createHttpError(404, 'Lab test not found.');
  }
  res.json({ success: true, data: rows[0] });
});

const requestLabTest = asyncHandler(async (req, res) => {
  const { patient_id, doctor_id, test_name, test_charge = 0 } = req.body;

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
  assertRequired(test_name, 'Test name');
  assertPositiveNumber(test_charge, 'Test charge');

  const [result] = await pool.query(
    `INSERT INTO lab_tests (patient_id, doctor_id, test_name, test_charge, status)
     VALUES (?, ?, ?, ?, 'Requested')`,
    [patient_id, resolvedDoctorId, test_name.trim(), test_charge]
  );

  const [created] = await pool.query('SELECT * FROM lab_tests WHERE test_id = ?', [
    result.insertId,
  ]);
  req.auditAction = `REQUEST_LAB_TEST #${result.insertId} (${test_name})`;

  res.status(201).json({ success: true, data: created[0] });
});

const collectSample = asyncHandler(async (req, res) => {
  const { sample_collected_at } = req.body;
  const [result] = await pool.query(
    `UPDATE lab_tests
     SET status = 'Sample Collected',
         sample_collected_at = COALESCE(?, NOW())
     WHERE test_id = ?`,
    [sample_collected_at || null, req.params.id]
  );

  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Lab test not found.');
  }

  const [updated] = await pool.query('SELECT * FROM lab_tests WHERE test_id = ?', [req.params.id]);
  req.auditAction = `LAB_SAMPLE_COLLECTED #${req.params.id}`;

  res.json({ success: true, data: updated[0] });
});

const submitLabResult = asyncHandler(async (req, res) => {
  const { result_data, test_charge } = req.body;
  assertRequired(result_data, 'Test result findings');
  if (test_charge !== undefined && test_charge !== null) {
    assertPositiveNumber(test_charge, 'Final test charge');
  }

  const [result] = await pool.query(
    `UPDATE lab_tests
     SET result_data = ?,
         test_charge = COALESCE(?, test_charge),
         sample_collected_at = COALESCE(sample_collected_at, NOW()),
         status = 'Completed'
     WHERE test_id = ?`,
    [result_data, test_charge !== undefined ? test_charge : null, req.params.id]
  );

  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Lab test not found.');
  }

  const [updated] = await pool.query('SELECT * FROM lab_tests WHERE test_id = ?', [req.params.id]);
  req.auditAction = `LAB_RESULT_COMPLETED #${req.params.id}`;

  res.json({ success: true, data: updated[0] });
});

const updateLabTest = asyncHandler(async (req, res) => {
  if (req.body.test_name !== undefined) assertRequired(req.body.test_name, 'Test name');
  if (req.body.test_charge !== undefined) assertPositiveNumber(req.body.test_charge, 'Test charge');
  if (req.body.status !== undefined) assertEnum(req.body.status, VALID_LAB_STATUSES, 'lab status');

  const built = buildUpdateFields(req.body, [
    'test_name',
    'sample_collected_at',
    'result_data',
    'test_charge',
    'status',
  ]);
  if (!built) {
    throw createHttpError(400, 'No valid lab test fields provided.');
  }

  const [result] = await pool.query(
    `UPDATE lab_tests SET ${built.clause} WHERE test_id = ?`,
    [...built.values, req.params.id]
  );
  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Lab test not found.');
  }

  const [updated] = await pool.query('SELECT * FROM lab_tests WHERE test_id = ?', [req.params.id]);
  req.auditAction = `UPDATE_LAB_TEST #${req.params.id}`;

  res.json({ success: true, data: updated[0] });
});

const deleteLabTest = asyncHandler(async (req, res) => {
  const [result] = await pool.query('DELETE FROM lab_tests WHERE test_id = ?', [req.params.id]);
  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Lab test not found.');
  }
  req.auditAction = `DELETE_LAB_TEST #${req.params.id}`;
  res.json({ success: true, message: 'Lab test deleted successfully.' });
});

module.exports = {
  getAllLabTests,
  getLabTestById,
  requestLabTest,
  collectSample,
  submitLabResult,
  updateLabTest,
  deleteLabTest,
};
