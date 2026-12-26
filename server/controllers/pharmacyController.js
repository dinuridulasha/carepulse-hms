const { pool } = require('../config/db');
const { asyncHandler, createHttpError } = require('../utils/asyncHandler');
const { withTransaction, buildUpdateFields } = require('../utils/dbHelpers');
const {
  assertFutureDate,
  assertNonNegativeNumber,
  assertPositiveInt,
  assertPositiveNumber,
  assertRequired,
  assertValidDate,
} = require('../utils/validators');

const getInventory = asyncHandler(async (req, res) => {
  const { search = '', low_stock, expiring_soon } = req.query;
  const conditions = [];
  const params = [];

  if (search.trim()) {
    const term = `%${search.trim()}%`;
    conditions.push('(name LIKE ? OR batch_no LIKE ?)');
    params.push(term, term);
  }
  if (low_stock === 'true') {
    conditions.push('stock_quantity <= reorder_level');
  }
  if (expiring_soon === 'true') {
    conditions.push('expiry_date <= DATE_ADD(CURDATE(), INTERVAL 90 DAY)');
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT *,
            (stock_quantity <= reorder_level) AS is_low_stock,
            (expiry_date < CURDATE()) AS is_expired,
            (expiry_date >= CURDATE() AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 90 DAY)) AS is_expiring_soon
     FROM pharmacy_inventory
     ${whereClause}
     ORDER BY expiry_date ASC, name ASC`,
    params
  );

  res.json({ success: true, data: rows });
});

const getAlerts = asyncHandler(async (req, res) => {
  const [[lowStock], [expiringSoon], [expired]] = await Promise.all([
    pool.query(
      'SELECT * FROM pharmacy_inventory WHERE stock_quantity <= reorder_level ORDER BY stock_quantity ASC'
    ),
    pool.query(
      'SELECT * FROM pharmacy_inventory WHERE expiry_date >= CURDATE() AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 90 DAY) ORDER BY expiry_date ASC'
    ),
    pool.query('SELECT * FROM pharmacy_inventory WHERE expiry_date < CURDATE() ORDER BY expiry_date ASC'),
  ]);

  res.json({
    success: true,
    data: {
      lowStock,
      expiringSoon,
      expired,
    },
  });
});

const addMedicine = asyncHandler(async (req, res) => {
  const {
    name,
    batch_no,
    stock_quantity = 0,
    unit_price,
    expiry_date,
    reorder_level = 20,
  } = req.body;

  assertRequired(name, 'Medicine name');
  assertRequired(batch_no, 'Batch number');
  assertNonNegativeNumber(stock_quantity, 'Stock quantity');
  assertPositiveNumber(unit_price, 'Unit price');
  assertFutureDate(expiry_date, 'Expiry date');
  assertNonNegativeNumber(reorder_level, 'Reorder level');

  try {
    const [result] = await pool.query(
      `INSERT INTO pharmacy_inventory
        (name, batch_no, stock_quantity, unit_price, expiry_date, reorder_level)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name.trim(), batch_no.trim(), stock_quantity, unit_price, expiry_date, reorder_level]
    );
    const [created] = await pool.query('SELECT * FROM pharmacy_inventory WHERE medicine_id = ?', [
      result.insertId,
    ]);
    req.auditAction = `ADD_MEDICINE ${name.trim()} (${batch_no.trim()})`;
    res.status(201).json({ success: true, data: created[0] });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw createHttpError(409, 'A medicine with this batch number already exists.');
    }
    throw error;
  }
});

const updateMedicine = asyncHandler(async (req, res) => {
  if (req.body.name !== undefined) assertRequired(req.body.name, 'Medicine name');
  if (req.body.batch_no !== undefined) assertRequired(req.body.batch_no, 'Batch number');
  if (req.body.stock_quantity !== undefined) {
    assertNonNegativeNumber(req.body.stock_quantity, 'Stock quantity');
  }
  if (req.body.unit_price !== undefined) assertPositiveNumber(req.body.unit_price, 'Unit price');
  if (req.body.expiry_date !== undefined) assertValidDate(req.body.expiry_date, 'Expiry date');
  if (req.body.reorder_level !== undefined) {
    assertNonNegativeNumber(req.body.reorder_level, 'Reorder level');
  }

  const built = buildUpdateFields(req.body, [
    'name',
    'batch_no',
    'stock_quantity',
    'unit_price',
    'expiry_date',
    'reorder_level',
  ]);
  if (!built) {
    throw createHttpError(400, 'No valid medicine fields provided.');
  }

  const [result] = await pool.query(
    `UPDATE pharmacy_inventory SET ${built.clause} WHERE medicine_id = ?`,
    [...built.values, req.params.id]
  );
  if (result.affectedRows === 0) {
    throw createHttpError(404, 'Medicine not found.');
  }

  const [updated] = await pool.query('SELECT * FROM pharmacy_inventory WHERE medicine_id = ?', [
    req.params.id,
  ]);
  req.auditAction = `UPDATE_MEDICINE #${req.params.id}`;
  res.json({ success: true, data: updated[0] });
});

const deleteMedicine = asyncHandler(async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM pharmacy_inventory WHERE medicine_id = ?', [
      req.params.id,
    ]);
    if (result.affectedRows === 0) {
      throw createHttpError(404, 'Medicine not found.');
    }
    req.auditAction = `DELETE_MEDICINE #${req.params.id}`;
    res.json({ success: true, message: 'Medicine deleted successfully.' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      throw createHttpError(409, 'Cannot delete medicine with recorded pharmacy sales.');
    }
    throw error;
  }
});

const getSales = asyncHandler(async (req, res) => {
  const { patient_id } = req.query;
  const whereClause = patient_id ? 'WHERE ps.patient_id = ?' : '';
  const params = patient_id ? [patient_id] : [];

  const [rows] = await pool.query(
    `SELECT ps.*, p.full_name AS patient_name, pi.name AS medicine_name, pi.batch_no, pi.unit_price
     FROM pharmacy_sales ps
     INNER JOIN patients p ON ps.patient_id = p.patient_id
     INNER JOIN pharmacy_inventory pi ON ps.medicine_id = pi.medicine_id
     ${whereClause}
     ORDER BY ps.sold_at DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

/**
 * POST /api/pharmacy/sales
 * Processes one or more prescribed medicines for a patient inside a transaction,
 * verifying expiry and stock availability and auto-deducting inventory.
 */
const recordSale = asyncHandler(async (req, res) => {
  const { patient_id, medicine_id, quantity, items } = req.body;
  const lineItems = Array.isArray(items) && items.length > 0
    ? items
    : medicine_id && quantity
      ? [{ medicine_id, quantity }]
      : [];

  if (!patient_id || lineItems.length === 0) {
    throw createHttpError(400, 'patient_id and at least one medicine item (medicine_id, quantity) are required.');
  }

  const createdSales = await withTransaction(async (conn) => {
    const [patients] = await conn.query(
      'SELECT patient_id FROM patients WHERE patient_id = ? LIMIT 1',
      [patient_id]
    );
    if (patients.length === 0) {
      throw createHttpError(404, 'Patient not found.');
    }

    const sales = [];
    for (const item of lineItems) {
      const qty = Number(item.quantity);
      if (!item.medicine_id || !Number.isInteger(qty) || qty <= 0) {
        throw createHttpError(400, 'Each dispensed item requires a positive integer quantity.');
      }

      const [medRows] = await conn.query(
        'SELECT * FROM pharmacy_inventory WHERE medicine_id = ? FOR UPDATE',
        [item.medicine_id]
      );
      if (medRows.length === 0) {
        throw createHttpError(404, `Medicine #${item.medicine_id} not found.`);
      }

      const med = medRows[0];
      if (new Date(med.expiry_date) < new Date(new Date().toISOString().slice(0, 10))) {
        throw createHttpError(400, `Medicine "${med.name}" (${med.batch_no}) is expired.`);
      }
      if (med.stock_quantity < qty) {
        throw createHttpError(
          400,
          `Insufficient stock for "${med.name}". Available: ${med.stock_quantity}, requested: ${qty}.`
        );
      }

      const totalPrice = Number((Number(med.unit_price) * qty).toFixed(2));
      await conn.query(
        'UPDATE pharmacy_inventory SET stock_quantity = stock_quantity - ? WHERE medicine_id = ?',
        [qty, med.medicine_id]
      );

      const [saleRes] = await conn.query(
        'INSERT INTO pharmacy_sales (patient_id, medicine_id, quantity, total_price) VALUES (?, ?, ?, ?)',
        [patient_id, med.medicine_id, qty, totalPrice]
      );

      const [saleRows] = await conn.query('SELECT * FROM pharmacy_sales WHERE sale_id = ?', [
        saleRes.insertId,
      ]);
      sales.push(saleRows[0]);
    }
    return sales;
  });

  req.auditAction = `DISPENSE_PHARMACY_SALE (Patient #${patient_id}, Items: ${createdSales.length})`;
  res.status(201).json({ success: true, data: createdSales });
});

module.exports = {
  getInventory,
  getAlerts,
  addMedicine,
  updateMedicine,
  deleteMedicine,
  getSales,
  recordSale,
};
