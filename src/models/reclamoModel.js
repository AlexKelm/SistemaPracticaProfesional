const { getConnection, pool } = require("../config/db");

function validationError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeVisitId(value) {
  if (value === undefined || value === null || value === "") return null;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw validationError("visita_tecnica_id debe ser un entero positivo");
  }
  return id;
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function validateVisitAssociation(conn, reclamoId, visitId) {
  if (visitId === null) return;

  const [visitas] = await conn.execute(
    "SELECT id, orden_servicio_id FROM visita_tecnica WHERE id = ?",
    [visitId]
  );
  if (!visitas.length) {
    throw validationError("La visita técnica seleccionada no existe", 404);
  }

  if (reclamoId !== null) {
    const [ordenes] = await conn.execute(
      "SELECT id FROM orden_servicio WHERE reclamos_id = ?",
      [reclamoId]
    );
    if (ordenes.length && !ordenes.some((orden) => Number(orden.id) === Number(visitas[0].orden_servicio_id))) {
      throw validationError("La visita técnica debe pertenecer a una orden vinculada al reclamo");
    }
  }
}

// Obtener todos los reclamos
async function getAll() {
  const conn = await getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT r.*, v.fecha_visita, v.estado AS visita_estado,
              v.orden_servicio_id
       FROM reclamos r
       LEFT JOIN visita_tecnica v ON v.id = r.visita_tecnica_id
       ORDER BY r.fecha DESC, r.id DESC`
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
      `SELECT r.*, v.fecha_visita, v.estado AS visita_estado,
              v.orden_servicio_id
       FROM reclamos r
       LEFT JOIN visita_tecnica v ON v.id = r.visita_tecnica_id
       WHERE r.id = ?`,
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
  const input = data || {};
  const { detalles, fecha } = input;
  if (typeof detalles !== "string" || !detalles.trim()) {
    throw validationError("detalles es obligatorio");
  }
  if (detalles.trim().length > 400) {
    throw validationError("detalles no puede superar 400 caracteres");
  }
  if (!isValidDate(fecha)) {
    throw validationError("fecha es obligatoria y debe ser una fecha válida");
  }
  const visitaId = normalizeVisitId(input.visita_tecnica_id);
  const conn = await getConnection();
  try {
    await validateVisitAssociation(conn, null, visitaId);

    return await conn.execute(
      `INSERT INTO reclamos (detalles, fecha, visita_tecnica_id)
       VALUES (?, ?, ?)`,
      [detalles.trim(), fecha, visitaId]
    );
  } finally {
    if (conn.release) conn.release();
  }
}

// Actualizar reclamo
async function update(id, data) {
  const conn = await getConnection();
  try {
    const { detalles, fecha } = data || {};
    const updates = [];
    const valores = [];
    if (detalles !== undefined) {
      if (typeof detalles !== "string" || !detalles.trim()) {
        throw validationError("detalles debe ser texto no vacío");
      }
      if (detalles.trim().length > 400) {
        throw validationError("detalles no puede superar 400 caracteres");
      }
      updates.push("detalles = ?");
      valores.push(detalles.trim());
    }
    if (fecha !== undefined) {
      if (!isValidDate(fecha)) {
        throw validationError("fecha debe tener formato YYYY-MM-DD y ser válida");
      }
      updates.push('fecha = ?');
      valores.push(fecha);
    }
    if (data && Object.prototype.hasOwnProperty.call(data, "visita_tecnica_id")) {
      const visitaId = normalizeVisitId(data.visita_tecnica_id);
      const [existing] = await conn.execute(
        "SELECT visita_tecnica_id FROM reclamos WHERE id = ?",
        [id]
      );
      if (!existing.length) return { affectedRows: 0 };
      const currentVisitId = existing[0].visita_tecnica_id === null
        ? null
        : Number(existing[0].visita_tecnica_id);
      if (currentVisitId !== visitaId) {
        await validateVisitAssociation(conn, id, visitaId);
      }
      updates.push("visita_tecnica_id = ?");
      valores.push(visitaId);
    }

    if (updates.length === 0) {
      return { affectedRows: 0 };
    }

    valores.push(id);
    const [result] = await conn.execute(
      `UPDATE reclamos SET ${updates.join(', ')} WHERE id = ?`,
      valores
    );
    if (result.affectedRows === 0) {
      const [existing] = await conn.execute("SELECT id FROM reclamos WHERE id = ?", [id]);
      if (existing.length) return { ...result, affectedRows: 1 };
    }
    return result;
  } catch (error) {
    throw error;
  } finally {
    if (conn.release) conn.release();
  }
}

// Eliminar reclamo
async function remove(id) {
  const conn = await pool.getConnection();
  let transactionStarted = false;
  try {
    await conn.beginTransaction();
    transactionStarted = true;
    await conn.execute(
      "UPDATE orden_servicio SET reclamos_id = NULL WHERE reclamos_id = ?",
      [id]
    );
    const [result] = await conn.execute(
      "DELETE FROM reclamos WHERE id = ?",
      [id]
    );
    await conn.commit();
    transactionStarted = false;
    return result;
  } catch (error) {
    if (transactionStarted) {
      try {
        await conn.rollback();
      } catch (rollbackError) {
        error.rollbackError = rollbackError.message;
      }
    }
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
