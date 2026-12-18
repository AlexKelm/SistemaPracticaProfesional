-- Ejecutar una sola vez en bases existentes que ya tengan visita_tecnica.
-- Respaldar la base antes de aplicar esta migración.
-- Si el ALTER termina pero falla un paso posterior, continuar desde ese paso;
-- no volver a ejecutar el ALTER porque la columna ya estará creada.
ALTER TABLE visita_tecnica
  ADD COLUMN tecnico_id INT(11) DEFAULT NULL AFTER orden_servicio_id,
  ADD KEY idx_visita_tecnico (tecnico_id),
  ADD CONSTRAINT fk_visita_tecnico
    FOREIGN KEY (tecnico_id) REFERENCES tecnico (id)
    ON DELETE NO ACTION ON UPDATE CASCADE;

SET @OLD_SQL_SAFE_UPDATES = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

UPDATE visita_tecnica v
JOIN orden_servicio o ON o.id = v.orden_servicio_id
SET v.tecnico_id = o.tecnico_id
WHERE v.tecnico_id IS NULL;

SET SQL_SAFE_UPDATES = @OLD_SQL_SAFE_UPDATES;

ALTER TABLE visita_tecnica
  MODIFY COLUMN tecnico_id INT(11) NOT NULL;
