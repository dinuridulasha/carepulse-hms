const { pool } = require('../config/db');
const { asyncHandler } = require('../utils/asyncHandler');

function buildDateFilter(column, startDate, endDate, existingConditions = []) {
  const conditions = [...existingConditions];
  const params = [];

  if (startDate) {
    conditions.push(`${column} >= ?`);
    params.push(startDate);
  }
  if (endDate) {
    conditions.push(`${column} <= ?`);
    params.push(endDate);
  }

  return {
    whereSql: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    andSql: conditions.length ? `AND ${conditions.join(' AND ')}` : '',
    params,
  };
}

const getDashboardSummary = asyncHandler(async (req, res) => {
  const [
    [patientStats],
    [appointmentStats],
    [revenueStats],
    [paymentStats],
    [labStats],
    [pharmacyStats],
    [admissionStats],
    [doctorStats],
  ] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) AS totalPatients,
              SUM(CASE WHEN patient_type = 'Inpatient' THEN 1 ELSE 0 END) AS inpatients,
              SUM(CASE WHEN patient_type = 'Outpatient' THEN 1 ELSE 0 END) AS outpatients
       FROM patients`
    ),
    pool.query(
      `SELECT COUNT(*) AS todaysAppointments,
              SUM(CASE WHEN status = 'Scheduled' THEN 1 ELSE 0 END) AS scheduledToday,
              SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completedToday
       FROM appointments
       WHERE appointment_date = CURDATE()`
    ),
    pool.query(
      `SELECT COALESCE(SUM(total_amount), 0) AS totalBilled,
              COUNT(*) AS totalBills
       FROM billing`
    ),
    pool.query(
      `SELECT COALESCE(SUM(amount_paid), 0) AS totalCollected,
              COALESCE(SUM(CASE WHEN DATE(paid_at) = CURDATE() THEN amount_paid ELSE 0 END), 0) AS todaysRevenue
       FROM payments`
    ),
    pool.query(
      `SELECT COUNT(*) AS pendingLabRequests
       FROM lab_tests
       WHERE status IN ('Requested', 'Sample Collected')`
    ),
    pool.query(
      `SELECT SUM(CASE WHEN stock_quantity <= reorder_level THEN 1 ELSE 0 END) AS lowStockCount,
              SUM(CASE WHEN expiry_date <= DATE_ADD(CURDATE(), INTERVAL 90 DAY) THEN 1 ELSE 0 END) AS expiringCount
       FROM pharmacy_inventory`
    ),
    pool.query(
      `SELECT COUNT(*) AS activeAdmissions
       FROM admissions
       WHERE status = 'Admitted'`
    ),
    pool.query('SELECT COUNT(*) AS totalDoctors FROM doctors'),
  ]);

  const totalBilled = Number(revenueStats[0].totalBilled || 0);
  const totalCollected = Number(paymentStats[0].totalCollected || 0);
  const lowStockCount = Number(pharmacyStats[0].lowStockCount || 0);
  const expiringCount = Number(pharmacyStats[0].expiringCount || 0);

  res.json({
    success: true,
    data: {
      totalPatients: Number(patientStats[0].totalPatients || 0),
      inpatients: Number(patientStats[0].inpatients || 0),
      outpatients: Number(patientStats[0].outpatients || 0),
      todaysAppointments: Number(appointmentStats[0].todaysAppointments || 0),
      scheduledToday: Number(appointmentStats[0].scheduledToday || 0),
      completedToday: Number(appointmentStats[0].completedToday || 0),
      revenueSummary: {
        totalBilled,
        totalCollected,
        pendingBalance: Number(Math.max(0, totalBilled - totalCollected).toFixed(2)),
        todaysRevenue: Number(paymentStats[0].todaysRevenue || 0),
      },
      pendingLabRequests: Number(labStats[0].pendingLabRequests || 0),
      pharmacyAlerts: {
        totalAlerts: lowStockCount + expiringCount,
        lowStockCount,
        expiringCount,
      },
      activeAdmissions: Number(admissionStats[0].activeAdmissions || 0),
      totalDoctors: Number(doctorStats[0].totalDoctors || 0),
    },
  });
});

const getPatientReport = asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;
  const dateFilter = buildDateFilter('DATE(created_at)', start_date, end_date);

  const [[byType], [byGender], [byBloodGroup], [recentPatients]] = await Promise.all([
    pool.query(
      `SELECT patient_type, COUNT(*) AS count FROM patients ${dateFilter.whereSql} GROUP BY patient_type`,
      dateFilter.params
    ),
    pool.query(
      `SELECT gender, COUNT(*) AS count FROM patients ${dateFilter.whereSql} GROUP BY gender`,
      dateFilter.params
    ),
    pool.query(
      `SELECT COALESCE(blood_group, 'Unknown') AS blood_group, COUNT(*) AS count FROM patients ${dateFilter.whereSql} GROUP BY blood_group`,
      dateFilter.params
    ),
    pool.query(
      `SELECT patient_id, full_name, gender, patient_type, phone, created_at
       FROM patients
       ${dateFilter.whereSql}
       ORDER BY created_at DESC
       LIMIT 50`,
      dateFilter.params
    ),
  ]);

  res.json({
    success: true,
    data: { byType, byGender, byBloodGroup, recentPatients },
  });
});

const getAppointmentReport = asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;
  const dateFilter = buildDateFilter('ap.appointment_date', start_date, end_date);

  const [[byStatus], [byDoctor], [byDepartment]] = await Promise.all([
    pool.query(
      `SELECT ap.status, COUNT(*) AS count FROM appointments ap ${dateFilter.whereSql} GROUP BY ap.status`,
      dateFilter.params
    ),
    pool.query(
      `SELECT d.doctor_id, COALESCE(NULLIF(d.full_name, ''), u.username) AS doctor_name, d.specialization,
              COUNT(ap.appointment_id) AS total_appointments
       FROM doctors d
       INNER JOIN users u ON d.user_id = u.user_id
       LEFT JOIN appointments ap ON ap.doctor_id = d.doctor_id ${dateFilter.andSql}
       GROUP BY d.doctor_id
       ORDER BY total_appointments DESC`,
      dateFilter.params
    ),
    pool.query(
      `SELECT dept.name AS department_name, COUNT(ap.appointment_id) AS total_appointments
       FROM departments dept
       LEFT JOIN doctors d ON d.department_id = dept.department_id
       LEFT JOIN appointments ap ON ap.doctor_id = d.doctor_id ${dateFilter.andSql}
       GROUP BY dept.department_id
       ORDER BY total_appointments DESC`,
      dateFilter.params
    ),
  ]);

  res.json({
    success: true,
    data: { byStatus, byDoctor, byDepartment },
  });
});

const getRevenueReport = asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;
  const billFilter = buildDateFilter('DATE(created_at)', start_date, end_date);
  const payFilter = buildDateFilter('DATE(pay.paid_at)', start_date, end_date);

  const [[categoryTotals], [byPaymentStatus], [byPaymentMethod], [recentPayments]] =
    await Promise.all([
      pool.query(
        `SELECT COALESCE(SUM(consultation_fee), 0) AS consultation_fee,
                COALESCE(SUM(lab_charges), 0) AS lab_charges,
                COALESCE(SUM(pharmacy_charges), 0) AS pharmacy_charges,
                COALESCE(SUM(admission_charges), 0) AS admission_charges,
                COALESCE(SUM(total_amount), 0) AS total_billed
         FROM billing
         ${billFilter.whereSql}`,
        billFilter.params
      ),
      pool.query(
        `SELECT payment_status, COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS amount
         FROM billing
         ${billFilter.whereSql}
         GROUP BY payment_status`,
        billFilter.params
      ),
      pool.query(
        `SELECT pay.payment_method, COUNT(*) AS count, COALESCE(SUM(pay.amount_paid), 0) AS total_paid
         FROM payments pay
         ${payFilter.whereSql}
         GROUP BY pay.payment_method`,
        payFilter.params
      ),
      pool.query(
        `SELECT pay.*, b.patient_id, p.full_name AS patient_name
         FROM payments pay
         INNER JOIN billing b ON pay.bill_id = b.bill_id
         INNER JOIN patients p ON b.patient_id = p.patient_id
         ${payFilter.whereSql}
         ORDER BY pay.paid_at DESC
         LIMIT 50`,
        payFilter.params
      ),
    ]);

  res.json({
    success: true,
    data: {
      categoryTotals: categoryTotals[0],
      byPaymentStatus,
      byPaymentMethod,
      recentPayments,
    },
  });
});

const getPharmacyReport = asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;
  const salesFilter = buildDateFilter('DATE(ps.sold_at)', start_date, end_date);

  const [[valuation], [lowStock], [expiringSoon], [topMedicines]] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) AS total_skus,
              COALESCE(SUM(stock_quantity), 0) AS total_units,
              COALESCE(SUM(stock_quantity * unit_price), 0) AS total_inventory_value
       FROM pharmacy_inventory`
    ),
    pool.query(
      'SELECT * FROM pharmacy_inventory WHERE stock_quantity <= reorder_level ORDER BY stock_quantity ASC'
    ),
    pool.query(
      'SELECT * FROM pharmacy_inventory WHERE expiry_date <= DATE_ADD(CURDATE(), INTERVAL 90 DAY) ORDER BY expiry_date ASC'
    ),
    pool.query(
      `SELECT pi.medicine_id, pi.name, pi.batch_no,
              COALESCE(SUM(ps.quantity), 0) AS units_sold,
              COALESCE(SUM(ps.total_price), 0) AS sales_revenue
       FROM pharmacy_inventory pi
       LEFT JOIN pharmacy_sales ps ON ps.medicine_id = pi.medicine_id ${salesFilter.andSql}
       GROUP BY pi.medicine_id
       ORDER BY units_sold DESC
       LIMIT 20`,
      salesFilter.params
    ),
  ]);

  res.json({
    success: true,
    data: {
      valuation: valuation[0],
      lowStock,
      expiringSoon,
      topMedicines,
    },
  });
});

const getLabReport = asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;
  const dateFilter = buildDateFilter('DATE(created_at)', start_date, end_date);

  const [[byStatus], [byTestName]] = await Promise.all([
    pool.query(
      `SELECT status, COUNT(*) AS count, COALESCE(SUM(test_charge), 0) AS total_charges
       FROM lab_tests
       ${dateFilter.whereSql}
       GROUP BY status`,
      dateFilter.params
    ),
    pool.query(
      `SELECT test_name, COUNT(*) AS count, COALESCE(SUM(test_charge), 0) AS total_revenue
       FROM lab_tests
       ${dateFilter.whereSql}
       GROUP BY test_name
       ORDER BY count DESC`,
      dateFilter.params
    ),
  ]);

  res.json({
    success: true,
    data: { byStatus, byTestName },
  });
});

const getStaffReport = asyncHandler(async (req, res) => {
  const { start_date, end_date } = req.query;
  const attendanceFilter =
    start_date || end_date
      ? buildDateFilter('date', start_date, end_date)
      : {
          whereSql: "WHERE DATE_FORMAT(date, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')",
          params: [],
        };

  const [[byDepartment], [byRole], [attendanceSummary]] = await Promise.all([
    pool.query(
      `SELECT COALESCE(dept.name, 'Unassigned') AS department_name,
              COUNT(e.employee_id) AS staff_count,
              COALESCE(SUM(e.basic_salary), 0) AS monthly_payroll
       FROM employees e
       LEFT JOIN departments dept ON e.department_id = dept.department_id
       GROUP BY dept.department_id`
    ),
    pool.query(
      `SELECT r.role_name, COUNT(u.user_id) AS user_count
       FROM roles r
       LEFT JOIN users u ON u.role_id = r.role_id
       GROUP BY r.role_id`
    ),
    pool.query(
      `SELECT status, COUNT(*) AS count
       FROM attendance_leaves
       ${attendanceFilter.whereSql}
       GROUP BY status`,
      attendanceFilter.params
    ),
  ]);

  res.json({
    success: true,
    data: { byDepartment, byRole, attendanceSummary },
  });
});

const getAuditLogs = asyncHandler(async (req, res) => {
  const { module, user_id, start_date, end_date, limit = 100 } = req.query;
  const conditions = [];
  const params = [];

  if (module) {
    conditions.push('al.module = ?');
    params.push(module);
  }
  if (user_id) {
    conditions.push('al.user_id = ?');
    params.push(user_id);
  }
  if (start_date) {
    conditions.push('DATE(al.timestamp) >= ?');
    params.push(start_date);
  }
  if (end_date) {
    conditions.push('DATE(al.timestamp) <= ?');
    params.push(end_date);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rowLimit = Math.min(500, Math.max(1, Number(limit) || 100));
  params.push(rowLimit);

  const [rows] = await pool.query(
    `SELECT al.*, u.username, u.email, r.role_name
     FROM audit_logs al
     LEFT JOIN users u ON al.user_id = u.user_id
     LEFT JOIN roles r ON u.role_id = r.role_id
     ${whereClause}
     ORDER BY al.timestamp DESC
     LIMIT ?`,
    params
  );

  res.json({ success: true, data: rows });
});

module.exports = {
  getDashboardSummary,
  getPatientReport,
  getAppointmentReport,
  getRevenueReport,
  getPharmacyReport,
  getLabReport,
  getStaffReport,
  getAuditLogs,
};
