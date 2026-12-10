const express = require("express");
const visitaTecnicaModel = require("../models/visitaTecnicaModel");
const logger = require("../config/logger");

const router = express.Router({ mergeParams: true });

function sendError(res, error, action) {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  logger.error({ error: error.message }, action);
  return res.status(500).json({ error: "Error interno al procesar la visita técnica" });
}

router.get("/", async (req, res) => {
  try {
    const visitas = await visitaTecnicaModel.getByOrder(req.params.ordenId);
    res.json(visitas);
  } catch (error) {
    sendError(res, error, "Error al obtener visitas técnicas");
  }
});

router.post("/", async (req, res) => {
  try {
    const result = await visitaTecnicaModel.create(req.params.ordenId, req.body);
    res.status(201).json({ message: "Visita técnica creada", id_visita: result.insertId });
  } catch (error) {
    sendError(res, error, "Error al crear visita técnica");
  }
});

router.put("/:visitaId", async (req, res) => {
  try {
    const result = await visitaTecnicaModel.update(req.params.ordenId, req.params.visitaId, req.body);
    if (!result) return res.status(404).json({ error: "Visita técnica no encontrada para esta orden" });
    res.json({ message: "Visita técnica actualizada" });
  } catch (error) {
    sendError(res, error, "Error al actualizar visita técnica");
  }
});

router.delete("/:visitaId", async (req, res) => {
  try {
    const result = await visitaTecnicaModel.remove(req.params.ordenId, req.params.visitaId);
    if (!result.affectedRows) {
      return res.status(404).json({ error: "Visita técnica no encontrada para esta orden" });
    }
    res.json({ message: "Visita técnica eliminada" });
  } catch (error) {
    sendError(res, error, "Error al eliminar visita técnica");
  }
});

module.exports = router;
