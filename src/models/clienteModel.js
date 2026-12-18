const { getConnection, pool } = require("../config/db");
const logger = require("../config/logger");
const {
  requiredText,
  requiredEmail,
  requiredCuit,
  requiredPhone
} = require("../utils/fieldValidation");

// Obtener todos los clientes con sus datos de persona
async function getAll() {
  const conn = await getConnection();
  const [rows] = await conn.execute(
    `SELECT 
      c.id, 
      c.razon_social, 
      c.cuit, 
      c.fecha_creacion, 
      c.activo,
      p.id AS persona_id,
      p.nombre, 
      p.apellido, 
      p.email, 
      p.telefono
     FROM cliente c
     JOIN persona p ON c.persona_id = p.id
     ORDER BY c.razon_social`
  );
  return rows;
}

// Obtener cliente por ID con sus datos de persona
async function getById(id) {
  const conn = await getConnection();
  const [rows] = await conn.execute(
    `SELECT 
      c.id, 
      c.razon_social, 
      c.cuit, 
      c.fecha_creacion, 
      c.activo,
      p.id AS persona_id,
      p.nombre, 
      p.apellido, 
      p.email, 
      p.telefono
     FROM cliente c
     JOIN persona p ON c.persona_id = p.id
     WHERE c.id = ?`,
    [id]
  );
  return rows[0];
}

// Crear cliente (primero crea persona, luego cliente)
async function create(data) {
  const input = data || {};
  const razon_social = requiredText(input.razon_social, "Razón social", 200);
  const cuit = requiredCuit(input.cuit);
  const nombre = requiredText(input.nombre, "Nombre de referencia", 100);
  const apellido = requiredText(input.apellido, "Apellido de referencia", 100);
  const telefono = requiredPhone(input.telefono);
  const email = requiredEmail(input.email);
  const conn = await pool.getConnection();
  let transactionStarted = false;
  try {
    // Iniciar transacción para garantizar la atomicidad
    await conn.beginTransaction();
    transactionStarted = true;

    // 1) Crear persona del cliente
    const [personaResult] = await conn.execute(
      `INSERT INTO persona (nombre, apellido, email, telefono) VALUES (?, ?, ?, ?)`,
      [nombre, apellido, email, telefono]
    );
    const persona_id = personaResult.insertId;

    // 2) Crear cliente
    const [result] = await conn.execute(
      `INSERT INTO cliente (persona_id, razon_social, cuit) VALUES (?, ?, ?)`,
      [persona_id, razon_social, cuit]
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
    // Asegurar que la conexión se libere al pool (si aplica en tu driver)
    if (conn.release) conn.release();
  }
}

// Actualizar cliente (actualiza datos en persona)
async function update(id, data) {
  const conn = await getConnection();
  try {
    const { razon_social, cuit, nombre, apellido, telefono, email } = data;

    if (razon_social !== undefined) requiredText(razon_social, "Razón social", 200);
    if (cuit !== undefined) requiredCuit(cuit);
    if (nombre !== undefined) requiredText(nombre, "Nombre de referencia", 100);
    if (apellido !== undefined) requiredText(apellido, "Apellido de referencia", 100);
    if (telefono !== undefined) requiredPhone(telefono);
    if (email !== undefined) requiredEmail(email);

    // 1) Obtener persona_id del cliente
    const [clienteRows] = await conn.execute(`SELECT persona_id FROM cliente WHERE id = ?`, [id]);
    if (!clienteRows.length) {
      throw new Error("Cliente no encontrado");
    }
    const persona_id = clienteRows[0].persona_id;

    // 2) Actualizar datos de persona
    if (nombre !== undefined || apellido !== undefined || telefono !== undefined || email !== undefined) {
      const updates = [];
      const valores = [];
      if (nombre !== undefined) { updates.push('nombre = ?'); valores.push(nombre && nombre.trim() ? nombre : null); }
      if (apellido !== undefined) { updates.push('apellido = ?'); valores.push(apellido && apellido.trim() ? apellido : null); }
      if (email !== undefined) { updates.push('email = ?'); valores.push(email && email.trim() ? email : null); }
      if (telefono !== undefined) { updates.push('telefono = ?'); valores.push(telefono && telefono.trim() ? telefono : null); }
      
      if (updates.length > 0) {
        valores.push(persona_id);
        await conn.execute(`UPDATE persona SET ${updates.join(', ')} WHERE id = ?`, valores);
      }
    }

    // 3) Actualizar datos de cliente
    if (razon_social !== undefined || cuit !== undefined) {
      const updates = [];
      const valores = [];
      if (razon_social !== undefined) { updates.push('razon_social = ?'); valores.push(razon_social); }
      if (cuit !== undefined) { updates.push('cuit = ?'); valores.push(cuit); }
      
      if (updates.length > 0) {
        valores.push(id);
        const [result] = await conn.execute(`UPDATE cliente SET ${updates.join(', ')} WHERE id = ?`, valores);
        return result;
      }
    }

    return { affectedRows: 1 };
  } catch (error) {
    throw error;
  }
}

// Eliminar cliente (primero obtiene persona_id, luego elimina cliente y persona)
async function remove(id) {
  const conn = await getConnection();
  try {
    logger.debug({ clienteId: id, type: typeof id }, "Intentando eliminar cliente");
    
    // 1) Obtener persona_id antes de eliminar
    const [clienteRows] = await conn.execute(
      "SELECT persona_id FROM cliente WHERE id = ?",
      [id]
    );
    
    logger.debug({ result: clienteRows }, "Resultado de búsqueda cliente");
    
    if (!clienteRows.length) {
      throw new Error("Cliente no encontrado");
    }
    
    const persona_id = clienteRows[0].persona_id;
    logger.debug({ persona_id }, "Cliente encontrado");
    
    // 2) Eliminar cliente (esto elimina en cascada persona_referencia)
    await conn.execute("DELETE FROM cliente WHERE id = ?", [id]);
    logger.debug("Cliente eliminado");
    
    // 3) Eliminar persona asociada
    const [result] = await conn.execute("DELETE FROM persona WHERE id = ?", [persona_id]);
    logger.debug("Persona eliminada");
    
    return result;
  } catch (error) {
    throw error;
  }
}

module.exports = {
  getAll,
  getById,
  create,
  update,
  remove
};
