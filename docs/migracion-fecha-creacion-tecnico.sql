-- Ejecutar una sola vez en bases existentes para registrar la fecha de alta de cada tecnico.
-- Las fechas de tecnicos existentes quedan NULL porque no se guardaban previamente.
ALTER TABLE tecnico
  ADD COLUMN fecha_creacion TIMESTAMP NULL DEFAULT NULL;

ALTER TABLE tecnico
  ALTER COLUMN fecha_creacion SET DEFAULT CURRENT_TIMESTAMP;
