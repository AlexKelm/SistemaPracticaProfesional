const express = require("express");
const visitaTecnicaModel = require("../models/visitaTecnicaModel");
const logger = require("../config/logger");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const visitas = await visitaTecnicaModel.getAll();
    res.json(visitas);
  } catch (error) {
    logger.error({ error: error.message }, "Error al listar visitas técnicas");
    res.status(500).json({ error: "Error al listar visitas técnicas" });
  }
});

module.exports = router;
