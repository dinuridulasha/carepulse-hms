const { pool, ensurePatientSchema } = require('../config/db');
const { asyncHandler, createHttpError } = require('../utils/asyncHandler');
const { withTransaction, buildUpdateFields } = require('../utils/dbHelpers');
const {
  assertEnum,
  assertNonNegativeNumber,
  assertPastOrTodayDate,
  assertPositiveInt,
  assertRequired,
  assertValidPhone,
} = require('../utils/validators');

const VALID_GENDERS = ['Male', 'Female', 'Other'];
const VALID_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const VALID_PATIENT_TYPES = ['Inpatient', 'Outpatient'];

const PATIENT_FIELDS = [
  'full_name',
  'dob',
  'gender',
  'nationality',
  'phone',
  'address',
  'blood_group',
  'emergency_contact',
  'patient_type',
];

/**
 * GET /api/patients
 * Lists and searches patients by name, phone, or numeric ID.
 */
const getAllPatients = asyncHandler(async (req, res) => {
  await ensurePatientSchema();
  const { search = '', patient_type } = req.query;
  const conditions = [];
  const params = [];

  if (search.trim()) {
    const term = `%${search.trim()}%`;
    const numericId = Number.isInteger(Number(search.trim())) ? Number(search.trim()) : -1;
    conditions.push('(p.full_name LIKE ? OR p.phone LIKE ? OR p.patient_id = ?)');
    params.push(term, term, numericId);
  }

  if (patient_type) {
    conditions.push('p.patient_type = ?');
    params.push(patient_type);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT p.*,
            (SELECT a.status FROM admissions a WHERE a.patient_id = p.patient_id ORDER BY a.admit_date DESC LIMIT 1) AS latest_admission_status
     FROM patients p
     ${whereClause}
     ORDER BY p.created_at DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

/**
 * GET /api/patients/:id
 * Fetches a single patient record.
 */
const getPatientById = asyncHandler(async (req, res) => {
  await ensurePatientSchema();
  const [rows] = await pool.query('SELECT * FROM patients WHERE patient_id = ? LIMIT 1', [
    req.params.id,
  ]);
  if (rows.length === 0) {
    throw createHttpError(404, 'Patient not found.');
  }
  res.json({ success: true, data: rows[0] });
});

/**
 * GET /api/patients/:id/history
 * Returns complete patient medical history across admissions, appointments,
 * EMR records, lab tests, and pharmacy sales.
 */
const getPatientHistory = asyncHandler(async (req, res) => {
  const patientId = req.params.id;
  const [patients] = await pool.query('SELECT * FROM patients WHERE patient_id = ? LIMIT 1', [
    patientId,
  ]);
  if (patients.length === 0) {
    throw createHttpError(404, 'Patient not found.');
  }

  const [[admissions], [appointments], [medicalRecords], [labTests], [pharmacySales], [bills]] =
    await Promise.all([
      pool.query(
        `SELECT a.*, COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name, d.specialization
         FROM admissions a
         INNER JOIN doctors d ON a.doctor_id = d.doctor_id
         INNER JOIN users u ON d.user_id = u.user_id
         WHERE a.patient_id = ?
         ORDER BY a.admit_date DESC`,
        [patientId]
      ),
      pool.query(
        `SELECT ap.*, COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name, d.specialization, dept.name AS department_name
         FROM appointments ap
         INNER JOIN doctors d ON ap.doctor_id = d.doctor_id
         INNER JOIN users u ON d.user_id = u.user_id
         INNER JOIN departments dept ON d.department_id = dept.department_id
         WHERE ap.patient_id = ?
         ORDER BY ap.appointment_date DESC, ap.time_slot DESC`,
        [patientId]
      ),
      pool.query(
        `SELECT mr.*, COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name, d.specialization
         FROM medical_records mr
         INNER JOIN doctors d ON mr.doctor_id = d.doctor_id
         INNER JOIN users u ON d.user_id = u.user_id
         WHERE mr.patient_id = ?
         ORDER BY mr.created_at DESC`,
        [patientId]
      ),
      pool.query(
        `SELECT lt.*, COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name
         FROM lab_tests lt
         INNER JOIN doctors d ON lt.doctor_id = d.doctor_id
         INNER JOIN users u ON d.user_id = u.user_id
         WHERE lt.patient_id = ?
         ORDER BY lt.created_at DESC`,
        [patientId]
      ),
      pool.query(
        `SELECT ps.*, pi.name AS medicine_name, pi.batch_no
         FROM pharmacy_sales ps
         INNER JOIN pharmacy_inventory pi ON ps.medicine_id = pi.medicine_id
         WHERE ps.patient_id = ?
         ORDER BY ps.sold_at DESC`,
        [patientId]
      ),
      pool.query(
        `SELECT * FROM billing WHERE patient_id = ? ORDER BY created_at DESC`,
        [patientId]
      ),
    ]);

  res.json({
    success: true,
    data: {
      patient: patients[0],
      admissions,
      appointments,
      medical_records: medicalRecords,
      lab_tests: labTests,
      pharmacy_sales: pharmacySales,
      billing: bills,
    },
  });
});

/**
 * POST /api/patients
 * Registers a new inpatient or outpatient.
 */
const createPatient = asyncHandler(async (req, res) => {
  await ensurePatientSchema();
  const {
    full_name,
    dob,
    gender,
    nationality = null,
    phone,
    address = null,
    blood_group = null,
    emergency_contact = null,
    patient_type = 'Outpatient',
  } = req.body;

  assertRequired(full_name, 'Full name');
  assertPastOrTodayDate(dob, 'Date of birth');
  assertEnum(gender, VALID_GENDERS, 'gender');
  assertValidPhone(phone, 'Phone number');
  assertEnum(patient_type, VALID_PATIENT_TYPES, 'patient_type');
  if (blood_group) {
    assertEnum(blood_group, VALID_BLOOD_GROUPS, 'blood group');
  }
  if (emergency_contact) {
    assertValidPhone(emergency_contact, 'Emergency contact');
  }

  const cleanNationality =
    nationality !== undefined && nationality !== null && String(nationality).trim()
      ? String(nationality).trim()
      : null;

  const [result] = await pool.query(
    `INSERT INTO patients
      (full_name, dob, gender, nationality, phone, address, blood_group, emergency_contact, patient_type)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      full_name,
      dob,
      gender,
      cleanNationality,
      phone,
      address,
      blood_group,
      emergency_contact,
      patient_type,
    ]
  );

  const [created] = await pool.query('SELECT * FROM patients WHERE patient_id = ?', [
    result.insertId,
  ]);
  req.auditAction = `CREATE_PATIENT #${result.insertId}`;

  res.status(201).json({ success: true, data: created[0] });
});

/**
 * PUT /api/patients/:id
 * Updates patient demographics and type.
 */
const updatePatient = asyncHandler(async (req, res) => {
  await ensurePatientSchema();
  if (req.body.full_name !== undefined) assertRequired(req.body.full_name, 'Full name');
  if (req.body.dob !== undefined) assertPastOrTodayDate(req.body.dob, 'Date of birth');
  if (req.body.gender !== undefined) assertEnum(req.body.gender, VALID_GENDERS, 'gender');
  if (req.body.phone !== undefined) assertValidPhone(req.body.phone, 'Phone number');
  if (req.body.patient_type !== undefined) {
    assertEnum(req.body.patient_type, VALID_PATIENT_TYPES, 'patient_type');
  }
  if (req.body.blood_group) {
    assertEnum(req.body.blood_group, VALID_BLOOD_GROUPS, 'blood group');
  }
  if (req.body.emergency_contact) {
    assertValidPhone(req.body.emergency_contact, 'Emergency contact');
  }

  const built = buildUpdateFields(req.body, PATIENT_FIELDS);
  if (!built) {
    throw createHttpError(400, 'No valid fields provided for update.');
  }

  const [result] = await pool.query(
    `UPDATE patients SET ${built.clause} WHERE patient_id = ?`,
    [...built.values, req.params.id]
  );

  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Patient not found.');
  }

  const [updated] = await pool.query('SELECT * FROM patients WHERE patient_id = ?', [
    req.params.id,
  ]);
  req.auditAction = `UPDATE_PATIENT #${req.params.id}`;

  res.json({ success: true, data: updated[0] });
});

/**
 * DELETE /api/patients/:id
 * Removes a patient if no dependent clinical or billing rows restrict deletion.
 */
const deletePatient = asyncHandler(async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM patients WHERE patient_id = ?', [
      req.params.id,
    ]);
    if (result.affectedRows === 0) {
      throw createHttpError(404, 'Patient not found.');
    }
    req.auditAction = `DELETE_PATIENT #${req.params.id}`;
    res.json({ success: true, message: 'Patient deleted successfully.' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      throw createHttpError(
        409,
        'Cannot delete patient with existing admissions, pharmacy sales, or billing records.'
      );
    }
    throw error;
  }
});

/**
 * POST /api/patients/:id/admissions
 * Admits a patient to a ward/bed and marks patient_type as Inpatient.
 */
const admitPatient = asyncHandler(async (req, res) => {
  const patientId = req.params.id;
  const { doctor_id, ward_bed_no, daily_charge = 0 } = req.body;

  assertPositiveInt(doctor_id, 'doctor_id');
  assertRequired(ward_bed_no, 'Ward/Bed number');
  assertNonNegativeNumber(daily_charge, 'Daily charge');

  const admission = await withTransaction(async (conn) => {
    const [patients] = await conn.query(
      'SELECT patient_id FROM patients WHERE patient_id = ? LIMIT 1',
      [patientId]
    );
    if (patients.length === 0) {
      throw createHttpError(404, 'Patient not found.');
    }

    const [result] = await conn.query(
      `INSERT INTO admissions (patient_id, doctor_id, ward_bed_no, status, daily_charge)
       VALUES (?, ?, ?, 'Admitted', ?)`,
      [patientId, doctor_id, ward_bed_no, daily_charge]
    );

    await conn.query("UPDATE patients SET patient_type = 'Inpatient' WHERE patient_id = ?", [
      patientId,
    ]);

    const [rows] = await conn.query('SELECT * FROM admissions WHERE admission_id = ?', [
      result.insertId,
    ]);
    return rows[0];
  });

  req.auditAction = `ADMIT_PATIENT #${patientId}`;
  res.status(201).json({ success: true, data: admission });
});

/**
 * PATCH /api/patients/admissions/:admissionId/discharge
 * Discharges an active inpatient admission.
 */
const dischargePatient = asyncHandler(async (req, res) => {
  const { admissionId } = req.params;

  const updated = await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      'SELECT * FROM admissions WHERE admission_id = ? LIMIT 1',
      [admissionId]
    );
    if (rows.length === 0) {
      throw createHttpError(404, 'Admission record not found.');
    }

    await conn.query(
      "UPDATE admissions SET status = 'Discharged', discharge_date = NOW() WHERE admission_id = ?",
      [admissionId]
    );

    await conn.query("UPDATE patients SET patient_type = 'Outpatient' WHERE patient_id = ?", [
      rows[0].patient_id,
    ]);

    const [refreshed] = await conn.query('SELECT * FROM admissions WHERE admission_id = ?', [
      admissionId,
    ]);
    return refreshed[0];
  });

  req.auditAction = `DISCHARGE_ADMISSION #${admissionId}`;
  res.json({ success: true, data: updated });
});

/**
 * POST /api/patients/:id/documents
 * Uploads a medical document via Multer into /uploads and attaches its URL
 * to an existing or newly created medical_records entry.
 */
const uploadMedicalDocument = asyncHandler(async (req, res) => {
  const patientId = req.params.id;
  if (!req.file) {
    throw createHttpError(400, 'Please attach a medical document file.');
  }

  const [patients] = await pool.query(
    'SELECT patient_id FROM patients WHERE patient_id = ? LIMIT 1',
    [patientId]
  );
  if (patients.length === 0) {
    throw createHttpError(404, 'Patient not found.');
  }

  const fileUrl = `/uploads/${req.file.filename}`;
  const { record_id, doctor_id, diagnosis, treatment_history } = req.body;
  let linkedRecordId = null;

  if (record_id) {
    const [updateRes] = await pool.query(
      'UPDATE medical_records SET attachment_url = ? WHERE record_id = ? AND patient_id = ?',
      [fileUrl, record_id, patientId]
    );
    if (updateRes.affectedRows === 0) {
      throw createHttpError(404, 'Target medical record not found for this patient.');
    }
    linkedRecordId = Number(record_id);
  } else {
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

    if (resolvedDoctorId) {
      const [insertRes] = await pool.query(
        `INSERT INTO medical_records
          (patient_id, doctor_id, diagnosis, treatment_history, attachment_url)
         VALUES (?, ?, ?, ?, ?)`,
        [
          patientId,
          resolvedDoctorId,
          diagnosis || `Uploaded Document: ${req.file.originalname}`,
          treatment_history || null,
          fileUrl,
        ]
      );
      linkedRecordId = insertRes.insertId;
    }
  }

  req.auditAction = `UPLOAD_PATIENT_DOCUMENT #${patientId}`;
  res.status(201).json({
    success: true,
    data: {
      patient_id: Number(patientId),
      record_id: linkedRecordId,
      filename: req.file.filename,
      original_name: req.file.originalname,
      attachment_url: fileUrl,
    },
  });
});

module.exports = {
  getAllPatients,
  getPatientById,
  getPatientHistory,
  createPatient,
  updatePatient,
  deletePatient,
  admitPatient,
  dischargePatient,
  uploadMedicalDocument,
};
