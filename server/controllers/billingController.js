const { pool } = require('../config/db');
const { asyncHandler, createHttpError } = require('../utils/asyncHandler');
const { withTransaction } = require('../utils/dbHelpers');
const {
  assertEnum,
  assertNonNegativeNumber,
  assertPositiveInt,
  assertPositiveNumber,
} = require('../utils/validators');

const VALID_PAYMENT_METHODS = ['Cash', 'Card', 'Bank Transfer', 'Insurance', 'Mobile Payment'];

/**
 * Computes itemized charges for a patient from appointments, lab_tests,
 * pharmacy_sales, and admissions.
 */
async function computePatientCharges(conn, patientId) {
  const [[consultRows], [labRows], [pharmacyRows], [admissionRows]] = await Promise.all([
    conn.query(
      `SELECT COALESCE(SUM(d.consultation_fee), 0) AS total
       FROM appointments ap
       INNER JOIN doctors d ON ap.doctor_id = d.doctor_id
       WHERE ap.patient_id = ? AND ap.status = 'Completed'`,
      [patientId]
    ),
    conn.query(
      'SELECT COALESCE(SUM(test_charge), 0) AS total FROM lab_tests WHERE patient_id = ?',
      [patientId]
    ),
    conn.query(
      'SELECT COALESCE(SUM(total_price), 0) AS total FROM pharmacy_sales WHERE patient_id = ?',
      [patientId]
    ),
    conn.query(
      `SELECT COALESCE(SUM(
          GREATEST(1, DATEDIFF(COALESCE(discharge_date, NOW()), admit_date)) * daily_charge
       ), 0) AS total
       FROM admissions
       WHERE patient_id = ?`,
      [patientId]
    ),
  ]);

  const consultation_fee = Number(Number(consultRows[0].total).toFixed(2));
  const lab_charges = Number(Number(labRows[0].total).toFixed(2));
  const pharmacy_charges = Number(Number(pharmacyRows[0].total).toFixed(2));
  const admission_charges = Number(Number(admissionRows[0].total).toFixed(2));
  const total_amount = Number(
    (consultation_fee + lab_charges + pharmacy_charges + admission_charges).toFixed(2)
  );

  return {
    consultation_fee,
    lab_charges,
    pharmacy_charges,
    admission_charges,
    total_amount,
  };
}

const getAllBills = asyncHandler(async (req, res) => {
  const { payment_status, patient_id } = req.query;
  const conditions = [];
  const params = [];

  if (payment_status) {
    conditions.push('b.payment_status = ?');
    params.push(payment_status);
  }
  if (patient_id) {
    conditions.push('b.patient_id = ?');
    params.push(patient_id);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT b.*, p.full_name AS patient_name, p.phone AS patient_phone,
            COALESCE(SUM(pay.amount_paid), 0) AS amount_paid
     FROM billing b
     INNER JOIN patients p ON b.patient_id = p.patient_id
     LEFT JOIN payments pay ON pay.bill_id = b.bill_id
     ${whereClause}
     GROUP BY b.bill_id
     ORDER BY b.created_at DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

const getBillById = asyncHandler(async (req, res) => {
  const [bills] = await pool.query(
    `SELECT b.*, p.full_name AS patient_name, p.phone AS patient_phone, p.address AS patient_address
     FROM billing b
     INNER JOIN patients p ON b.patient_id = p.patient_id
     WHERE b.bill_id = ?
     LIMIT 1`,
    [req.params.id]
  );

  if (bills.length === 0) {
    throw createHttpError(404, 'Bill not found.');
  }

  const [payments] = await pool.query(
    'SELECT * FROM payments WHERE bill_id = ? ORDER BY paid_at DESC',
    [req.params.id]
  );

  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount_paid), 0);

  res.json({
    success: true,
    data: {
      ...bills[0],
      amount_paid: Number(totalPaid.toFixed(2)),
      balance_due: Number(Math.max(0, Number(bills[0].total_amount) - totalPaid).toFixed(2)),
      payments,
    },
  });
});

const calculatePatientCharges = asyncHandler(async (req, res) => {
  const { patientId } = req.params;
  const [patients] = await pool.query(
    'SELECT patient_id, full_name FROM patients WHERE patient_id = ? LIMIT 1',
    [patientId]
  );
  if (patients.length === 0) {
    throw createHttpError(404, 'Patient not found.');
  }

  const charges = await computePatientCharges(pool, patientId);
  res.json({
    success: true,
    data: {
      patient: patients[0],
      ...charges,
    },
  });
});

const createBill = asyncHandler(async (req, res) => {
  const { patient_id } = req.body;
  assertPositiveInt(patient_id, 'patient_id');
  if (req.body.consultation_fee !== undefined) {
    assertNonNegativeNumber(req.body.consultation_fee, 'Consultation fee');
  }
  if (req.body.lab_charges !== undefined) {
    assertNonNegativeNumber(req.body.lab_charges, 'Lab charges');
  }
  if (req.body.pharmacy_charges !== undefined) {
    assertNonNegativeNumber(req.body.pharmacy_charges, 'Pharmacy charges');
  }
  if (req.body.admission_charges !== undefined) {
    assertNonNegativeNumber(req.body.admission_charges, 'Admission charges');
  }

  const [patients] = await pool.query(
    'SELECT patient_id FROM patients WHERE patient_id = ? LIMIT 1',
    [patient_id]
  );
  if (patients.length === 0) {
    throw createHttpError(404, 'Patient not found.');
  }

  const computed = await computePatientCharges(pool, patient_id);
  const consultation_fee =
    req.body.consultation_fee !== undefined
      ? Number(req.body.consultation_fee)
      : computed.consultation_fee;
  const lab_charges =
    req.body.lab_charges !== undefined ? Number(req.body.lab_charges) : computed.lab_charges;
  const pharmacy_charges =
    req.body.pharmacy_charges !== undefined
      ? Number(req.body.pharmacy_charges)
      : computed.pharmacy_charges;
  const admission_charges =
    req.body.admission_charges !== undefined
      ? Number(req.body.admission_charges)
      : computed.admission_charges;
  const total_amount = Number(
    (consultation_fee + lab_charges + pharmacy_charges + admission_charges).toFixed(2)
  );

  const [result] = await pool.query(
    `INSERT INTO billing
      (patient_id, consultation_fee, lab_charges, pharmacy_charges, admission_charges, total_amount, payment_status)
     VALUES (?, ?, ?, ?, ?, ?, 'Pending')`,
    [
      patient_id,
      consultation_fee,
      lab_charges,
      pharmacy_charges,
      admission_charges,
      total_amount,
    ]
  );

  const [created] = await pool.query('SELECT * FROM billing WHERE bill_id = ?', [result.insertId]);
  req.auditAction = `CREATE_BILL #${result.insertId} (Total: ${total_amount})`;

  res.status(201).json({ success: true, data: created[0] });
});

const recordPayment = asyncHandler(async (req, res) => {
  const billId = req.params.id || req.body.bill_id;
  const { amount_paid, payment_method = 'Cash' } = req.body;

  assertPositiveInt(billId, 'bill_id');
  assertPositiveNumber(amount_paid, 'Payment amount');
  assertEnum(payment_method, VALID_PAYMENT_METHODS, 'payment method');

  const result = await withTransaction(async (conn) => {
    const [bills] = await conn.query('SELECT * FROM billing WHERE bill_id = ? FOR UPDATE', [
      billId,
    ]);
    if (bills.length === 0) {
      throw createHttpError(404, 'Bill not found.');
    }

    const bill = bills[0];
    const [paidRows] = await conn.query(
      'SELECT COALESCE(SUM(amount_paid), 0) AS total_paid FROM payments WHERE bill_id = ?',
      [billId]
    );
    const previouslyPaid = Number(paidRows[0].total_paid);
    const totalAmount = Number(bill.total_amount);
    const remaining = Number((totalAmount - previouslyPaid).toFixed(2));
    const paymentAmount = Number(Number(amount_paid).toFixed(2));

    if (remaining <= 0) {
      throw createHttpError(400, 'This invoice is already fully paid.');
    }
    if (paymentAmount > remaining) {
      throw createHttpError(
        400,
        `Payment exceeds remaining balance (${remaining.toFixed(2)}).`
      );
    }

    const [payRes] = await conn.query(
      'INSERT INTO payments (bill_id, amount_paid, payment_method) VALUES (?, ?, ?)',
      [billId, paymentAmount, payment_method]
    );

    const newTotalPaid = Number((previouslyPaid + paymentAmount).toFixed(2));
    const nextStatus = newTotalPaid >= totalAmount ? 'Paid' : 'Partial';

    await conn.query('UPDATE billing SET payment_status = ? WHERE bill_id = ?', [
      nextStatus,
      billId,
    ]);

    const [paymentRows] = await conn.query('SELECT * FROM payments WHERE payment_id = ?', [
      payRes.insertId,
    ]);
    const [updatedBill] = await conn.query('SELECT * FROM billing WHERE bill_id = ?', [billId]);

    return {
      payment: paymentRows[0],
      bill: updatedBill[0],
    };
  });

  req.auditAction = `RECORD_PAYMENT Bill #${billId} (${amount_paid} via ${payment_method})`;
  res.status(201).json({ success: true, data: result });
});

const deleteBill = asyncHandler(async (req, res) => {
  const [bills] = await pool.query('SELECT payment_status FROM billing WHERE bill_id = ? LIMIT 1', [
    req.params.id,
  ]);
  if (bills.length === 0) {
    throw createHttpError(404, 'Bill not found.');
  }
  if (bills[0].payment_status !== 'Pending') {
    throw createHttpError(409, 'Only pending bills without payments can be deleted.');
  }

  await pool.query('DELETE FROM billing WHERE bill_id = ?', [req.params.id]);
  req.auditAction = `DELETE_BILL #${req.params.id}`;
  res.json({ success: true, message: 'Bill deleted successfully.' });
});

module.exports = {
  getAllBills,
  getBillById,
  calculatePatientCharges,
  createBill,
  recordPayment,
  deleteBill,
};
