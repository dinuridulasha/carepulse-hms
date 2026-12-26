const bcrypt = require('bcryptjs');
const { pool, ensureDoctorSchema, ensureEmployeeSchema } = require('../config/db');
const { asyncHandler, createHttpError } = require('../utils/asyncHandler');
const { withTransaction, buildUpdateFields } = require('../utils/dbHelpers');
const {
  assertNonNegativeNumber,
  assertPositiveInt,
  assertPositiveNumber,
  assertRequired,
  assertValidEmail,
} = require('../utils/validators');

const DOCTOR_SELECT_SQL = `
  SELECT d.*,
         COALESCE(NULLIF(d.full_name, ''), u.username) AS display_name,
         u.username, u.email, u.is_active,
         dept.name AS department_name,
         (SELECT e.profile_image
          FROM employees e
          WHERE e.user_id = d.user_id
          ORDER BY e.employee_id DESC
          LIMIT 1) AS profile_image
  FROM doctors d
  INNER JOIN users u ON d.user_id = u.user_id
  INNER JOIN departments dept ON d.department_id = dept.department_id
`;

// ----------------------------------------------------------------------------
// Department Management
// ----------------------------------------------------------------------------

const getAllDepartments = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT dept.department_id, dept.name, dept.description, dept.created_at, dept.updated_at,
            (SELECT COUNT(*) FROM doctors d WHERE d.department_id = dept.department_id) AS doctor_count
     FROM departments dept
     ORDER BY dept.name ASC`
  );
  res.json({ success: true, data: rows });
});

const createDepartment = asyncHandler(async (req, res) => {
  const { name, description = null } = req.body;
  if (!name || !name.trim()) {
    throw createHttpError(400, 'Department name is required.');
  }

  try {
    const [result] = await pool.query(
      'INSERT INTO departments (name, description) VALUES (?, ?)',
      [name.trim(), description]
    );
    const [rows] = await pool.query('SELECT * FROM departments WHERE department_id = ?', [
      result.insertId,
    ]);
    req.auditAction = `CREATE_DEPARTMENT ${name.trim()}`;
    res.status(201).json({ success: true, data: rows[0] });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw createHttpError(409, 'A department with this name already exists.');
    }
    throw error;
  }
});

const updateDepartment = asyncHandler(async (req, res) => {
  const built = buildUpdateFields(req.body, ['name', 'description']);
  if (!built) {
    throw createHttpError(400, 'No valid department fields provided.');
  }

  const [result] = await pool.query(
    `UPDATE departments SET ${built.clause} WHERE department_id = ?`,
    [...built.values, req.params.deptId]
  );
  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Department not found.');
  }

  const [rows] = await pool.query('SELECT * FROM departments WHERE department_id = ?', [
    req.params.deptId,
  ]);
  req.auditAction = `UPDATE_DEPARTMENT #${req.params.deptId}`;
  res.json({ success: true, data: rows[0] });
});

const deleteDepartment = asyncHandler(async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM departments WHERE department_id = ?', [
      req.params.deptId,
    ]);
    if (result.affectedRows === 0) {
      throw createHttpError(404, 'Department not found.');
    }
    req.auditAction = `DELETE_DEPARTMENT #${req.params.deptId}`;
    res.json({ success: true, message: 'Department deleted successfully.' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      throw createHttpError(409, 'Cannot delete department with assigned doctors.');
    }
    throw error;
  }
});

// ----------------------------------------------------------------------------
// Doctor & Schedule Management
// ----------------------------------------------------------------------------

const getAllDoctors = asyncHandler(async (req, res) => {
  await Promise.all([ensureDoctorSchema(), ensureEmployeeSchema()]);
  const { department_id, search = '' } = req.query;
  const conditions = [];
  const params = [];

  if (department_id) {
    conditions.push('d.department_id = ?');
    params.push(department_id);
  }
  if (search.trim()) {
    const term = `%${search.trim()}%`;
    conditions.push(
      '(d.full_name LIKE ? OR u.username LIKE ? OR u.email LIKE ? OR d.specialization LIKE ?)'
    );
    params.push(term, term, term, term);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `${DOCTOR_SELECT_SQL}
     ${whereClause}
     ORDER BY d.doctor_id DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

const getDoctorById = asyncHandler(async (req, res) => {
  await Promise.all([ensureDoctorSchema(), ensureEmployeeSchema()]);
  const [rows] = await pool.query(
    `${DOCTOR_SELECT_SQL}
     WHERE d.doctor_id = ?
     LIMIT 1`,
    [req.params.id]
  );

  if (rows.length === 0) {
    throw createHttpError(404, 'Doctor not found.');
  }

  res.json({ success: true, data: rows[0] });
});

const createDoctor = asyncHandler(async (req, res) => {
  await Promise.all([ensureDoctorSchema(), ensureEmployeeSchema()]);
  const body = req.body || {};
  const {
    user_id,
    username,
    email,
    password,
    full_name,
    specialization,
    consultation_fee = 0,
    schedule_json = null,
    basic_salary = 0,
  } = body;
  const rawDepartmentId = body.department_id ?? body.departmentId ?? body.department;

  const department_id = assertPositiveInt(rawDepartmentId, 'Department');
  const resolvedSpecialization = assertRequired(specialization, 'Specialization');
  const resolvedConsultationFee = assertPositiveNumber(consultation_fee, 'Consultation fee');
  const resolvedBasicSalary = assertNonNegativeNumber(basic_salary, 'Basic salary');

  const resolvedFullName = (full_name || username || '').trim();
  if (!resolvedFullName) {
    throw createHttpError(400, 'Doctor full_name is required.');
  }

  const profileImage = req.file ? `/uploads/profiles/${req.file.filename}` : null;

  const doctor = await withTransaction(async (conn) => {
    let resolvedUserId = user_id ? Number(user_id) : null;

    if (!resolvedUserId) {
      assertRequired(username, 'Username');
      assertValidEmail(email);
      if (!password || String(password).length < 6) {
        throw createHttpError(400, 'Password must be at least 6 characters.');
      }

      const [roles] = await conn.query(
        "SELECT role_id FROM roles WHERE role_name = 'Doctor' LIMIT 1"
      );
      if (roles.length === 0) {
        throw createHttpError(500, 'Doctor role is missing in database.');
      }

      const passwordHash = await bcrypt.hash(password, 10);
      try {
        const [userRes] = await conn.query(
          'INSERT INTO users (username, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, TRUE)',
          [username.trim(), email.trim(), passwordHash, roles[0].role_id]
        );
        resolvedUserId = userRes.insertId;
      } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
          throw createHttpError(409, 'Username or email is already registered.');
        }
        throw error;
      }

      await conn.query(
        `INSERT INTO employees (user_id, department_id, designation, join_date, basic_salary, profile_image)
         VALUES (?, ?, ?, CURDATE(), ?, ?)`,
        [resolvedUserId, department_id, resolvedSpecialization, resolvedBasicSalary, profileImage]
      );
    } else if (profileImage) {
      await conn.query('UPDATE employees SET profile_image = ? WHERE user_id = ?', [
        profileImage,
        resolvedUserId,
      ]);
    }

    const serializedSchedule =
      schedule_json && typeof schedule_json !== 'string'
        ? JSON.stringify(schedule_json)
        : schedule_json;

    const [docRes] = await conn.query(
      `INSERT INTO doctors (user_id, full_name, department_id, specialization, consultation_fee, schedule_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        resolvedUserId,
        resolvedFullName,
        department_id,
        resolvedSpecialization,
        resolvedConsultationFee,
        serializedSchedule,
      ]
    );

    const [rows] = await conn.query(
      `${DOCTOR_SELECT_SQL}
       WHERE d.doctor_id = ?`,
      [docRes.insertId]
    );
    return rows[0];
  });

  req.auditAction = `CREATE_DOCTOR #${doctor.doctor_id} (${doctor.full_name})`;
  res.status(201).json({ success: true, data: doctor });
});

const updateDoctor = asyncHandler(async (req, res) => {
  await Promise.all([ensureDoctorSchema(), ensureEmployeeSchema()]);
  const doctorId = req.params.id;
  const body = { ...(req.body || {}) };
  if (body.department_id === undefined && (body.departmentId !== undefined || body.department !== undefined)) {
    body.department_id = body.departmentId ?? body.department;
  }
  if (body.full_name !== undefined) body.full_name = assertRequired(body.full_name, 'Full name');
  if (body.department_id !== undefined) {
    body.department_id = assertPositiveInt(body.department_id, 'Department');
  }
  if (body.specialization !== undefined) {
    body.specialization = assertRequired(body.specialization, 'Specialization');
  }
  if (body.consultation_fee !== undefined) {
    body.consultation_fee = assertPositiveNumber(body.consultation_fee, 'Consultation fee');
  }
  if (body.email !== undefined) assertValidEmail(body.email);

  let resolvedIsActive = body.is_active;
  if (resolvedIsActive === undefined && body.status !== undefined) {
    const normalizedStatus = String(body.status).trim().toLowerCase();
    if (normalizedStatus === 'active') resolvedIsActive = true;
    else if (normalizedStatus === 'inactive') resolvedIsActive = false;
    else throw createHttpError(400, 'Status must be Active or Inactive.');
  } else if (resolvedIsActive !== undefined) {
    if (
      resolvedIsActive === true ||
      resolvedIsActive === 1 ||
      resolvedIsActive === 'true' ||
      resolvedIsActive === 'Active'
    ) {
      resolvedIsActive = true;
    } else if (
      resolvedIsActive === false ||
      resolvedIsActive === 0 ||
      resolvedIsActive === 'false' ||
      resolvedIsActive === 'Inactive'
    ) {
      resolvedIsActive = false;
    } else {
      throw createHttpError(400, 'is_active must be a boolean.');
    }
  }

  const profileImage = req.file ? `/uploads/profiles/${req.file.filename}` : null;

  const built = buildUpdateFields(
    body,
    ['full_name', 'department_id', 'specialization', 'consultation_fee', 'schedule_json'],
    ['schedule_json']
  );

  const updated = await withTransaction(async (conn) => {
    const [existing] = await conn.query('SELECT * FROM doctors WHERE doctor_id = ? LIMIT 1', [
      doctorId,
    ]);
    if (existing.length === 0) {
      throw createHttpError(404, 'Doctor not found.');
    }

    if (built) {
      await conn.query(`UPDATE doctors SET ${built.clause} WHERE doctor_id = ?`, [
        ...built.values,
        doctorId,
      ]);
    }

    if (resolvedIsActive !== undefined || body.email !== undefined) {
      const userPayload = {};
      if (body.email !== undefined) userPayload.email = body.email;
      if (resolvedIsActive !== undefined) userPayload.is_active = resolvedIsActive;

      const userBuilt = buildUpdateFields(userPayload, ['is_active', 'email']);
      if (userBuilt) {
        await conn.query(`UPDATE users SET ${userBuilt.clause} WHERE user_id = ?`, [
          ...userBuilt.values,
          existing[0].user_id,
        ]);
      }
    }

    if (profileImage) {
      const [empRows] = await conn.query(
        'SELECT employee_id FROM employees WHERE user_id = ? LIMIT 1',
        [existing[0].user_id]
      );
      if (empRows.length > 0) {
        await conn.query('UPDATE employees SET profile_image = ? WHERE user_id = ?', [
          profileImage,
          existing[0].user_id,
        ]);
      } else {
        await conn.query(
          `INSERT INTO employees (user_id, department_id, designation, join_date, basic_salary, profile_image)
           VALUES (?, ?, ?, CURDATE(), 0, ?)`,
          [
            existing[0].user_id,
            body.department_id || existing[0].department_id,
            body.specialization || existing[0].specialization,
            profileImage,
          ]
        );
      }
    }

    const [rows] = await conn.query(
      `${DOCTOR_SELECT_SQL}
       WHERE d.doctor_id = ?`,
      [doctorId]
    );
    return rows[0];
  });

  req.auditAction = `UPDATE_DOCTOR #${doctorId}`;
  res.json({ success: true, data: updated });
});

const updateDoctorSchedule = asyncHandler(async (req, res) => {
  const { schedule_json } = req.body;
  if (!schedule_json) {
    throw createHttpError(400, 'schedule_json is required.');
  }

  const serialized =
    typeof schedule_json === 'string' ? schedule_json : JSON.stringify(schedule_json);

  const [result] = await pool.query('UPDATE doctors SET schedule_json = ? WHERE doctor_id = ?', [
    serialized,
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Doctor not found.');
  }

  const [rows] = await pool.query('SELECT * FROM doctors WHERE doctor_id = ?', [req.params.id]);
  req.auditAction = `UPDATE_DOCTOR_SCHEDULE #${req.params.id}`;
  res.json({ success: true, data: rows[0] });
});

const deleteDoctor = asyncHandler(async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM doctors WHERE doctor_id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      throw createHttpError(404, 'Doctor not found.');
    }
    req.auditAction = `DELETE_DOCTOR #${req.params.id}`;
    res.json({ success: true, message: 'Doctor deleted successfully.' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      throw createHttpError(
        409,
        'Cannot delete doctor with existing appointments, EMR records, or lab tests. Deactivate instead.'
      );
    }
    throw error;
  }
});

module.exports = {
  getAllDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getAllDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  updateDoctorSchedule,
  deleteDoctor,
};
