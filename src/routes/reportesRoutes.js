const express = require("express");
const reportesModel = require("../models/reportesModel");
const reportesExport = require("../services/reportesExport");
const logger = require("../config/logger");

const router = express.Router();

router.get("/export", async (req, res) => {
  try {
    const formato = req.query.formato;
    if (formato !== "pdf" && formato !== "excel") {
      return res.status(400).json({ error: "formato debe ser pdf o excel" });
    }

    const reporte = await reportesModel.getReport(req.query);
    const extension = formato === "pdf" ? "pdf" : "xlsx";
    const buffer = formato === "pdf"
      ? await reportesExport.generatePdf(reporte)
      : await reportesExport.generateExcel(reporte);
    const filename = `reporte-${reporte.tipo}-${new Date().toISOString().slice(0, 10)}.${extension}`;

    res.attachment(filename);
    res.type(formato === "pdf"
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.send(buffer);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    logger.error({ error: error.message }, "Error al exportar reporte");
    res.status(500).json({ error: "Error al exportar el reporte" });
  }
});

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
