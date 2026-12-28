const { pool } = require('../config/db');
const { asyncHandler, createHttpError } = require('../utils/asyncHandler');
const { withTransaction } = require('../utils/dbHelpers');
const {
  assertNonNegativeNumber,
  assertPositiveInt,
  assertRequired,
  assertValidDate,
} = require('../utils/validators');

const ADMISSION_SELECT_SQL = `
  SELECT a.*,
         p.full_name AS patient_name, p.phone AS patient_phone, p.patient_type,
         COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name,
         d.specialization, dept.name AS department_name
  FROM admissions a
  INNER JOIN patients p ON a.patient_id = p.patient_id
  INNER JOIN doctors d ON a.doctor_id = d.doctor_id
  INNER JOIN users u ON d.user_id = u.user_id
  INNER JOIN departments dept ON d.department_id = dept.department_id
`;

/**
 * GET /api/admissions
 * Lists all inpatient admissions with optional status and search filters.
 */
const getAllAdmissions = asyncHandler(async (req, res) => {
  const { status, search = '' } = req.query;
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('a.status = ?');
    params.push(status);
  }
  if (search.trim()) {
    const term = `%${search.trim()}%`;
    const numericId = Number.isInteger(Number(search.trim())) ? Number(search.trim()) : -1;
    conditions.push(
      '(p.full_name LIKE ? OR d.full_name LIKE ? OR u.username LIKE ? OR a.ward_bed_no LIKE ? OR a.admission_id = ?)'
    );
    params.push(term, term, term, term, numericId);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `${ADMISSION_SELECT_SQL}
     ${whereClause}
     ORDER BY a.admit_date DESC, a.admission_id DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

/**
 * POST /api/admissions
 * Admits a patient to a ward/bed, sets status = 'Admitted', and updates
 * the patient's patient_type to 'Inpatient'.
 */
const createAdmission = asyncHandler(async (req, res) => {
  const { patient_id, doctor_id, ward_bed_no, admit_date, daily_charge = 5000 } = req.body;

  const resolvedPatientId = assertPositiveInt(patient_id, 'Patient');
  const resolvedDoctorId = assertPositiveInt(doctor_id, 'Attending doctor');
  const cleanWardBed = assertRequired(ward_bed_no, 'Ward / Bed number');
  const resolvedDailyCharge = assertNonNegativeNumber(daily_charge, 'Daily charge');

  let resolvedAdmitDate = null;
  if (admit_date !== undefined && admit_date !== null && String(admit_date).trim() !== '') {
    resolvedAdmitDate = `${assertValidDate(admit_date, 'Admit date')} 00:00:00`;
  }

  const created = await withTransaction(async (conn) => {
    const [patientRows] = await conn.query(
      'SELECT patient_id FROM patients WHERE patient_id = ? LIMIT 1',
      [resolvedPatientId]
    );
    if (patientRows.length === 0) {
      throw createHttpError(404, 'Patient not found.');
    }

    const [doctorRows] = await conn.query(
      'SELECT doctor_id FROM doctors WHERE doctor_id = ? LIMIT 1',
      [resolvedDoctorId]
    );
    if (doctorRows.length === 0) {
      throw createHttpError(404, 'Doctor not found.');
    }

    const [result] = await conn.query(
      resolvedAdmitDate
        ? `INSERT INTO admissions (patient_id, doctor_id, ward_bed_no, admit_date, status, daily_charge)
           VALUES (?, ?, ?, ?, 'Admitted', ?)`
        : `INSERT INTO admissions (patient_id, doctor_id, ward_bed_no, admit_date, status, daily_charge)
           VALUES (?, ?, ?, CURDATE(), 'Admitted', ?)`,
      resolvedAdmitDate
        ? [resolvedPatientId, resolvedDoctorId, cleanWardBed, resolvedAdmitDate, resolvedDailyCharge]
        : [resolvedPatientId, resolvedDoctorId, cleanWardBed, resolvedDailyCharge]
    );

    await conn.query("UPDATE patients SET patient_type = 'Inpatient' WHERE patient_id = ?", [
      resolvedPatientId,
    ]);

    const [rows] = await conn.query(
      `${ADMISSION_SELECT_SQL}
       WHERE a.admission_id = ?`,
      [result.insertId]
    );
    return rows[0];
  });

  req.auditAction = `ADMIT_PATIENT #${resolvedPatientId} (${cleanWardBed})`;
  res.status(201).json({ success: true, data: created });
});

/**
 * PATCH /api/admissions/:id/discharge
 * Marks an admission Discharged with discharge_date = CURDATE() and reverts
 * patient_type to 'Outpatient' if no other active admissions remain.
 */
const dischargeAdmission = asyncHandler(async (req, res) => {
  const admissionId = assertPositiveInt(req.params.id, 'Admission ID');

  const updated = await withTransaction(async (conn) => {
    const [existing] = await conn.query(
      'SELECT * FROM admissions WHERE admission_id = ? LIMIT 1',
      [admissionId]
    );
    if (existing.length === 0) {
      throw createHttpError(404, 'Admission record not found.');
    }

    await conn.query(
      "UPDATE admissions SET status = 'Discharged', discharge_date = CURDATE() WHERE admission_id = ?",
      [admissionId]
    );

    const [remainingActive] = await conn.query(
      "SELECT COUNT(*) AS cnt FROM admissions WHERE patient_id = ? AND status = 'Admitted'",
      [existing[0].patient_id]
    );
    if (Number(remainingActive[0]?.cnt || 0) === 0) {
      await conn.query("UPDATE patients SET patient_type = 'Outpatient' WHERE patient_id = ?", [
        existing[0].patient_id,
      ]);
    }

    const [rows] = await conn.query(
      `${ADMISSION_SELECT_SQL}
       WHERE a.admission_id = ?`,
      [admissionId]
    );
    return rows[0];
  });

  req.auditAction = `DISCHARGE_ADMISSION #${admissionId}`;
  res.json({ success: true, data: updated });
});

module.exports = {
  getAllAdmissions,
  createAdmission,
  dischargeAdmission,
};
