const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'hms_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  dateStrings: ['DATE', 'DATETIME'],
});

/**
 * Verifies MySQL pool connectivity at startup.
 */
async function testConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
    return true;
  } finally {
    connection.release();
  }
}

let doctorSchemaPromise = null;

/**
 * Ensures the `doctors.full_name` column exists even on databases initialized
 * before the schema update.
 */
async function ensureDoctorSchema() {
  if (!doctorSchemaPromise) {
    doctorSchemaPromise = (async () => {
      try {
        const [cols] = await pool.query("SHOW COLUMNS FROM doctors LIKE 'full_name'");
        if (cols.length === 0) {
          await pool.query('ALTER TABLE doctors ADD COLUMN full_name VARCHAR(150) NULL AFTER user_id');
        }
      } catch (error) {
        doctorSchemaPromise = null;
        throw error;
      }
    })();
  }
  return doctorSchemaPromise;
}

let employeeSchemaPromise = null;

/**
 * Ensures the `employees.profile_image` column exists on existing databases.
 */
async function ensureEmployeeSchema() {
  if (!employeeSchemaPromise) {
    employeeSchemaPromise = (async () => {
      try {
        const [fullNameCols] = await pool.query("SHOW COLUMNS FROM employees LIKE 'full_name'");
        if (fullNameCols.length === 0) {
          await pool.query(
            'ALTER TABLE employees ADD COLUMN full_name VARCHAR(150) NULL AFTER user_id'
          );
        }

        const [cols] = await pool.query("SHOW COLUMNS FROM employees LIKE 'profile_image'");
        if (cols.length === 0) {
          await pool.query(
            'ALTER TABLE employees ADD COLUMN profile_image VARCHAR(255) NULL AFTER basic_salary'
          );
        }
      } catch (error) {
        employeeSchemaPromise = null;
        throw error;
      }
    })();
  }
  return employeeSchemaPromise;
}

let userProfileSchemaPromise = null;

/**
 * Ensures the `users.phone` column exists on existing databases.
 */
async function ensureUserProfileSchema() {
  if (!userProfileSchemaPromise) {
    userProfileSchemaPromise = (async () => {
      try {
        const [cols] = await pool.query("SHOW COLUMNS FROM users LIKE 'phone'");
        if (cols.length === 0) {
          await pool.query('ALTER TABLE users ADD COLUMN phone VARCHAR(20) NULL AFTER email');
        }
      } catch (error) {
        userProfileSchemaPromise = null;
        throw error;
      }
    })();
  }
  return userProfileSchemaPromise;
}

let patientSchemaPromise = null;

/**
 * Ensures the `patients.nationality` column exists on existing databases.
 */
async function ensurePatientSchema() {
  if (!patientSchemaPromise) {
    patientSchemaPromise = (async () => {
      try {
        const [cols] = await pool.query("SHOW COLUMNS FROM patients LIKE 'nationality'");
        if (cols.length === 0) {
          await pool.query(
            'ALTER TABLE patients ADD COLUMN nationality VARCHAR(100) NULL AFTER gender'
          );
        }
      } catch (error) {
        patientSchemaPromise = null;
        throw error;
      }
    })();
  }
  return patientSchemaPromise;
}

let appointmentSchemaPromise = null;

/**
 * Ensures the `appointments.queue_number` column exists on existing databases.
 */
async function ensureAppointmentSchema() {
  if (!appointmentSchemaPromise) {
    appointmentSchemaPromise = (async () => {
      try {
        const [cols] = await pool.query("SHOW COLUMNS FROM appointments LIKE 'queue_number'");
        if (cols.length === 0) {
          await pool.query(
            'ALTER TABLE appointments ADD COLUMN queue_number INT NULL AFTER time_slot'
          );
        }
      } catch (error) {
        appointmentSchemaPromise = null;
        throw error;
      }
    })();
  }
  return appointmentSchemaPromise;
}

module.exports = {
  pool,
  testConnection,
  ensureDoctorSchema,
  ensureEmployeeSchema,
  ensureUserProfileSchema,
  ensurePatientSchema,
  ensureAppointmentSchema,
};
