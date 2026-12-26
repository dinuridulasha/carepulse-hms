const { pool } = require('../config/db');

/**
 * Runs a callback inside a MySQL transaction, committing on success
 * and rolling back automatically on error.
 */
async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Builds a parameterized SQL SET clause from an allowed field list and request body.
 * Returns null if no updatable fields are provided.
 */
function buildUpdateFields(body, allowedFields, jsonFields = []) {
  const updates = [];
  const values = [];

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
      updates.push(`${field} = ?`);
      if (jsonFields.includes(field) && body[field] !== null && typeof body[field] !== 'string') {
        values.push(JSON.stringify(body[field]));
      } else {
        values.push(body[field]);
      }
    }
  }

  if (updates.length === 0) {
    return null;
  }

  return {
    clause: updates.join(', '),
    values,
  };
}

module.exports = {
  withTransaction,
  buildUpdateFields,
};
