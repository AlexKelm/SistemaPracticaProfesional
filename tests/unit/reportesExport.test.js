const ExcelJS = require("exceljs");
const reportesExport = require("../../src/services/reportesExport");

const report = {
  tipo: "ordenes",
  filtros: { tipo: "ordenes", desde: "2025-01-01", hasta: "2025-01-31" },
  metricas: {
    cantidad_ordenes: 1,
    promedio_resolucion_dias: 2,
    ingresos_totales: 1500,
    promedio_por_orden: 1500,
    tasa_reclamos: 0
  },
  datos: [{
    id: 8,
    fecha_creacion: "2025-01-10",
    razon_social: "Cliente de prueba",
    estado: "completada",
    costo: 1500,
    cantidad_visitas: 2
  }]
};

describe("exportación de reportes", () => {
  test("genera un Excel con resumen y filas del reporte", async () => {
    const buffer = await reportesExport.generateExcel(report);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const worksheet = workbook.getWorksheet("Reporte");

    expect(worksheet.getCell("A1").value).toBe("Reporte de órdenes de servicio");
    expect(worksheet.getCell("A6").value).toBe("Órdenes filtradas");
    expect(worksheet.getRow(13).values).toContain(8);
  });

  test("genera un PDF válido", async () => {
    const buffer = await reportesExport.generatePdf(report);

    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
