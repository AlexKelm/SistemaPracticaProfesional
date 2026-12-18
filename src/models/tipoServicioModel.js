const { getConnection } = require("../config/db");
const { requiredText } = require("../utils/fieldValidation");

// Obtener todos los tipos de servicio
async function getAll() {
  const conn = await getConnection();
  const [rows] = await conn.execute("SELECT * FROM tipo_servicio");
  return rows;
}

// Obtener tipo de servicio por ID
async function getById(id) {
  const conn = await getConnection();
  const [rows] = await conn.execute("SELECT * FROM tipo_servicio WHERE id = ?", [id]);
  return rows[0];
}

// Crear tipo de servicio
async function create(tipoServicio) {
  const { nombre, descripcion } = tipoServicio || {};
  const nombreValido = requiredText(nombre, "Nombre", 100);
  if (descripcion !== undefined && descripcion !== null &&
      (typeof descripcion !== "string" || descripcion.length > 100)) {
    const error = new Error("La descripción del tipo de servicio no puede superar 100 caracteres");
    error.statusCode = 400;
    throw error;
  }
  const conn = await getConnection();
  const [result] = await conn.execute(
    "INSERT INTO tipo_servicio (nombre, descripcion) VALUES (?, ?)",
    [nombreValido, descripcion || null]
  );
  return result;
}

// Actualizar tipo de servicio
async function update(id, tipoServicio) {
  const { nombre, descripcion } = tipoServicio;
  const conn = await getConnection();
  const [result] = await conn.execute(
    "UPDATE tipo_servicio SET nombre = ?, descripcion = ? WHERE id = ?",
    [nombre, descripcion || null, id]
  );
  return result;
}

// Eliminar tipo de servicio
async function remove(id) {
  const conn = await getConnection();
  const [result] = await conn.execute("DELETE FROM tipo_servicio WHERE id = ?", [id]);
  return result;
}

module.exports = { getAll, getById, create, update, remove };
