const { getConnection } = require("../config/db");

const TIPOS_REPORTE = new Set(["ordenes", "clientes", "tecnicos"]);
const ESTADOS_ORDEN = new Set(["pendiente", "en_proceso", "completada", "cancelada"]);
const PRIORIDADES = new Set(["baja", "media", "alta", "urgente"]);
const CAMPOS_FECHA = {
  ordenes: new Set(["fecha_creacion", "fecha_servicio", "fecha_completado"]),
  tecnicos: new Set(["fecha_visita", "fecha_completado"]),
  clientes: new Set(["ordenes", "clientes"])
};

function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function normalizeDate(value, field) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw validationError(`${field} debe tener formato YYYY-MM-DD`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw validationError(`${field} debe ser una fecha válida`);
  }
  return value;
}

function optionalEnum(value, allowed, field) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !allowed.has(value)) {
    throw validationError(`${field} no es válido`);
  }
  return value;
}

function optionalId(value, field) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw validationError(`${field} debe ser un entero positivo`);
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id)) throw validationError(`${field} debe ser un entero válido`);
  return id;
}

function optionalNumber(value, field, integer) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d+(\.\d{1,2})?$/.test(value)) {
    throw validationError(`${field} debe ser un número no negativo`);
  }
  const number = Number(value);
  if (!Number.isFinite(number) || (integer && !Number.isSafeInteger(number))) {
    throw validationError(`${field} no es válido`);
  }
  return number;
}

function normalizeFilters(input = {}) {
  const tipo = input.tipo || "ordenes";
  if (typeof tipo !== "string" || !TIPOS_REPORTE.has(tipo)) {
    throw validationError("tipo debe ser ordenes, clientes o tecnicos");
  }

  const desde = normalizeDate(input.desde, "desde");
  const hasta = normalizeDate(input.hasta, "hasta");
  if (desde && hasta && desde > hasta) {
    throw validationError("desde no puede ser posterior a hasta");
  }

  const campoFecha = input.campoFecha || (
    tipo === "ordenes" ? "fecha_creacion" : tipo === "tecnicos" ? "fecha_visita" : "ordenes"
  );
  if (typeof campoFecha !== "string" || !CAMPOS_FECHA[tipo].has(campoFecha)) {
    throw validationError("El campo de fecha no es válido para este reporte");
  }

  const filters = { tipo, campoFecha, desde, hasta };
  if (tipo === "ordenes") {
    filters.estado = optionalEnum(input.estado, ESTADOS_ORDEN, "estado");
    filters.prioridad = optionalEnum(input.prioridad, PRIORIDADES, "prioridad");
    filters.tipoServicioId = optionalId(input.tipoServicioId, "tipoServicioId");
    filters.reclamo = optionalEnum(input.reclamo, new Set(["con", "sin"]), "reclamo");
    filters.costoMin = optionalNumber(input.costoMin, "costoMin", false);
    filters.costoMax = optionalNumber(input.costoMax, "costoMax", false);
    if (filters.costoMin !== null && filters.costoMax !== null && filters.costoMin > filters.costoMax) {
      throw validationError("El costo mínimo no puede superar al costo máximo");
    }
  } else if (tipo === "tecnicos") {
    filters.tecnicoId = optionalId(input.tecnicoId, "tecnicoId");
    filters.estado = optionalEnum(input.estado, ESTADOS_ORDEN, "estado");
    filters.tipoServicioId = optionalId(input.tipoServicioId, "tipoServicioId");
  } else {
    if (input.buscar !== undefined && input.buscar !== null && typeof input.buscar !== "string") {
      throw validationError("buscar debe ser texto");
    }
    filters.buscar = input.buscar ? input.buscar.trim() : "";
    if (filters.buscar.length > 120) {
      throw validationError("buscar debe tener como máximo 120 caracteres");
    }
    filters.activo = optionalEnum(input.activo, new Set(["0", "1"]), "activo");
    filters.clienteId = optionalId(input.clienteId, "clienteId");
    filters.minOrdenes = optionalNumber(input.minOrdenes, "minOrdenes", true);
  }
  return filters;
}

function dateConditions(alias, column, filters) {
  const conditions = [];
  const values = [];
  if (filters.desde) {
    conditions.push(`${alias}.${column} >= ?`);
    values.push(filters.desde);
  }
  if (filters.hasta) {
    conditions.push(`${alias}.${column} < DATE_ADD(?, INTERVAL 1 DAY)`);
    values.push(filters.hasta);
  }
  return { sql: conditions.length ? ` AND ${conditions.join(" AND ")}` : "", values };
}

function orderConditions(filters, alias = "o") {
  const conditions = [];
  const values = [];
  if (filters.estado) {
    conditions.push(`${alias}.estado = ?`);
    values.push(filters.estado);
  }
  if (filters.prioridad) {
    conditions.push(`${alias}.prioridad = ?`);
    values.push(filters.prioridad);
  }
  if (filters.tipoServicioId) {
    conditions.push(`${alias}.tipo_servicio_id = ?`);
    values.push(filters.tipoServicioId);
  }
  if (filters.costoMin !== undefined && filters.costoMin !== null) {
    conditions.push(`${alias}.costo >= ?`);
    values.push(filters.costoMin);
  }
  if (filters.costoMax !== undefined && filters.costoMax !== null) {
    conditions.push(`${alias}.costo <= ?`);
    values.push(filters.costoMax);
  }
  if (filters.reclamo === "con") conditions.push(`${alias}.reclamos_id IS NOT NULL`);
  if (filters.reclamo === "sin") conditions.push(`${alias}.reclamos_id IS NULL`);
  return { sql: conditions.length ? ` AND ${conditions.join(" AND ")}` : "", values };
}

async function getOrdersReport(conn, filters) {
  const dates = dateConditions("o", filters.campoFecha, filters);
  const otherConditions = orderConditions(filters);
  const whereSql = `${dates.sql}${otherConditions.sql}`;
  const values = [...dates.values, ...otherConditions.values];
  const [datos] = await conn.execute(
    `SELECT o.id, o.fecha_creacion, o.fecha_servicio, o.fecha_completado,
            o.estado, o.prioridad, o.costo, c.razon_social, c.cuit,
            CONCAT_WS(' ', p.nombre, p.apellido) AS tecnico_nombre,
            ts.detalle AS tipo_servicio_detalle,
            r.detalles AS reclamo_detalles,
            (SELECT COUNT(*) FROM visita_tecnica v WHERE v.orden_servicio_id = o.id) AS cantidad_visitas
     FROM orden_servicio o
     JOIN cliente c ON c.id = o.cliente_id
     LEFT JOIN tecnico t ON t.id = o.tecnico_id
     LEFT JOIN persona p ON p.id = t.persona_id
     LEFT JOIN tipo_servicio ts ON ts.id = o.tipo_servicio_id
     LEFT JOIN reclamos r ON r.id = o.reclamos_id
     WHERE 1 = 1${whereSql}
     ORDER BY o.fecha_creacion DESC, o.id DESC`,
    values
  );
  const [[metricas]] = await conn.execute(
    `SELECT COUNT(*) AS cantidad_ordenes,
            ROUND(AVG(CASE WHEN o.fecha_completado IS NOT NULL
                           THEN TIMESTAMPDIFF(SECOND, o.fecha_creacion, o.fecha_completado) / 86400
                      END), 2) AS promedio_resolucion_dias,
            COALESCE(SUM(o.costo), 0) AS ingresos_totales,
            COALESCE(AVG(o.costo), 0) AS promedio_por_orden,
            ROUND(100 * SUM(o.reclamos_id IS NOT NULL) / NULLIF(COUNT(*), 0), 2) AS tasa_reclamos
     FROM orden_servicio o
     WHERE 1 = 1${whereSql}`,
    values
  );
  const [[porEstado], [porPrioridad]] = await Promise.all([
    conn.execute(
      `SELECT o.estado, COUNT(*) AS cantidad
       FROM orden_servicio o WHERE 1 = 1${whereSql}
       GROUP BY o.estado ORDER BY cantidad DESC`,
      values
    ),
    conn.execute(
      `SELECT o.prioridad, COUNT(*) AS cantidad
       FROM orden_servicio o WHERE 1 = 1${whereSql}
       GROUP BY o.prioridad ORDER BY cantidad DESC`,
      values
    )
  ]);
  return {
    tipo: filters.tipo,
    filtros: filters,
    metricas,
    agrupados: { estado: porEstado, prioridad: porPrioridad },
    datos
  };
}

function clientConditions(filters) {
  const conditions = [];
  const values = [];
  if (filters.activo !== null) {
    conditions.push("c.activo = ?");
    values.push(Number(filters.activo));
  }
  if (filters.clienteId) {
    conditions.push("c.id = ?");
    values.push(filters.clienteId);
  }
  if (filters.buscar) {
    conditions.push(`(c.razon_social LIKE ? OR c.cuit LIKE ? OR p.nombre LIKE ?
                      OR p.apellido LIKE ? OR CONCAT_WS(' ', p.nombre, p.apellido) LIKE ?)`);
    const search = `%${filters.buscar}%`;
    values.push(search, search, search, search, search);
  }
  if (filters.campoFecha === "clientes") {
    const dates = dateConditions("c", "fecha_creacion", filters);
    if (dates.sql) conditions.push(dates.sql.trim().replace(/^AND /, ""));
    values.push(...dates.values);
  }
  return { sql: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "", values };
}

async function getClientsReport(conn, filters) {
  const orderDates = filters.campoFecha === "ordenes"
    ? dateConditions("o", "fecha_creacion", filters)
    : { sql: "", values: [] };
  const clientFilter = clientConditions(filters);
  const serviceDates = filters.campoFecha === "ordenes"
    ? dateConditions("os", "fecha_creacion", filters)
    : { sql: "", values: [] };
  const having = filters.minOrdenes === null ? "" : "HAVING COUNT(DISTINCT o.id) >= ?";
  const havingValues = filters.minOrdenes === null ? [] : [filters.minOrdenes];
  const [datos] = await conn.execute(
    `SELECT c.id AS cliente_id, c.razon_social, c.cuit, c.fecha_creacion AS fecha_alta,
            c.activo, p.nombre, p.apellido,
            COUNT(DISTINCT o.id) AS cantidad_ordenes,
            COALESCE(SUM(CASE WHEN o.estado = 'completada' THEN o.costo ELSE 0 END), 0) AS total_facturado,
            COUNT(DISTINCT r.id) AS cantidad_reclamos,
            GROUP_CONCAT(DISTINCT CONCAT(DATE_FORMAT(r.fecha, '%d/%m/%Y'), ': ', COALESCE(r.detalles, ''))
                         ORDER BY r.fecha DESC SEPARATOR ' | ') AS historial_reclamos,
            MAX(o.fecha_servicio) AS ultimo_servicio,
            (SELECT ts.detalle
             FROM orden_servicio os
             JOIN tipo_servicio ts ON ts.id = os.tipo_servicio_id
             WHERE os.cliente_id = c.id${serviceDates.sql}
             GROUP BY ts.id, ts.detalle
             ORDER BY COUNT(*) DESC, ts.detalle ASC
             LIMIT 1) AS servicio_mas_solicitado
     FROM cliente c
     JOIN persona p ON p.id = c.persona_id
     LEFT JOIN orden_servicio o ON o.cliente_id = c.id${orderDates.sql}
     LEFT JOIN reclamos r ON r.id = o.reclamos_id
     ${clientFilter.sql}
     GROUP BY c.id, c.razon_social, c.cuit, c.fecha_creacion, c.activo, p.nombre, p.apellido
     ${having}
     ORDER BY cantidad_ordenes DESC, c.razon_social ASC`,
    [...serviceDates.values, ...orderDates.values, ...clientFilter.values, ...havingValues]
  );
  const metricas = datos.reduce((totals, client) => ({
    cantidad_clientes: totals.cantidad_clientes + 1,
    cantidad_ordenes: totals.cantidad_ordenes + Number(client.cantidad_ordenes || 0),
    total_facturado: totals.total_facturado + Number(client.total_facturado || 0),
    cantidad_reclamos: totals.cantidad_reclamos + Number(client.cantidad_reclamos || 0)
  }), { cantidad_clientes: 0, cantidad_ordenes: 0, total_facturado: 0, cantidad_reclamos: 0 });
  return { tipo: filters.tipo, filtros: filters, metricas, datos };
}

async function getTechniciansReport(conn, filters) {
  const orderConditionsList = [];
  const orderValues = [];
  if (filters.estado) {
    orderConditionsList.push("o.estado = ?");
    orderValues.push(filters.estado);
  }
  if (filters.tipoServicioId) {
    orderConditionsList.push("o.tipo_servicio_id = ?");
    orderValues.push(filters.tipoServicioId);
  }
  if (filters.campoFecha === "fecha_completado") {
    const dates = dateConditions("o", "fecha_completado", filters);
    if (dates.sql) orderConditionsList.push(dates.sql.trim().replace(/^AND /, ""));
    orderValues.push(...dates.values);
  } else if (filters.desde || filters.hasta) {
    const dates = dateConditions("v2", "fecha_visita", filters);
    orderConditionsList.push(
      `EXISTS (SELECT 1 FROM visita_tecnica v2
               WHERE v2.orden_servicio_id = o.id AND v2.estado = 'completada'${dates.sql})`
    );
    orderValues.push(...dates.values);
  }
  if (filters.tecnicoId) {
    orderConditionsList.push("o.tecnico_id = ?");
    orderValues.push(filters.tecnicoId);
  }
  const orderJoinConditions = orderConditionsList.length
    ? ` AND ${orderConditionsList.join(" AND ")}`
    : "";
  const visitDates = filters.campoFecha === "fecha_visita"
    ? dateConditions("v", "fecha_visita", filters)
    : { sql: "", values: [] };
  const [datos] = await conn.execute(
    `SELECT t.id AS tecnico_id, CONCAT_WS(' ', p.nombre, p.apellido) AS tecnico_nombre,
            COUNT(DISTINCT o.id) AS ordenes_asignadas,
            COUNT(DISTINCT CASE WHEN o.estado = 'completada' THEN o.id END) AS ordenes_completadas,
            ROUND(100 * COUNT(DISTINCT CASE WHEN o.estado = 'completada' THEN o.id END)
                  / NULLIF(COUNT(DISTINCT o.id), 0), 2) AS tasa_cumplimiento,
            COALESCE(SUM(v.cantidad_visitas), 0) AS visitas_realizadas,
            ROUND(SUM(CASE WHEN o.estado = 'completada' THEN COALESCE(v.cantidad_visitas, 0) ELSE 0 END)
                  / NULLIF(COUNT(DISTINCT CASE WHEN o.estado = 'completada' THEN o.id END), 0), 2)
                  AS promedio_visitas_por_orden,
            ROUND(COALESCE(SUM(v.segundos_trabajados), 0) / 3600, 2) AS horas_trabajadas,
            ROUND(SUM(v.segundos_trabajados) / NULLIF(SUM(v.visitas_con_duracion), 0) / 60, 2)
                  AS duracion_promedio_visita_minutos,
            COUNT(DISTINCT o.reclamos_id) AS reclamos_recibidos
     FROM tecnico t
     JOIN persona p ON p.id = t.persona_id
     LEFT JOIN orden_servicio o ON o.tecnico_id = t.id${orderJoinConditions}
     LEFT JOIN (
       SELECT v.orden_servicio_id, COUNT(*) AS cantidad_visitas,
              SUM(CASE WHEN v.hora_inicio IS NOT NULL AND v.hora_cierre IS NOT NULL
                            AND v.hora_cierre >= v.hora_inicio
                       THEN TIME_TO_SEC(TIMEDIFF(v.hora_cierre, v.hora_inicio)) END) AS segundos_trabajados,
              COUNT(CASE WHEN v.hora_inicio IS NOT NULL AND v.hora_cierre IS NOT NULL
                              AND v.hora_cierre >= v.hora_inicio THEN 1 END) AS visitas_con_duracion
       FROM visita_tecnica v
       WHERE v.estado = 'completada'${visitDates.sql}
       GROUP BY v.orden_servicio_id
     ) v ON v.orden_servicio_id = o.id
     GROUP BY t.id, p.nombre, p.apellido
     ORDER BY ordenes_completadas DESC, ordenes_asignadas DESC, visitas_realizadas DESC, tecnico_nombre ASC`,
    [...orderValues, ...visitDates.values]
  );
  const metricas = datos.reduce((totals, technician) => ({
    ordenes_asignadas: totals.ordenes_asignadas + Number(technician.ordenes_asignadas || 0),
    ordenes_completadas: totals.ordenes_completadas + Number(technician.ordenes_completadas || 0),
    visitas_realizadas: totals.visitas_realizadas + Number(technician.visitas_realizadas || 0),
    horas_trabajadas: totals.horas_trabajadas + Number(technician.horas_trabajadas || 0),
    reclamos_recibidos: totals.reclamos_recibidos + Number(technician.reclamos_recibidos || 0)
  }), {
    ordenes_asignadas: 0,
    ordenes_completadas: 0,
    visitas_realizadas: 0,
    horas_trabajadas: 0,
    reclamos_recibidos: 0
  });
  return { tipo: filters.tipo, filtros: filters, metricas, datos };
}

async function getReport(input) {
  const filters = normalizeFilters(input);
  const conn = await getConnection();
  try {
    if (filters.tipo === "ordenes") return await getOrdersReport(conn, filters);
    if (filters.tipo === "clientes") return await getClientsReport(conn, filters);
    return await getTechniciansReport(conn, filters);
  } finally {
    if (conn.release) conn.release();
  }
}

module.exports = { getReport, normalizeFilters };
