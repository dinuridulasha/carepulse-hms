const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const {
  pool,
  ensureDoctorSchema,
  ensureEmployeeSchema,
  ensureUserProfileSchema,
  ensurePatientSchema,
} = require('../config/db');
const { asyncHandler, createHttpError } = require('../utils/asyncHandler');
const { revokeToken } = require('../middleware/authMiddleware');
const { withTransaction } = require('../utils/dbHelpers');
const {
  assertRequired,
  assertValidEmail,
  assertValidPhone,
  assertEnum,
} = require('../utils/validators');

const DEMO_ROLE_ORDER = [
  'Administrator',
  'Doctor',
  'Nurse',
  'Receptionist',
  'Laboratory Staff',
  'Pharmacist',
  'Accountant',
];
const SEEDED_DEMO_USER_IDS = new Set([1, 2, 5, 6, 7, 8, 9]);
const SEEDED_DEMO_USERNAMES = new Set([
  'admin',
  'dr_carter',
  'nurse_claire',
  'reception_maya',
  'lab_liam',
  'pharm_noah',
  'acct_olivia',
]);

function isDemoAccountUser(userRow) {
  if (!userRow) return false;
  return (
    SEEDED_DEMO_USER_IDS.has(Number(userRow.user_id)) ||
    SEEDED_DEMO_USERNAMES.has(String(userRow.username || ''))
  );
}

/**
 * POST /api/auth/login
 * Authenticates a user by username or email, verifies bcrypt hash,
 * updates last_login, and returns a signed JWT.
 */
const login = asyncHandler(async (req, res) => {
  const { identifier, username, email, password } = req.body;
  const loginId = (identifier || username || email || '').trim();

  if (!loginId || !password) {
    throw createHttpError(400, 'Username/email and password are required.');
  }

  const [rows] = await pool.query(
    `SELECT u.user_id, u.username, u.email, u.password_hash, u.role_id, u.is_active,
            r.role_name, d.doctor_id, e.employee_id
     FROM users u
     INNER JOIN roles r ON u.role_id = r.role_id
     LEFT JOIN doctors d ON d.user_id = u.user_id
     LEFT JOIN employees e ON e.user_id = u.user_id
     WHERE u.username = ? OR u.email = ?
     LIMIT 1`,
    [loginId, loginId]
  );

  if (rows.length === 0) {
    throw createHttpError(401, 'Invalid credentials.');
  }

  const user = rows[0];
  if (!user.is_active) {
    throw createHttpError(403, 'Account is deactivated. Please contact an Administrator.');
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw createHttpError(401, 'Invalid credentials.');
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw createHttpError(500, 'Server JWT_SECRET is not configured.');
  }

  const expiresIn = process.env.JWT_EXPIRES_IN || '8h';
  const token = jwt.sign(
    {
      user_id: user.user_id,
      username: user.username,
      role_id: user.role_id,
      role_name: user.role_name,
    },
    secret,
    { expiresIn }
  );

  await pool.query('UPDATE users SET last_login = NOW() WHERE user_id = ?', [user.user_id]);

  req.auditUserId = user.user_id;
  req.auditAction = `LOGIN (${user.role_name})`;

  res.json({
    success: true,
    token,
    expiresIn,
    user: {
      user_id: user.user_id,
      username: user.username,
      email: user.email,
      role_id: user.role_id,
      role_name: user.role_name,
      doctor_id: user.doctor_id || null,
      employee_id: user.employee_id || null,
    },
  });
});

/**
 * POST /api/auth/logout
 * Revokes the current Bearer token so it cannot be reused.
 */
const logout = asyncHandler(async (req, res) => {
  if (req.token) {
    revokeToken(req.token);
  }
  req.auditAction = 'LOGOUT';
  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
});

/**
 * POST /api/auth/change-password
 * Verifies current password and updates password_hash.
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, oldPassword, newPassword } = req.body;
  const existingPassword = currentPassword || oldPassword;

  if (!existingPassword || !newPassword) {
    throw createHttpError(400, 'Current password and new password are required.');
  }

  if (String(newPassword).length < 6) {
    throw createHttpError(400, 'New password must be at least 6 characters long.');
  }

  const [rows] = await pool.query(
    'SELECT password_hash FROM users WHERE user_id = ? LIMIT 1',
    [req.user.user_id]
  );

  if (rows.length === 0) {
    throw createHttpError(404, 'User not found.');
  }

  const isMatch = await bcrypt.compare(existingPassword, rows[0].password_hash);
  if (!isMatch) {
    throw createHttpError(401, 'Current password is incorrect.');
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await pool.query('UPDATE users SET password_hash = ? WHERE user_id = ?', [
    newHash,
    req.user.user_id,
  ]);

  req.auditAction = 'CHANGE_PASSWORD';
  res.json({
    success: true,
    message: 'Password updated successfully.',
  });
});

/**
 * GET /api/auth/me & GET /api/auth/profile
 * Returns the authenticated user's profile and linked staff/doctor metadata.
 */
const getProfile = asyncHandler(async (req, res) => {
  await Promise.all([ensureUserProfileSchema(), ensureDoctorSchema(), ensureEmployeeSchema()]);
  const [rows] = await pool.query(
    `SELECT u.user_id, u.username, u.email, u.phone, u.role_id, u.is_active, u.last_login,
            r.role_name, d.doctor_id, d.department_id AS doctor_department_id,
            d.specialization, e.employee_id, e.designation, e.department_id AS staff_department_id,
            e.profile_image,
            COALESCE(NULLIF(d.full_name, ''), NULLIF(e.full_name, ''), '') AS full_name
     FROM users u
     INNER JOIN roles r ON u.role_id = r.role_id
     LEFT JOIN doctors d ON d.user_id = u.user_id
     LEFT JOIN employees e ON e.user_id = u.user_id
     WHERE u.user_id = ?
     LIMIT 1`,
    [req.user.user_id]
  );

  if (rows.length === 0) {
    throw createHttpError(404, 'User profile not found.');
  }

  res.json({
    success: true,
    user: {
      ...rows[0],
      is_demo_account: isDemoAccountUser(rows[0]),
    },
  });
});

/**
 * PUT /api/auth/profile
 * Updates the logged-in user's profile details (username, full_name, email, phone)
 * and/or hashes & updates a new password.
 */
const updateProfile = asyncHandler(async (req, res) => {
  await Promise.all([ensureUserProfileSchema(), ensureDoctorSchema(), ensureEmployeeSchema()]);
  const { username, full_name, email, phone, newPassword, confirmPassword } = req.body || {};

  const hasProfileFields =
    username !== undefined ||
    full_name !== undefined ||
    email !== undefined ||
    phone !== undefined;
  const hasPasswordUpdate = newPassword !== undefined && String(newPassword).length > 0;

  if (!hasProfileFields && !hasPasswordUpdate) {
    throw createHttpError(400, 'No profile or password changes provided.');
  }

  let cleanUsername;
  if (username !== undefined) {
    cleanUsername = assertRequired(username, 'Username');
  }

  let cleanEmail;
  if (email !== undefined) {
    cleanEmail = assertRequired(email, 'Email');
    if (/[A-Z]/.test(cleanEmail)) {
      throw createHttpError(400, 'Email must use lowercase letters only.');
    }
    if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(cleanEmail)) {
      throw createHttpError(
        400,
        'Please enter a valid lowercase @gmail.com address (e.g., name@gmail.com).'
      );
    }
  }

  let cleanPhone;
  if (phone !== undefined) {
    const trimmedPhone = phone === null ? '' : String(phone).trim();
    if (trimmedPhone !== '' && !/^\d{10}$/.test(trimmedPhone)) {
      throw createHttpError(400, 'Phone number must be exactly 10 digits.');
    }
    cleanPhone = trimmedPhone || null;
  }

  let newPasswordHash = null;
  if (hasPasswordUpdate) {
    if (String(newPassword).length < 6) {
      throw createHttpError(400, 'New password must be at least 6 characters long.');
    }
    if (confirmPassword !== undefined && String(confirmPassword) !== String(newPassword)) {
      throw createHttpError(400, 'New password and confirm password do not match.');
    }
    newPasswordHash = await bcrypt.hash(String(newPassword), 10);
  }

  let updatedUser;
  try {
    updatedUser = await withTransaction(async (conn) => {
      const [currentRows] = await conn.query(
        'SELECT user_id, username FROM users WHERE user_id = ? LIMIT 1',
        [req.user.user_id]
      );
      if (currentRows.length === 0) {
        throw createHttpError(404, 'User not found.');
      }

      const currentUser = currentRows[0];
      if (
        cleanUsername !== undefined &&
        cleanUsername !== currentUser.username &&
        isDemoAccountUser(currentUser)
      ) {
        throw createHttpError(
          400,
          'Username cannot be changed for demo accounts.'
        );
      }

      const userUpdates = [];
      const userValues = [];

      if (cleanUsername !== undefined && !isDemoAccountUser(currentUser)) {
        userUpdates.push('username = ?');
        userValues.push(cleanUsername);
      }
      if (cleanEmail !== undefined) {
        userUpdates.push('email = ?');
        userValues.push(cleanEmail);
      }
      if (cleanPhone !== undefined) {
        userUpdates.push('phone = ?');
        userValues.push(cleanPhone);
      }
      if (newPasswordHash) {
        userUpdates.push('password_hash = ?');
        userValues.push(newPasswordHash);
      }

      if (userUpdates.length > 0) {
        const [resUpdate] = await conn.query(
          `UPDATE users SET ${userUpdates.join(', ')} WHERE user_id = ?`,
          [...userValues, req.user.user_id]
        );
        if (resUpdate.affectedRows === 0) {
          throw createHttpError(404, 'User not found.');
        }
      }

      if (full_name !== undefined) {
        const cleanFullName = full_name === null ? '' : String(full_name).trim();
        await conn.query('UPDATE employees SET full_name = ? WHERE user_id = ?', [
          cleanFullName || null,
          req.user.user_id,
        ]);
        if (cleanFullName) {
          await conn.query('UPDATE doctors SET full_name = ? WHERE user_id = ?', [
            cleanFullName,
            req.user.user_id,
          ]);
        }
      }

      const [rows] = await conn.query(
        `SELECT u.user_id, u.username, u.email, u.phone, u.role_id, u.is_active, u.last_login,
                r.role_name, d.doctor_id, d.department_id AS doctor_department_id,
                d.specialization, e.employee_id, e.designation, e.department_id AS staff_department_id,
                e.profile_image,
                COALESCE(NULLIF(d.full_name, ''), NULLIF(e.full_name, ''), '') AS full_name
         FROM users u
         INNER JOIN roles r ON u.role_id = r.role_id
         LEFT JOIN doctors d ON d.user_id = u.user_id
         LEFT JOIN employees e ON e.user_id = u.user_id
         WHERE u.user_id = ?
         LIMIT 1`,
        [req.user.user_id]
      );
      return rows[0];
    });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      throw createHttpError(409, 'Username or email is already in use.');
    }
    throw err;
  }

  req.auditAction = hasPasswordUpdate ? 'PROFILE_PASSWORD_UPDATE' : 'UPDATE_PROFILE';
  res.json({
    success: true,
    message: hasPasswordUpdate
      ? 'Password updated successfully.'
      : 'Profile updated successfully.',
    user: {
      ...updatedUser,
      is_demo_account: isDemoAccountUser(updatedUser),
    },
  });
});

const registerPatient = asyncHandler(async (req, res) => {
  await ensurePatientSchema();
  const {
    nationality,
    phone,
    full_name,
    email,
    gender,
    blood_group,
    address,
    password,
    dob,
  } = req.body;

  const cleanName = assertRequired(full_name, 'Full name');
  const cleanPhone = assertValidPhone(phone, 'Mobile number');
  const cleanEmail = assertValidEmail(email);
  const cleanGender = assertEnum(gender, ['Male', 'Female', 'Other'], 'gender');

  const cleanNationality = nationality && String(nationality).trim()
    ? String(nationality).trim()
    : 'Sri Lankan';

  const cleanAddress =
    address !== undefined && address !== null && String(address).trim()
      ? String(address).trim()
      : null;

  const cleanBloodGroup =
    blood_group !== undefined && blood_group !== null && String(blood_group).trim() !== ''
      ? assertEnum(
          String(blood_group).trim(),
          ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
          'blood group'
        )
      : null;

  if (!password || String(password).length < 6) {
    throw createHttpError(400, 'Password must be at least 6 characters.');
  }

  const patientDob =
    dob && /^\d{4}-\d{2}-\d{2}$/.test(String(dob).trim())
      ? String(dob).trim()
      : '1990-01-01';

  let created;
  try {
    created = await withTransaction(async (conn) => {
      const [existingUsers] = await conn.query(
        'SELECT user_id FROM users WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (existingUsers.length > 0) {
        throw createHttpError(409, 'An account with this email already exists.');
      }

      const [roleRows] = await conn.query(
        "SELECT role_id FROM roles WHERE role_name = 'Patient' LIMIT 1"
      );
      let roleId;
      if (roleRows.length > 0) {
        roleId = roleRows[0].role_id;
      } else {
        const [roleInsert] = await conn.query(
          "INSERT INTO roles (role_name, description) VALUES ('Patient', 'Patient portal self-service account')"
        );
        roleId = roleInsert.insertId;
      }

      const baseUsername =
        cleanEmail
          .split('@')[0]
          .replace(/[^a-zA-Z0-9._-]/g, '')
          .slice(0, 40) || 'patient';
      let username = baseUsername;
      const [dupUsername] = await conn.query(
        'SELECT user_id FROM users WHERE username = ? LIMIT 1',
        [username]
      );
      if (dupUsername.length > 0) {
        username = `${baseUsername}_${Date.now().toString().slice(-5)}`;
      }

      const passwordHash = await bcrypt.hash(String(password), 10);

      const [userResult] = await conn.query(
        'INSERT INTO users (username, email, password_hash, role_id, is_active) VALUES (?, ?, ?, ?, TRUE)',
        [username, cleanEmail, passwordHash, roleId]
      );

      const [patientResult] = await conn.query(
        `INSERT INTO patients (full_name, dob, gender, nationality, phone, address, blood_group, emergency_contact, patient_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'Outpatient')`,
        [cleanName, patientDob, cleanGender, cleanNationality, cleanPhone, cleanAddress, cleanBloodGroup]
      );

      return {
        user_id: userResult.insertId,
        username,
        email: cleanEmail,
        patient_id: patientResult.insertId,
        full_name: cleanName,
        nationality: cleanNationality,
        address: cleanAddress,
      };
    });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      throw createHttpError(409, 'An account with this email or username already exists.');
    }
    throw err;
  }

  req.auditUserId = created.user_id;
  req.auditAction = 'PATIENT_REGISTER';

  res.status(201).json({
    success: true,
    message: 'Patient account created successfully. Please sign in to continue.',
    patient: created,
  });
});

/**
 * POST /api/auth/forgot-password
 * Verifies user existence by username or email, hashes the new password
 * with bcrypt, and updates password_hash in MySQL.
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { identifier, username, email, newPassword, confirmPassword } = req.body || {};
  const loginId = (identifier || username || email || '').trim();

  if (!loginId) {
    throw createHttpError(400, 'Username or email is required.');
  }

  if (!newPassword || String(newPassword).length < 6) {
    throw createHttpError(400, 'New password must be at least 6 characters long.');
  }

  if (confirmPassword !== undefined && String(confirmPassword) !== String(newPassword)) {
    throw createHttpError(400, 'New password and confirm password do not match.');
  }

  const [rows] = await pool.query(
    'SELECT user_id, username, email, is_active FROM users WHERE username = ? OR email = ? LIMIT 1',
    [loginId, loginId]
  );

  if (rows.length === 0) {
    throw createHttpError(404, 'No account found with that username or email.');
  }

  const user = rows[0];
  if (!user.is_active) {
    throw createHttpError(403, 'Account is deactivated. Please contact an Administrator.');
  }

  const newHash = await bcrypt.hash(String(newPassword), 10);
  await pool.query('UPDATE users SET password_hash = ? WHERE user_id = ?', [
    newHash,
    user.user_id,
  ]);

  req.auditUserId = user.user_id;
  req.auditAction = 'FORGOT_PASSWORD_RESET';

  res.json({
    success: true,
    message: 'Password reset successfully. You can now sign in with your new password.',
  });
});

/**
 * GET /api/auth/demo-accounts
 * Returns current active usernames for the 7 demo roles so Quick Demo Sign-In
 * stays in sync even if a demo user updates their username.
 */
const getDemoAccounts = asyncHandler(async (req, res) => {
  const placeholders = DEMO_ROLE_ORDER.map(() => '?').join(', ');
  const [rows] = await pool.query(
    `SELECT u.user_id, u.username, r.role_name
     FROM users u
     INNER JOIN roles r ON u.role_id = r.role_id
     WHERE u.is_active = TRUE
       AND r.role_name IN (${placeholders})
     ORDER BY u.user_id ASC`,
    DEMO_ROLE_ORDER
  );

  const byRole = {};
  for (const row of rows) {
    const existing = byRole[row.role_name];
    if (
      !existing ||
      (!SEEDED_DEMO_USER_IDS.has(existing.user_id) && SEEDED_DEMO_USER_IDS.has(row.user_id))
    ) {
      byRole[row.role_name] = row;
    }
  }

  const accounts = DEMO_ROLE_ORDER.filter((role) => byRole[role]).map((role) => ({
    role,
    username: byRole[role].username,
  }));

  res.json({ success: true, accounts });
});

module.exports = {
  login,
  logout,
  changePassword,
  getProfile,
  updateProfile,
  registerPatient,
  forgotPassword,
  getDemoAccounts,
};
