const { getConnection } = require("../config/db");

// Obtener todos los reclamos
async function getAll() {
  const conn = await getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT r.* FROM reclamos r`
    );
    return rows;
  } catch (error) {
    throw error;
  } finally {
    if (conn.release) conn.release();
  }
}

// Obtener reclamo por ID
async function getById(id) {
  const conn = await getConnection();
  try {
    const [rows] = await conn.execute(
      "SELECT * FROM reclamos WHERE id = ?",
      [id]
    );
    return rows[0];
  } catch (error) {
    throw error;
  } finally {
    if (conn.release) conn.release();
  }
}

// Crear reclamo
async function create(data) {
  const conn = await getConnection();
  try {
    const { detalles, fecha } = data;
    
    if (!detalles) {
      throw new Error("detalles es obligatorio");
    }

    await conn.execute(
      `INSERT INTO reclamos (detalles, fecha)
       VALUES (?, ?)`,
      [detalles, fecha ? new Date(fecha) : new Date()]
    );
  } catch (error) {
    throw error;
  } finally {
    if (conn.release) conn.release();
  }
}

// Actualizar reclamo
async function update(id, data) {
  const conn = await getConnection();
  try {
    const { detalles, fecha } = data;
    
    const updates = [];
    const valores = [];
    if (detalles !== undefined) { updates.push('detalles = ?'); valores.push(detalles); }
    if (fecha !== undefined) { updates.push('fecha = ?'); valores.push(fecha); }

    if (updates.length === 0) {
      return { affectedRows: 0 };
    }

    valores.push(id);
    const [result] = await conn.execute(
      `UPDATE reclamos SET ${updates.join(', ')} WHERE id = ?`,
      valores
    );
    return result;
  } catch (error) {
    throw error;
  } finally {
    if (conn.release) conn.release();
  }
}

// Eliminar reclamo
async function remove(id) {
  const conn = await getConnection();
  try {
    const [result] = await conn.execute(
      "DELETE FROM reclamos WHERE id = ?",
      [id]
    );
    return result;
  } catch (error) {
    throw error;
  } finally {
    if (conn.release) conn.release();
  }
}

module.exports = {
  getAll,
  getById,
  create,
  update,
  remove
};
