const bcrypt = require('bcryptjs');
const { pool, ensureEmployeeSchema } = require('../config/db');
const { asyncHandler, createHttpError } = require('../utils/asyncHandler');
const { withTransaction, buildUpdateFields } = require('../utils/dbHelpers');
const {
  assertEnum,
  assertPositiveInt,
  assertPositiveNumber,
  assertRequired,
  assertValidDate,
  assertValidEmail,
} = require('../utils/validators');

const VALID_ATTENDANCE_STATUSES = ['Present', 'Absent', 'Leave'];

const getAllRoles = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM roles ORDER BY role_id ASC');
  res.json({ success: true, data: rows });
});

const getAllStaff = asyncHandler(async (req, res) => {
  await ensureEmployeeSchema();
  const { department_id, role_id, search = '' } = req.query;
  const conditions = [];
  const params = [];

  if (department_id) {
    conditions.push('e.department_id = ?');
    params.push(department_id);
  }
  if (role_id) {
    conditions.push('u.role_id = ?');
    params.push(role_id);
  }
  if (search.trim()) {
    const term = `%${search.trim()}%`;
    conditions.push(
      '(e.full_name LIKE ? OR doc.full_name LIKE ? OR u.username LIKE ? OR u.email LIKE ? OR e.designation LIKE ?)'
    );
    params.push(term, term, term, term, term);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT e.*,
            COALESCE(NULLIF(e.full_name, ''), NULLIF(doc.full_name, ''), u.username) AS display_name,
            u.username, u.email, u.role_id, u.is_active, u.last_login,
            r.role_name, dept.name AS department_name
     FROM employees e
     INNER JOIN users u ON e.user_id = u.user_id
     INNER JOIN roles r ON u.role_id = r.role_id
     LEFT JOIN departments dept ON e.department_id = dept.department_id
     LEFT JOIN doctors doc ON e.user_id = doc.user_id
     ${whereClause}
     ORDER BY e.employee_id DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

const getStaffById = asyncHandler(async (req, res) => {
  await ensureEmployeeSchema();
  const [rows] = await pool.query(
    `SELECT e.*, u.username, u.email, u.role_id, u.is_active,
            r.role_name, dept.name AS department_name
     FROM employees e
     INNER JOIN users u ON e.user_id = u.user_id
     INNER JOIN roles r ON u.role_id = r.role_id
     LEFT JOIN departments dept ON e.department_id = dept.department_id
     WHERE e.employee_id = ?
     LIMIT 1`,
    [req.params.id]
  );

  if (rows.length === 0) {
    throw createHttpError(404, 'Staff member not found.');
  }
  res.json({ success: true, data: rows[0] });
});

const createStaff = asyncHandler(async (req, res) => {
  await ensureEmployeeSchema();
  const body = req.body || {};
  const {
    username,
    email,
    password,
    full_name,
    role_id,
    department_id = null,
    designation,
    join_date,
  } = body;
  const resolvedBasicSalary =
    body.basic_salary !== undefined ? body.basic_salary : (body.salary ?? 0);

  assertRequired(username, 'Username');
  assertValidEmail(email);
  if (!password || String(password).length < 6) {
    throw createHttpError(400, 'Password must be at least 6 characters.');
  }
  assertPositiveInt(role_id, 'Role');
  assertRequired(designation, 'Designation');
  assertValidDate(join_date, 'Join date');
  assertPositiveNumber(resolvedBasicSalary, 'Basic salary');

  const resolvedFullName = (full_name || username || '').trim();
  const profileImage = req.file ? `/uploads/profiles/${req.file.filename}` : null;

  const createdStaff = await withTransaction(async (conn) => {
    const passwordHash = await bcrypt.hash(password, 10);
    let userId;
    try {
      const [userRes] = await conn.query(
        'INSERT INTO users (username, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, TRUE)',
        [username.trim(), email.trim(), passwordHash, role_id]
      );
      userId = userRes.insertId;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        throw createHttpError(409, 'Username or email is already registered.');
      }
      throw error;
    }

    const [empRes] = await conn.query(
      `INSERT INTO employees (user_id, full_name, department_id, designation, join_date, basic_salary, profile_image)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        resolvedFullName,
        department_id || null,
        designation.trim(),
        join_date,
        resolvedBasicSalary,
        profileImage,
      ]
    );

    const [rows] = await conn.query(
      `SELECT e.*,
              COALESCE(NULLIF(e.full_name, ''), u.username) AS display_name,
              u.username, u.email, u.role_id, u.is_active,
              r.role_name, dept.name AS department_name
       FROM employees e
       INNER JOIN users u ON e.user_id = u.user_id
       INNER JOIN roles r ON u.role_id = r.role_id
       LEFT JOIN departments dept ON e.department_id = dept.department_id
       WHERE e.employee_id = ?`,
      [empRes.insertId]
    );
    return rows[0];
  });

  req.auditAction = `CREATE_STAFF #${createdStaff.employee_id} (${createdStaff.username})`;
  res.status(201).json({ success: true, data: createdStaff });
});

const updateStaff = asyncHandler(async (req, res) => {
  await ensureEmployeeSchema();
  const employeeId = req.params.id;
  const body = req.body || {};
  const resolvedBasicSalary =
    body.basic_salary !== undefined ? body.basic_salary : body.salary;

  if (body.full_name !== undefined) assertRequired(body.full_name, 'Full name');
  if (body.email !== undefined) assertValidEmail(body.email);
  if (body.role_id !== undefined) assertPositiveInt(body.role_id, 'Role');
  if (body.designation !== undefined) assertRequired(body.designation, 'Designation');
  if (body.join_date !== undefined) assertValidDate(body.join_date, 'Join date');
  if (resolvedBasicSalary !== undefined) {
    assertPositiveNumber(resolvedBasicSalary, 'Basic salary');
  }

  const empPayload = {
    ...body,
    ...(body.full_name !== undefined ? { full_name: body.full_name.trim() } : {}),
    ...(resolvedBasicSalary !== undefined ? { basic_salary: resolvedBasicSalary } : {}),
    department_id: body.department_id === '' ? null : body.department_id,
    ...(req.file ? { profile_image: `/uploads/profiles/${req.file.filename}` } : {}),
  };

  const empBuilt = buildUpdateFields(empPayload, [
    'full_name',
    'department_id',
    'designation',
    'join_date',
    'basic_salary',
    'profile_image',
  ]);
  const userBuilt = buildUpdateFields(body, ['role_id', 'is_active', 'email']);

  if (!empBuilt && !userBuilt) {
    throw createHttpError(400, 'No valid staff fields provided.');
  }

  const updated = await withTransaction(async (conn) => {
    const [existing] = await conn.query(
      'SELECT * FROM employees WHERE employee_id = ? LIMIT 1',
      [employeeId]
    );
    if (existing.length === 0) {
      throw createHttpError(404, 'Staff member not found.');
    }

    if (empBuilt) {
      await conn.query(`UPDATE employees SET ${empBuilt.clause} WHERE employee_id = ?`, [
        ...empBuilt.values,
        employeeId,
      ]);
    }
    if (userBuilt) {
      await conn.query(`UPDATE users SET ${userBuilt.clause} WHERE user_id = ?`, [
        ...userBuilt.values,
        existing[0].user_id,
      ]);
    }

    const [rows] = await conn.query(
      `SELECT e.*, u.username, u.email, u.role_id, u.is_active,
              r.role_name, dept.name AS department_name
       FROM employees e
       INNER JOIN users u ON e.user_id = u.user_id
       INNER JOIN roles r ON u.role_id = r.role_id
       LEFT JOIN departments dept ON e.department_id = dept.department_id
       WHERE e.employee_id = ?`,
      [employeeId]
    );
    return rows[0];
  });

  req.auditAction = `UPDATE_STAFF #${employeeId}`;
  res.json({ success: true, data: updated });
});

const deleteStaff = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT user_id FROM employees WHERE employee_id = ? LIMIT 1', [
    req.params.id,
  ]);
  if (rows.length === 0) {
    throw createHttpError(404, 'Staff member not found.');
  }

  if (Number(rows[0].user_id) === Number(req.user.user_id)) {
    throw createHttpError(400, 'You cannot delete your own currently logged-in account.');
  }

  try {
    // Deleting the user cascades to employees and attendance_leaves if no restricted clinical records exist
    await pool.query('DELETE FROM users WHERE user_id = ?', [rows[0].user_id]);
    req.auditAction = `DELETE_STAFF #${req.params.id}`;
    res.json({ success: true, message: 'Staff member deleted successfully.' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
      throw createHttpError(
        409,
        'Cannot delete employee with linked clinical or billing records. Set their status to Inactive instead.'
      );
    }
    throw error;
  }
});

const getAttendance = asyncHandler(async (req, res) => {
  const { employee_id, date, month, status } = req.query;
  const conditions = [];
  const params = [];

  if (employee_id) {
    conditions.push('al.employee_id = ?');
    params.push(employee_id);
  }
  if (date) {
    conditions.push('al.date = ?');
    params.push(date);
  }
  if (month) {
    conditions.push("DATE_FORMAT(al.date, '%Y-%m') = ?");
    params.push(month);
  }
  if (status) {
    conditions.push('al.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT al.*, e.designation, u.username, dept.name AS department_name
     FROM attendance_leaves al
     INNER JOIN employees e ON al.employee_id = e.employee_id
     INNER JOIN users u ON e.user_id = u.user_id
     LEFT JOIN departments dept ON e.department_id = dept.department_id
     ${whereClause}
     ORDER BY al.date DESC, u.username ASC`,
    params
  );

  res.json({ success: true, data: rows });
});

const recordAttendance = asyncHandler(async (req, res) => {
  const { employee_id, date, status = 'Present', leave_reason = null } = req.body;
  assertPositiveInt(employee_id, 'employee_id');
  assertValidDate(date, 'Attendance date');
  assertEnum(status, VALID_ATTENDANCE_STATUSES, 'attendance status');
  if (status === 'Leave') {
    assertRequired(leave_reason, 'Leave reason');
  }

  await pool.query(
    `INSERT INTO attendance_leaves (employee_id, date, status, leave_reason)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       status = VALUES(status),
       leave_reason = VALUES(leave_reason)`,
    [employee_id, date, status, leave_reason]
  );

  const [rows] = await pool.query(
    'SELECT * FROM attendance_leaves WHERE employee_id = ? AND date = ? LIMIT 1',
    [employee_id, date]
  );

  req.auditAction = `RECORD_ATTENDANCE Emp #${employee_id} (${date}: ${status})`;
  res.status(201).json({ success: true, data: rows[0] });
});

module.exports = {
  getAllRoles,
  getAllStaff,
  getStaffById,
  createStaff,
  updateStaff,
  deleteStaff,
  getAttendance,
  recordAttendance,
};
