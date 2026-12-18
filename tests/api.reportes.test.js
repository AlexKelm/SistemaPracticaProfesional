const request = require("supertest");
const jwt = require("jsonwebtoken");
const reportesModel = require("../src/models/reportesModel");

jest.mock("../src/models/reportesModel", () => ({
  getReport: jest.fn()
}));

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-report-export-secret";
const app = require("../src/app");

describe("API de reportes", () => {
  const token = jwt.sign({ id: 1, username: "test", rol: "admin" }, process.env.JWT_SECRET);
  const reporte = {
    tipo: "ordenes",
    filtros: { tipo: "ordenes" },
    metricas: {
      cantidad_ordenes: 1,
      promedio_resolucion_dias: 2,
      ingresos_totales: 1500,
      promedio_por_orden: 1500,
      tasa_reclamos: 0
    },
    datos: [{ id: 8, razon_social: "Cliente de prueba", estado: "completada", costo: 1500 }]
  };

  beforeEach(() => {
    reportesModel.getReport.mockResolvedValue(reporte);
  });

  test("requiere autenticación para consultar reportes", async () => {
    const response = await request(app).get("/api/reportes?tipo=ordenes");

    expect(response.status).toBe(401);
  });

  test.each([
    ["pdf", "application/pdf", ".pdf", "%PDF-"],
    ["excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".xlsx", "PK"]
  ])("descarga el reporte en formato %s", async (formato, contentType, extension, signature) => {
    const response = await request(app)
      .get(`/api/reportes/export?tipo=ordenes&formato=${formato}`)
      .set("Authorization", `Bearer ${token}`)
      .buffer(true)
      .parse((response, callback) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => callback(null, Buffer.concat(chunks)));
      });

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain(contentType);
    expect(response.headers["content-disposition"]).toContain(extension);
    expect(response.body.subarray(0, signature.length).toString()).toBe(signature);
  });

  test("requiere autenticación para descargar reportes", async () => {
    const response = await request(app).get("/api/reportes/export?tipo=ordenes&formato=pdf");

    expect(response.status).toBe(401);
  });
});
