const express = require("express");
const router = express.Router();
const reclamoModel = require("../models/reclamoModel");
const logger = require("../config/logger");

// GET todos los reclamos
router.get("/", async (req, res) => {
  try {
    const reclamos = await reclamoModel.getAll();
    res.json(reclamos);
  } catch (err) {
    logger.error({ error: err.message }, "Error al obtener reclamos");
    res.status(500).json({ error: "Error al obtener reclamos" });
  }
});

// GET reclamo por ID
router.get("/:id", async (req, res) => {
  try {
    const reclamo = await reclamoModel.getById(req.params.id);
    if (!reclamo) return res.status(404).json({ error: "Reclamo no encontrado" });
    res.json(reclamo);
  } catch (err) {
    logger.error({ error: err.message }, "Error al obtener reclamo");
    res.status(500).json({ error: "Error al obtener reclamo" });
  }
});

// Crear reclamo
router.post("/", async (req, res) => {
  try {
    await reclamoModel.create(req.body);
    res.json({ message: "Reclamo creado correctamente" });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error({ error: err.message }, "Error al crear reclamo");
    res.status(500).json({ error: "Error al crear reclamo" });
  }
});

// Actualizar reclamo
router.put("/:id", async (req, res) => {
  try {
    const result = await reclamoModel.update(req.params.id, req.body);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Reclamo no encontrado" });
    }
    res.json({ message: "Reclamo actualizado correctamente" });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error({ error: err.message }, "Error al actualizar reclamo");
    res.status(500).json({ error: "Error al actualizar reclamo" });
  }
});

// Eliminar reclamo
router.delete("/:id", async (req, res) => {
  try {
    const result = await reclamoModel.remove(req.params.id);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Reclamo no encontrado" });
    }
    res.json({ message: "Reclamo eliminado correctamente" });
  } catch (err) {
    logger.error({ error: err.message }, "Error al eliminar reclamo");
    res.status(500).json({ error: "Error al eliminar reclamo" });
  }
});

module.exports = router;
