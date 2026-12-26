-- ============================================================================
-- Hospital Management System (HMS) - Seed Data (Sri Lankan Rupees - Rs.)
-- Database: hms_db
--
-- Default Password for ALL seeded accounts: Hms@2026!
-- (Bcrypt cost factor 10 hashes generated via bcryptjs)
-- ============================================================================

USE hms_db;

-- ----------------------------------------------------------------------------
-- 1. Roles (All 7 System Roles)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO roles (role_id, role_name, description) VALUES
  (1, 'Administrator', 'Full system administration, user management, and audit oversight'),
  (2, 'Doctor', 'Clinical consultations, EMR diagnoses, prescriptions, and lab requests'),
  (3, 'Nurse', 'Inpatient care, vitals, ward management, and admission assistance'),
  (4, 'Receptionist', 'Patient registration, appointment scheduling, and front-desk billing'),
  (5, 'Laboratory Staff', 'Sample collection tracking and diagnostic lab result entry'),
  (6, 'Pharmacist', 'Medicine inventory management and prescription dispensing'),
  (7, 'Accountant', 'Billing reconciliation, payment processing, and financial reporting');

-- ----------------------------------------------------------------------------
-- 2. Users (Default Login Credentials for All 7 Roles + Additional Doctors)
--    Password for every account below: Hms@2026!
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO users (user_id, username, email, password_hash, role_id, is_active) VALUES
  (1, 'admin', 'admin@hms.local', '$2a$10$RhEjLuzqS7zTUiMRme/fk.XK0EfrTKGwrs6WfttC6Bt.wu28/cX.K', 1, TRUE),
  (2, 'dr_carter', 'carter@hms.local', '$2a$10$Ko/40KUq2XSXnRcu3gsvQO3UVWhaq4ZV/2NVIxesfBz7kNUoEAA4G', 2, TRUE),
  (3, 'dr_patel', 'patel@hms.local', '$2a$10$PcMToLItoIqFrbThWHw2g.fu7wE/1ma7Ow61jOSLObp8TRg5cfuju', 2, TRUE),
  (4, 'dr_silva', 'silva@hms.local', '$2a$10$eTzTdZGFt3fGbKWCS.aQlOhU6yjuja/KpP5MXIWLWY6iKILY8nMoq', 2, TRUE),
  (5, 'nurse_claire', 'claire@hms.local', '$2a$10$6QqJNYM.Oe8NxOBUo6jtw.mVhKkT0AAhffJYPO1G94ve0QOd3pe.C', 3, TRUE),
  (6, 'reception_maya', 'maya@hms.local', '$2a$10$iWZkkP0oeojQ4xKCAhY.zuvu.kokTt1LUYkPKdlv0sglWvDOGHLOm', 4, TRUE),
  (7, 'lab_liam', 'liam@hms.local', '$2a$10$.2MDWyUe9fiRC3z5PAT7sOwcmoMVAHjKFF1TXtRQ9APS77kQ1.QfC', 5, TRUE),
  (8, 'pharm_noah', 'noah@hms.local', '$2a$10$A2rT/jcTYuAE9XsZO1Fds.V4b09Bn6CcVW0mC9y7e7CfNIG71j7la', 6, TRUE),
  (9, 'acct_olivia', 'olivia@hms.local', '$2a$10$A8BAhA3DY0ZswMTEvR92EeAL.oo4ukFq0JYTtpAmBQtHsQlK3hB.G', 7, TRUE);

-- ----------------------------------------------------------------------------
-- 3. Departments
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO departments (department_id, name, description) VALUES
  (1, 'Cardiology', 'Diagnosis and treatment of heart and cardiovascular disorders'),
  (2, 'Neurology', 'Care for brain, spinal cord, and nervous system conditions'),
  (3, 'Pediatrics', 'Medical care for infants, children, and adolescents'),
  (4, 'General Medicine', 'Primary adult care, preventive medicine, and chronic disease management'),
  (5, 'Orthopedics', 'Musculoskeletal injuries, joint care, and orthopedic surgery'),
  (6, 'Pathology & Diagnostics', 'Clinical laboratory testing and diagnostic investigations');

-- ----------------------------------------------------------------------------
-- 4. Doctors (Consultation Fees in Rs.)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO doctors (doctor_id, user_id, full_name, department_id, specialization, consultation_fee, schedule_json) VALUES
  (
    1,
    2,
    'Dr. Nimal Carter',
    1,
    'Interventional Cardiologist',
    3500.00,
    '{"Monday": ["09:00-13:00"], "Wednesday": ["09:00-13:00", "14:00-17:00"], "Friday": ["09:00-12:30"]}'
  ),
  (
    2,
    3,
    'Dr. Priya Patel',
    3,
    'Senior Pediatrician',
    3000.00,
    '{"Tuesday": ["08:30-13:30"], "Thursday": ["08:30-13:30"], "Saturday": ["09:00-12:00"]}'
  ),
  (
    3,
    4,
    'Dr. Kasun Silva',
    4,
    'Consultant Physician (Internal Medicine)',
    2500.00,
    '{"Monday": ["10:00-16:00"], "Tuesday": ["10:00-16:00"], "Thursday": ["10:00-16:00"]}'
  );

-- ----------------------------------------------------------------------------
-- 5. Employees (Basic Salaries in Rs.)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO employees (employee_id, user_id, department_id, designation, join_date, basic_salary) VALUES
  (1, 1, 4, 'Hospital Administrator', '2023-01-10', 145000.00),
  (2, 2, 1, 'Chief Cardiologist', '2023-03-15', 180000.00),
  (3, 3, 3, 'Senior Pediatrician', '2023-06-01', 165000.00),
  (4, 4, 4, 'Consultant Physician', '2024-01-20', 155000.00),
  (5, 5, 1, 'Head Ward Nurse', '2023-04-12', 85000.00),
  (6, 6, 4, 'Front Desk Coordinator', '2024-02-05', 65000.00),
  (7, 7, 6, 'Senior Lab Technologist', '2023-09-18', 82000.00),
  (8, 8, 4, 'Chief Pharmacist', '2023-07-22', 98000.00),
  (9, 9, 4, 'Senior Hospital Accountant', '2023-05-08', 95000.00);

-- ----------------------------------------------------------------------------
-- 6. Pharmacy Inventory (Sample Medicines - Unit Prices in Rs.)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO pharmacy_inventory (medicine_id, name, batch_no, stock_quantity, unit_price, expiry_date, reorder_level) VALUES
  (1, 'Paracetamol 500mg', 'BATCH-PCM-2026A', 500, 25.00, '2028-06-30', 100),
  (2, 'Amoxicillin 500mg', 'BATCH-AMX-2026B', 240, 85.00, '2027-11-15', 60),
  (3, 'Atorvastatin 20mg', 'BATCH-ATV-2026C', 180, 120.00, '2028-03-31', 50),
  (4, 'Metformin 850mg', 'BATCH-MET-2026D', 320, 45.00, '2028-09-20', 80),
  (5, 'Omeprazole 20mg', 'BATCH-OMP-2026E', 260, 60.00, '2027-12-31', 60),
  (6, 'Azithromycin 250mg', 'BATCH-AZM-2026F', 150, 165.00, '2027-08-15', 40),
  (7, 'Salbutamol Inhaler 100mcg', 'BATCH-SLB-2026G', 45, 450.00, '2027-10-10', 15),
  (8, 'Ceftriaxone 1g Injection', 'BATCH-CEF-2026H', 90, 390.00, '2027-07-01', 25);

-- ----------------------------------------------------------------------------
-- 7. Sample Patients
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO patients (patient_id, full_name, dob, gender, phone, address, blood_group, emergency_contact, patient_type) VALUES
  (1, 'Ruwan Perera', '1982-05-14', 'Male', '+94-77-555-0101', '42 Galle Road, Colombo 03', 'O+', 'Nimali Perera (+94-77-555-0199)', 'Outpatient'),
  (2, 'Sanduni Jayawardena', '1991-11-28', 'Female', '+94-71-555-0102', '19 Temple Road, Kandy', 'A+', 'Kamal Jayawardena (+94-71-555-0188)', 'Inpatient');

-- ----------------------------------------------------------------------------
-- 8. Sample Laboratory Tests (Charges in Rs.)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO lab_tests (test_id, patient_id, doctor_id, test_name, sample_collected_at, result_data, test_charge, status) VALUES
  (1, 1, 3, 'Complete Blood Count (CBC)', NOW(), 'Hemoglobin: 14.2 g/dL; WBC: 6,800 /uL; Platelets: 245,000 /uL — Normal', 1500.00, 'Completed'),
  (2, 2, 1, 'Lipid Profile', NOW(), NULL, 2800.00, 'Sample Collected'),
  (3, 2, 1, 'Cardiac Troponin I & ECG Panel', NULL, NULL, 4500.00, 'Requested');
