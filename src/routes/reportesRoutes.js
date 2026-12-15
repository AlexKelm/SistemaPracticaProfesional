const express = require("express");
const reportesModel = require("../models/reportesModel");
const logger = require("../config/logger");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const reporte = await reportesModel.getReport(req.query);
    res.json(reporte);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    logger.error({ error: error.message }, "Error al generar reporte");
    res.status(500).json({ error: "Error al generar el reporte" });
  }
});

module.exports = router;
