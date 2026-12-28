-- ============================================================================
-- Hospital Management System (HMS) - Complete MySQL Schema
-- Database: hms_db
-- Engine: InnoDB | Charset: utf8mb4
-- ============================================================================

CREATE DATABASE IF NOT EXISTS hms_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE hms_db;

-- ----------------------------------------------------------------------------
-- 1. roles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  role_id INT AUTO_INCREMENT PRIMARY KEY,
  role_name VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(20) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id INT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_role
    FOREIGN KEY (role_id) REFERENCES roles(role_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_users_role_id (role_id),
  INDEX idx_users_is_active (is_active)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. departments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
  department_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. doctors
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS doctors (
  doctor_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  full_name VARCHAR(150) NULL,
  department_id INT NOT NULL,
  specialization VARCHAR(150) NOT NULL,
  consultation_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  schedule_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_doctors_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_doctors_department
    FOREIGN KEY (department_id) REFERENCES departments(department_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_doctors_department_id (department_id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. patients
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS patients (
  patient_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  dob DATE NOT NULL,
  gender ENUM('Male', 'Female', 'Other') NOT NULL,
  nationality VARCHAR(100) NULL,
  phone VARCHAR(20) NOT NULL,
  address TEXT NULL,
  blood_group ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NULL,
  emergency_contact VARCHAR(150) NULL,
  patient_type ENUM('Inpatient', 'Outpatient') NOT NULL DEFAULT 'Outpatient',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_patients_full_name (full_name),
  INDEX idx_patients_phone (phone),
  INDEX idx_patients_type (patient_type)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. admissions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admissions (
  admission_id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  ward_bed_no VARCHAR(50) NOT NULL,
  admit_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  discharge_date DATETIME NULL,
  status ENUM('Admitted', 'Discharged', 'Transferred') NOT NULL DEFAULT 'Admitted',
  daily_charge DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_admissions_patient
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_admissions_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_admissions_patient_id (patient_id),
  INDEX idx_admissions_status (status)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. appointments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
  appointment_id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  appointment_date DATE NOT NULL,
  time_slot VARCHAR(30) NOT NULL,
  queue_number INT NULL,
  status ENUM('Scheduled', 'Completed', 'Cancelled', 'Rescheduled') NOT NULL DEFAULT 'Scheduled',
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_appointments_patient
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_appointments_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_appointments_date (appointment_date),
  INDEX idx_appointments_doctor_date (doctor_id, appointment_date),
  INDEX idx_appointments_status (status)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. medical_records
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS medical_records (
  record_id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  appointment_id INT NULL,
  diagnosis TEXT NOT NULL,
  prescriptions_json JSON NULL,
  treatment_history TEXT NULL,
  attachment_url VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_medical_records_patient
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_medical_records_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_medical_records_appointment
    FOREIGN KEY (appointment_id) REFERENCES appointments(appointment_id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_medical_records_patient_id (patient_id),
  INDEX idx_medical_records_doctor_id (doctor_id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 9. lab_tests
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lab_tests (
  test_id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  doctor_id INT NOT NULL,
  test_name VARCHAR(150) NOT NULL,
  sample_collected_at DATETIME NULL,
  result_data TEXT NULL,
  test_charge DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  status ENUM('Requested', 'Sample Collected', 'Completed') NOT NULL DEFAULT 'Requested',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_lab_tests_patient
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_lab_tests_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_lab_tests_patient_id (patient_id),
  INDEX idx_lab_tests_status (status)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 10. pharmacy_inventory
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pharmacy_inventory (
  medicine_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  batch_no VARCHAR(80) NOT NULL UNIQUE,
  stock_quantity INT NOT NULL DEFAULT 0,
  unit_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  expiry_date DATE NOT NULL,
  reorder_level INT NOT NULL DEFAULT 20,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_pharmacy_name (name),
  INDEX idx_pharmacy_expiry (expiry_date)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 11. pharmacy_sales
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pharmacy_sales (
  sale_id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  medicine_id INT NOT NULL,
  quantity INT NOT NULL,
  total_price DECIMAL(10, 2) NOT NULL,
  sold_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pharmacy_sales_patient
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_pharmacy_sales_medicine
    FOREIGN KEY (medicine_id) REFERENCES pharmacy_inventory(medicine_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_pharmacy_sales_patient_id (patient_id),
  INDEX idx_pharmacy_sales_sold_at (sold_at)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 12. billing
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS billing (
  bill_id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  consultation_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  lab_charges DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  pharmacy_charges DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  admission_charges DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  payment_status ENUM('Pending', 'Paid', 'Partial') NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_billing_patient
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_billing_patient_id (patient_id),
  INDEX idx_billing_payment_status (payment_status)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 13. payments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  payment_id INT AUTO_INCREMENT PRIMARY KEY,
  bill_id INT NOT NULL,
  amount_paid DECIMAL(10, 2) NOT NULL,
  payment_method ENUM('Cash', 'Card', 'Bank Transfer', 'Insurance', 'Mobile Payment') NOT NULL DEFAULT 'Cash',
  paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_bill
    FOREIGN KEY (bill_id) REFERENCES billing(bill_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_payments_bill_id (bill_id),
  INDEX idx_payments_paid_at (paid_at)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 14. employees
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS employees (
  employee_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  full_name VARCHAR(150) NULL,
  department_id INT NULL,
  designation VARCHAR(100) NOT NULL,
  join_date DATE NOT NULL,
  basic_salary DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  profile_image VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_employees_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_employees_department
    FOREIGN KEY (department_id) REFERENCES departments(department_id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_employees_department_id (department_id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 15. attendance_leaves
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance_leaves (
  record_id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id INT NOT NULL,
  date DATE NOT NULL,
  status ENUM('Present', 'Absent', 'Leave') NOT NULL DEFAULT 'Present',
  leave_reason VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_attendance_employee
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  UNIQUE KEY uq_attendance_employee_date (employee_id, date),
  INDEX idx_attendance_date (date)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 16. audit_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  log_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(255) NOT NULL,
  module VARCHAR(100) NOT NULL,
  timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_logs_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_audit_logs_module (module),
  INDEX idx_audit_logs_timestamp (timestamp)
) ENGINE=InnoDB;
