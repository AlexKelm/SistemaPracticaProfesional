-- Ejecutar una sola vez en bases existentes que ya tengan visita_tecnica.
-- Respaldar la base antes de aplicar esta migración.
ALTER TABLE reclamos
  ADD COLUMN visita_tecnica_id INT(11) DEFAULT NULL,
  ADD KEY idx_reclamo_visita_tecnica (visita_tecnica_id),
  ADD CONSTRAINT fk_reclamo_visita_tecnica
    FOREIGN KEY (visita_tecnica_id) REFERENCES visita_tecnica (id)
    ON DELETE SET NULL ON UPDATE CASCADE;
