const { getConnection } = require("../config/db");
const { optionalText } = require("../utils/fieldValidation");

const ESTADOS_ORDEN = ["pendiente", "en_proceso", "completada", "cancelada"];
const PRIORIDADES_ORDEN = ["baja", "media", "alta", "urgente"];

function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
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

function todayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function validateFutureServiceDate(value) {
  if (!isValidDate(value)) {
    throw validationError("fecha_servicio es obligatoria y debe ser una fecha válida");
  }
  if (value <= todayDate()) {
    throw validationError("La fecha de servicio debe ser posterior al día actual");
  }
  return value;
}

function validateId(value, field) {
  if ((typeof value !== "string" && typeof value !== "number") ||
      !/^[1-9]\d*$/.test(String(value))) {
    throw validationError(`${field} debe ser un entero positivo`);
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id)) throw validationError(`${field} no es válido`);
  return id;
}

function validateEnum(value, allowed, field) {
  if (!allowed.includes(value)) {
    throw validationError(`${field} no es válido`);
  }
  return value;
}

function validateCost(value) {
  if ((typeof value !== "string" && typeof value !== "number") ||
      !/^\d+(?:\.\d{1,2})?$/.test(String(value))) {
    throw validationError("El costo debe ser un número no negativo con hasta 2 decimales");
  }
  const cost = Number(value);
  if (!Number.isFinite(cost) || cost > 99999999.99) {
    throw validationError("El costo no puede superar 99999999.99");
  }
  return cost;
}

// Obtener todas las órdenes con joins actualizados
async function getAll() {
  const conn = await getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT 
        o.id,
        o.cliente_id,
        o.observacion,
        o.estado,
        o.prioridad,
        o.fecha_creacion,
        o.fecha_servicio,
        o.fecha_completado,
        o.costo,
        o.tipo_servicio_id,
        o.tecnico_id,
        o.reclamos_id,
        c.razon_social,
        ts.detalle AS tipo_servicio_detalle,
        CONCAT(pt.nombre, ' ', pt.apellido) AS tecnico_nombre
       FROM orden_servicio o
       JOIN cliente c ON o.cliente_id = c.id
       LEFT JOIN tipo_servicio ts ON o.tipo_servicio_id = ts.id
       LEFT JOIN tecnico t ON o.tecnico_id = t.id
       LEFT JOIN persona pt ON t.persona_id = pt.id`
    );
    return rows;
  } finally {
    if (conn.release) conn.release();
  }
}

// Obtener orden por ID
async function getById(id) {
  const conn = await getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT 
        o.*,
        c.razon_social,
        ts.detalle AS tipo_servicio_detalle,
        CONCAT(pt.nombre, ' ', pt.apellido) AS tecnico_nombre
       FROM orden_servicio o
       JOIN cliente c ON o.cliente_id = c.id
       LEFT JOIN tipo_servicio ts ON o.tipo_servicio_id = ts.id
       LEFT JOIN tecnico t ON o.tecnico_id = t.id
       LEFT JOIN persona pt ON t.persona_id = pt.id
       WHERE o.id = ?`,
      [id]
    );
    return rows[0];
  } finally {
    if (conn.release) conn.release();
  }
}

// Crear orden (requiere cliente_id, tipo_servicio_id y tecnico_id)
async function create(data) {
  data = data || {};
  let { cliente_id, observacion, estado, prioridad, fecha_creacion, fecha_servicio, costo, tipo_servicio_id, tecnico_id, reclamos_id } = data;

  if (fecha_creacion === undefined || fecha_creacion === null) {
    fecha_creacion = new Date().toISOString().slice(0, 10);
  }

  estado = estado ?? 'pendiente';
  prioridad = prioridad ?? 'media';
  costo = costo ?? 0.00;

  cliente_id = validateId(cliente_id, "cliente_id");
  tipo_servicio_id = validateId(tipo_servicio_id, "tipo_servicio_id");
  tecnico_id = validateId(tecnico_id, "tecnico_id");
  if (!isValidDate(fecha_creacion)) {
    throw validationError("fecha_creacion debe tener formato YYYY-MM-DD y ser válida");
  }
  estado = validateEnum(estado, ESTADOS_ORDEN, "estado");
  prioridad = validateEnum(prioridad, PRIORIDADES_ORDEN, "prioridad");
  costo = validateCost(costo);
  observacion = optionalText(observacion, "observacion", 2000);
  fecha_servicio = validateFutureServiceDate(fecha_servicio);
  if (reclamos_id !== null && reclamos_id !== undefined) {
    reclamos_id = validateId(reclamos_id, "reclamos_id");
  }

  const conn = await getConnection();
  try {
    const [clienteExists] = await conn.execute("SELECT id FROM cliente WHERE id = ?", [cliente_id]);
    if (clienteExists.length === 0) {
      throw validationError(`El cliente con id ${cliente_id} no existe en la base de datos`);
    }
    const [serviceTypeExists] = await conn.execute(
      "SELECT id FROM tipo_servicio WHERE id = ?",
      [tipo_servicio_id]
    );
    if (serviceTypeExists.length === 0) {
      throw validationError("El tipo de servicio seleccionado no existe");
    }
    const [technicianExists] = await conn.execute(
      "SELECT id FROM tecnico WHERE id = ?",
      [tecnico_id]
    );
    if (technicianExists.length === 0) {
      throw validationError("El técnico seleccionado no existe");
    }

    const campos = ['cliente_id', 'observacion', 'estado', 'prioridad', 'fecha_creacion', 'costo'];
    const valores = [cliente_id, observacion ?? null, estado, prioridad, fecha_creacion, costo];
    
    campos.push('fecha_servicio');
    valores.push(fecha_servicio);
    
    campos.push('tipo_servicio_id', 'tecnico_id');
    valores.push(tipo_servicio_id, tecnico_id);
    
    if (reclamos_id !== null && reclamos_id !== undefined) {
      campos.push('reclamos_id');
      valores.push(reclamos_id);
    }

    const placeholders = campos.map(() => '?').join(', ');
    const query = `INSERT INTO orden_servicio (${campos.join(', ')}) VALUES (${placeholders})`;
    
    const [result] = await conn.execute(query, valores);
    return result;
  } catch (error) {
    throw error;
  } finally {
    if (conn.release) conn.release();
  }
}

// Actualizar orden
async function update(id, data) {
  const conn = await getConnection();
  try {
    let { cliente_id, observacion, estado, prioridad, fecha_creacion, fecha_servicio, costo, tipo_servicio_id, tecnico_id, reclamos_id } = data;

    if (cliente_id !== undefined) cliente_id = validateId(cliente_id, "cliente_id");
    if (tipo_servicio_id !== undefined) tipo_servicio_id = validateId(tipo_servicio_id, "tipo_servicio_id");
    if (tecnico_id !== undefined) tecnico_id = validateId(tecnico_id, "tecnico_id");
    if (reclamos_id !== undefined && reclamos_id !== null) reclamos_id = validateId(reclamos_id, "reclamos_id");
    if (observacion !== undefined) observacion = optionalText(observacion, "observacion", 2000);
    if (estado !== undefined) estado = validateEnum(estado, ESTADOS_ORDEN, "estado");
    if (prioridad !== undefined) prioridad = validateEnum(prioridad, PRIORIDADES_ORDEN, "prioridad");
    if (fecha_creacion !== undefined && !isValidDate(fecha_creacion)) {
      throw validationError("fecha_creacion debe tener formato YYYY-MM-DD y ser válida");
    }
    if (costo !== undefined) costo = validateCost(costo);

    if (fecha_servicio !== undefined) {
      const [existingOrders] = await conn.execute(
        "SELECT fecha_servicio FROM orden_servicio WHERE id = ?",
        [id]
      );
      if (!existingOrders.length) return { affectedRows: 0 };

      const existingDate = dateOnly(existingOrders[0].fecha_servicio);
      const requestedDate = fecha_servicio === null || fecha_servicio === ""
        ? null
        : dateOnly(fecha_servicio);
      if (fecha_servicio !== null && fecha_servicio !== "" && !requestedDate) {
        throw validationError("fecha_servicio debe tener formato YYYY-MM-DD y ser válida");
      }

      if (requestedDate !== existingDate) {
        if (!requestedDate) {
          throw validationError("La fecha de servicio es obligatoria");
        }
        fecha_servicio = validateFutureServiceDate(requestedDate);
        const [visitasAnteriores] = await conn.execute(
          "SELECT id FROM visita_tecnica WHERE orden_servicio_id = ? AND fecha_visita <= ? LIMIT 1",
          [id, fecha_servicio]
        );
        if (visitasAnteriores.length) {
          throw validationError("La fecha de servicio debe ser anterior a las visitas técnicas existentes");
        }
      } else {
        fecha_servicio = requestedDate;
      }
    }

    const updates = [];
    const valores = [];

    if (cliente_id !== undefined) { updates.push('cliente_id = ?'); valores.push(cliente_id); }
    if (observacion !== undefined) { updates.push('observacion = ?'); valores.push(observacion); }
    if (estado !== undefined) { updates.push('estado = ?'); valores.push(estado); }
    if (prioridad !== undefined) { updates.push('prioridad = ?'); valores.push(prioridad); }
    if (fecha_creacion !== undefined) { updates.push('fecha_creacion = ?'); valores.push(fecha_creacion); }
    if (fecha_servicio !== undefined) { updates.push('fecha_servicio = ?'); valores.push(fecha_servicio); }
    if (costo !== undefined) { updates.push('costo = ?'); valores.push(costo); }
    if (tipo_servicio_id !== undefined) { updates.push('tipo_servicio_id = ?'); valores.push(tipo_servicio_id); }
    if (tecnico_id !== undefined) { updates.push('tecnico_id = ?'); valores.push(tecnico_id); }
    if (reclamos_id !== undefined) { updates.push('reclamos_id = ?'); valores.push(reclamos_id); }

    if (updates.length === 0) {
      return { affectedRows: 0 };
    }

    valores.push(id);
    const [result] = await conn.execute(
      `UPDATE orden_servicio SET ${updates.join(', ')} WHERE id = ?`,
      valores
    );
    return result;
  } finally {
    if (conn.release) conn.release();
  }
}

// Eliminar orden
async function remove(id) {
  const conn = await getConnection();
  try {
    const [result] = await conn.execute(
      "DELETE FROM orden_servicio WHERE id = ?",
      [id]
    );
    return result;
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
