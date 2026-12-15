require("dotenv").config();

const { pool } = require("../config/db");

const DEMO_MARKER = "[DEMO-REPORTES]";

const CLIENT_FIXTURES = [
  {
    razonSocial: "Demo - Ferretería Norte",
    cuit: "30-00000001-5",
    nombre: "Lucía",
    apellido: "Pérez",
    email: "lucia.perez@example.test",
    telefono: "3700000001"
  },
  {
    razonSocial: "Demo - Taller Central",
    cuit: "30-00000002-3",
    nombre: "Marcos",
    apellido: "Ríos",
    email: "marcos.rios@example.test",
    telefono: "3700000002"
  },
  {
    razonSocial: "Demo - Servicios del Litoral",
    cuit: "20-00000001-9",
    nombre: "Sofía",
    apellido: "Gómez",
    email: "sofia.gomez@example.test",
    telefono: "3700000003"
  }
];

const ORDER_FIXTURES = [
  { codigo: "ORD-01", cliente: 0, dias: -45, estado: "completada", prioridad: "alta", costo: "18500.00", servicio: 0, tecnico: 0, reclamo: 0 },
  { codigo: "ORD-02", cliente: 0, dias: -32, estado: "completada", prioridad: "media", costo: "7200.00", servicio: 1, tecnico: 1 },
  { codigo: "ORD-03", cliente: 0, dias: -3, estado: "pendiente", prioridad: "urgente", costo: "12000.00", servicio: 2, tecnico: 0 },
  { codigo: "ORD-04", cliente: 1, dias: -39, estado: "completada", prioridad: "media", costo: "9500.00", servicio: 2, tecnico: 1, reclamo: 1 },
  { codigo: "ORD-05", cliente: 1, dias: -8, estado: "en_proceso", prioridad: "alta", costo: "6300.00", servicio: 0, tecnico: 0 },
  { codigo: "ORD-06", cliente: 2, dias: -5, estado: "pendiente", prioridad: "baja", costo: "4800.00", servicio: 1, tecnico: 1 }
];

const CLAIM_FIXTURES = [
  {
    codigo: "REC-01",
    detalles: `${DEMO_MARKER} El equipo volvió a presentar la falla luego de la reparación.`,
    dias: -40
  },
  {
    codigo: "REC-02",
    detalles: `${DEMO_MARKER} Quedó pendiente completar la instalación solicitada.`,
    dias: -34
  }
];

function dateOffset(dateString, days) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function dateRelativeToToday(days) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  today.setUTCDate(today.getUTCDate() + days);
  return today.toISOString().slice(0, 10);
}

async function findOrCreateClient(conn, fixture) {
  const [existing] = await conn.execute(
    "SELECT id FROM cliente WHERE cuit = ? LIMIT 1",
    [fixture.cuit]
  );
  if (existing.length) return { id: existing[0].id, created: false };

  const [persona] = await conn.execute(
    "INSERT INTO persona (nombre, apellido, email, telefono) VALUES (?, ?, ?, ?)",
    [fixture.nombre, fixture.apellido, fixture.email, fixture.telefono]
  );
  const [cliente] = await conn.execute(
    "INSERT INTO cliente (persona_id, razon_social, cuit) VALUES (?, ?, ?)",
    [persona.insertId, fixture.razonSocial, fixture.cuit]
  );
  return { id: cliente.insertId, created: true };
}

async function findOrCreateClaim(conn, fixture) {
  const [existing] = await conn.execute(
    "SELECT id FROM reclamos WHERE detalles = ? LIMIT 1",
    [fixture.detalles]
  );
  if (existing.length) return { id: existing[0].id, created: false };

  const [claim] = await conn.execute(
    "INSERT INTO reclamos (detalles, fecha) VALUES (?, ?)",
    [fixture.detalles, dateRelativeToToday(fixture.dias)]
  );
  return { id: claim.insertId, created: true };
}

async function findOrCreateOrder(conn, fixture, clienteId, tipoServicioId, tecnicoId, reclamoId) {
  const observacion = `${DEMO_MARKER} ${fixture.codigo} - Orden de ejemplo para reportes.`;
  const [existing] = await conn.execute(
    "SELECT id, reclamos_id FROM orden_servicio WHERE observacion = ? LIMIT 1",
    [observacion]
  );
  if (existing.length) {
    const order = existing[0];
    if (reclamoId && !order.reclamos_id) {
      await conn.execute(
        "UPDATE orden_servicio SET reclamos_id = ? WHERE id = ? AND reclamos_id IS NULL",
        [reclamoId, order.id]
      );
    }
    return { id: order.id, created: false };
  }

  const fechaCreacion = dateRelativeToToday(fixture.dias);
  const fechaServicio = dateOffset(fechaCreacion, fixture.estado === "completada" ? 2 : 5);
  const fechaCompletado = fixture.estado === "completada"
    ? `${dateOffset(fechaCreacion, 4)} 16:00:00`
    : null;
  const [order] = await conn.execute(
    `INSERT INTO orden_servicio
       (cliente_id, observacion, estado, prioridad, fecha_creacion, fecha_servicio,
        fecha_completado, costo, tipo_servicio_id, tecnico_id, reclamos_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      clienteId,
      observacion,
      fixture.estado,
      fixture.prioridad,
      fechaCreacion,
      fechaServicio,
      fechaCompletado,
      fixture.costo,
      tipoServicioId,
      tecnicoId,
      reclamoId
    ]
  );
  return { id: order.insertId, created: true };
}

async function seedDemoData() {
  const conn = await pool.getConnection();
  let transactionStarted = false;
  try {
    await conn.beginTransaction();
    transactionStarted = true;

    const [[tecnicos], [tiposServicio]] = await Promise.all([
      conn.execute("SELECT id FROM tecnico ORDER BY id"),
      conn.execute("SELECT id FROM tipo_servicio ORDER BY id")
    ]);
    if (!tecnicos.length) {
      throw new Error("No hay técnicos. Cree al menos un técnico antes de cargar los datos demo.");
    }
    if (!tiposServicio.length) {
      throw new Error("No hay tipos de servicio. Cree al menos un tipo antes de cargar los datos demo.");
    }

    let clientesNuevos = 0;
    let reclamosNuevos = 0;
    let ordenesNuevas = 0;
    const clientes = [];
    for (const fixture of CLIENT_FIXTURES) {
      const result = await findOrCreateClient(conn, fixture);
      clientes.push(result.id);
      if (result.created) clientesNuevos++;
    }

    const reclamos = [];
    for (const fixture of CLAIM_FIXTURES) {
      const result = await findOrCreateClaim(conn, fixture);
      reclamos.push(result.id);
      if (result.created) reclamosNuevos++;
    }

    for (const fixture of ORDER_FIXTURES) {
      const result = await findOrCreateOrder(
        conn,
        fixture,
        clientes[fixture.cliente],
        tiposServicio[fixture.servicio % tiposServicio.length].id,
        tecnicos[fixture.tecnico % tecnicos.length].id,
        fixture.reclamo === undefined ? null : reclamos[fixture.reclamo]
      );
      if (result.created) ordenesNuevas++;
    }

    await conn.commit();
    transactionStarted = false;
    console.log("Datos demo cargados correctamente.");
    console.log(`Clientes nuevos: ${clientesNuevos}`);
    console.log(`Órdenes nuevas: ${ordenesNuevas}`);
    console.log(`Reclamos nuevos: ${reclamosNuevos}`);
    console.log("Los registros existentes con CUIT o marcador demo fueron reutilizados.");
  } catch (error) {
    if (transactionStarted) {
      try {
        await conn.rollback();
      } catch (rollbackError) {
        console.error("No se pudo revertir la transacción:", rollbackError.message);
      }
    }
    throw error;
  } finally {
    conn.release();
  }
}

if (require.main === module) {
  if (!process.argv.includes("--apply")) {
    console.log("Modo seguro: no se modificó la base de datos.");
    console.log("Para insertar los clientes, órdenes y reclamos demo, ejecutá:");
    console.log("  npm run seed-demo-data -- --apply");
  } else {
    seedDemoData().catch((error) => {
      console.error("Error al cargar los datos demo:", error.message);
      process.exitCode = 1;
    });
  }
}

module.exports = { seedDemoData, dateOffset, dateRelativeToToday };
