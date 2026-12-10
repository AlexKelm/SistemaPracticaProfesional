-- Ejecutar una sola vez en instalaciones que ya tienen la tabla visita_tecnica.
-- Respaldar la base antes de aplicar esta migración.
ALTER TABLE visita_tecnica
  CHANGE COLUMN observacion observaciones TEXT DEFAULT NULL,
  ADD COLUMN hora_inicio TIME DEFAULT NULL,
  ADD COLUMN hora_cierre TIME DEFAULT NULL,
  ADD COLUMN direccion VARCHAR(255) DEFAULT NULL,
  ADD COLUMN descripcion TEXT DEFAULT NULL,
  ADD COLUMN estado VARCHAR(30) NOT NULL DEFAULT 'programada';
