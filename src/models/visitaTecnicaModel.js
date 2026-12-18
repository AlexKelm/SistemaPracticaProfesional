const { getConnection } = require("../config/db");

const ESTADOS_VISITA = ["programada", "en_proceso", "completada", "cancelada"];

function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function validateId(id, fieldName) {
  const parsed = Number(id);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw validationError(`${fieldName} debe ser un entero positivo`);
  }
  return parsed;
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function dateOnly(value) {
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  if (typeof value !== "string") return null;
  const normalized = value.slice(0, 10);
  return isValidDate(normalized) ? normalized : null;
}

function validateVisitAfterService(visitDate, serviceDate) {
  const normalizedServiceDate = dateOnly(serviceDate);
  if (!normalizedServiceDate) {
    throw validationError("La orden debe tener una fecha de servicio antes de programar visitas");
  }
  if (visitDate <= normalizedServiceDate) {
    throw validationError("La fecha de la visita debe ser posterior a la fecha del servicio");
  }
}

function validateText(value, field, maxLength) {
  if (value === undefined || value === null) return value;
  if (typeof value !== "string") throw validationError(`${field} debe ser texto`);
  const normalized = value.trim();
  if (maxLength && normalized.length > maxLength) {
    throw validationError(`${field} no puede superar ${maxLength} caracteres`);
  }
  return normalized || null;
}

function validateTime(value, field) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)) {
    throw validationError(`${field} debe tener formato HH:mm`);
  }
  return value.length === 5 ? `${value}:00` : value;
}

function normalizeVisit(data, creating) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw validationError("El cuerpo de la solicitud debe ser un objeto");
  }

  const visita = {};
  if (data.fecha_visita !== undefined) {
    if (!isValidDate(data.fecha_visita)) {
      throw validationError("fecha_visita debe tener formato YYYY-MM-DD y ser válida");
    }
    visita.fecha_visita = data.fecha_visita;
  } else if (creating) {
    throw validationError("fecha_visita es obligatoria");
  }

  if (data.tecnico_id !== undefined) {
    visita.tecnico_id = validateId(data.tecnico_id, "tecnico_id");
  } else if (creating) {
    throw validationError("tecnico_id es obligatorio");
  }

  if (data.hora_inicio !== undefined) visita.hora_inicio = validateTime(data.hora_inicio, "hora_inicio");
  if (data.hora_cierre !== undefined) visita.hora_cierre = validateTime(data.hora_cierre, "hora_cierre");
  if (data.direccion !== undefined) visita.direccion = validateText(data.direccion, "direccion", 255);
  if (data.descripcion !== undefined) visita.descripcion = validateText(data.descripcion, "descripcion", 2000);
  if (data.observaciones !== undefined) visita.observaciones = validateText(data.observaciones, "observaciones", 2000);

  if (data.estado !== undefined) {
    if (!ESTADOS_VISITA.includes(data.estado)) {
      throw validationError(`estado debe ser uno de: ${ESTADOS_VISITA.join(", ")}`);
    }
    visita.estado = data.estado;
  } else if (creating) {
    visita.estado = "programada";
  }

  if (visita.hora_inicio && visita.hora_cierre && visita.hora_cierre <= visita.hora_inicio) {
    throw validationError("hora_cierre debe ser posterior a hora_inicio");
  }

  if (!creating && Object.keys(visita).length === 0) {
    throw validationError("Debe indicarse al menos un campo para actualizar");
  }
  return visita;
}

async function ensureOrderExists(conn, orderId) {
  const [rows] = await conn.execute(
    "SELECT id, fecha_servicio FROM orden_servicio WHERE id = ?",
    [orderId]
  );
  if (!rows.length) {
    const error = new Error("Orden no encontrada");
    error.statusCode = 404;
    throw error;
  }
  return rows[0];
}

async function ensureTechnicianExists(conn, technicianId) {
  const [rows] = await conn.execute("SELECT id FROM tecnico WHERE id = ?", [technicianId]);
  if (!rows.length) {
    throw validationError("El técnico asignado no existe");
  }
}

async function getAll() {
  const conn = await getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT v.id AS id_visita, v.fecha_visita, v.estado, v.orden_servicio_id,
              v.tecnico_id, CONCAT_WS(' ', pt.nombre, pt.apellido) AS tecnico_nombre,
              c.razon_social
       FROM visita_tecnica v
       JOIN orden_servicio o ON o.id = v.orden_servicio_id
       JOIN cliente c ON c.id = o.cliente_id
       JOIN tecnico t ON t.id = v.tecnico_id
       JOIN persona pt ON pt.id = t.persona_id
       ORDER BY v.fecha_visita DESC, v.id DESC`
    );
    return rows;
  } finally {
    if (conn.release) conn.release();
  }
}

async function getByOrder(orderId) {
  const normalizedOrderId = validateId(orderId, "ordenId");
  const conn = await getConnection();
  await ensureOrderExists(conn, normalizedOrderId);
  const [rows] = await conn.execute(
    `SELECT v.id AS id_visita, v.fecha_visita,
            TIME_FORMAT(v.hora_inicio, '%H:%i') AS hora_inicio,
            TIME_FORMAT(v.hora_cierre, '%H:%i') AS hora_cierre,
            v.direccion, v.descripcion, v.estado, v.observaciones, v.orden_servicio_id,
            v.tecnico_id, CONCAT_WS(' ', p.nombre, p.apellido) AS tecnico_nombre
     FROM visita_tecnica v
     JOIN tecnico t ON t.id = v.tecnico_id
     JOIN persona p ON p.id = t.persona_id
     WHERE v.orden_servicio_id = ?
     ORDER BY v.fecha_visita, v.hora_inicio, v.id`,
    [normalizedOrderId]
  );
  return rows;
}

async function create(orderId, data) {
  const normalizedOrderId = validateId(orderId, "ordenId");
  const visita = normalizeVisit(data, true);
  const conn = await getConnection();
  const order = await ensureOrderExists(conn, normalizedOrderId);
  validateVisitAfterService(visita.fecha_visita, order.fecha_servicio);
  await ensureTechnicianExists(conn, visita.tecnico_id);
  const [result] = await conn.execute(
    `INSERT INTO visita_tecnica
       (fecha_visita, hora_inicio, hora_cierre, direccion, descripcion, estado, observaciones, orden_servicio_id, tecnico_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      visita.fecha_visita,
      visita.hora_inicio ?? null,
      visita.hora_cierre ?? null,
      visita.direccion ?? null,
      visita.descripcion ?? null,
      visita.estado,
      visita.observaciones ?? null,
      normalizedOrderId,
      visita.tecnico_id
    ]
  );
  return result;
}

async function update(orderId, visitId, data) {
  const normalizedOrderId = validateId(orderId, "ordenId");
  const normalizedVisitId = validateId(visitId, "visitaId");
  const visita = normalizeVisit(data, false);
  const columns = {
    fecha_visita: "fecha_visita",
    tecnico_id: "tecnico_id",
    hora_inicio: "hora_inicio",
    hora_cierre: "hora_cierre",
    direccion: "direccion",
    descripcion: "descripcion",
    estado: "estado",
    observaciones: "observaciones"
  };
  const updates = Object.keys(visita).map((field) => `${columns[field]} = ?`);
  const values = Object.values(visita);
  const conn = await getConnection();
  const [existing] = await conn.execute(
    `SELECT v.id, v.fecha_visita, o.fecha_servicio
     FROM visita_tecnica v
     JOIN orden_servicio o ON o.id = v.orden_servicio_id
     WHERE v.id = ? AND v.orden_servicio_id = ?`,
    [normalizedVisitId, normalizedOrderId]
  );
  if (!existing.length) return null;
  if (visita.fecha_visita !== undefined) {
    const currentVisitDate = dateOnly(existing[0].fecha_visita);
    if (visita.fecha_visita !== currentVisitDate) {
      validateVisitAfterService(visita.fecha_visita, existing[0].fecha_servicio);
    }
  }
  if (visita.tecnico_id !== undefined) {
    await ensureTechnicianExists(conn, visita.tecnico_id);
  }

  values.push(normalizedVisitId, normalizedOrderId);
  const [result] = await conn.execute(
    `UPDATE visita_tecnica SET ${updates.join(", ")} WHERE id = ? AND orden_servicio_id = ?`,
    values
  );
  return result;
}

async function remove(orderId, visitId) {
  const normalizedOrderId = validateId(orderId, "ordenId");
  const normalizedVisitId = validateId(visitId, "visitaId");
  const conn = await getConnection();
  const [result] = await conn.execute(
    "DELETE FROM visita_tecnica WHERE id = ? AND orden_servicio_id = ?",
    [normalizedVisitId, normalizedOrderId]
  );
  return result;
}

module.exports = { getAll, getByOrder, create, update, remove };