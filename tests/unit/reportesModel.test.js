let mockExecute;
let mockRelease;
let mockGetConnection;

jest.mock("../../src/config/db", () => ({
  getConnection: jest.fn(() => Promise.resolve({ execute: mockExecute, release: mockRelease }))
}));

const db = require("../../src/config/db");
const reportesModel = require("../../src/models/reportesModel");

describe("reportesModel", () => {
  beforeEach(() => {
    mockExecute = jest.fn();
    mockRelease = jest.fn();
    mockGetConnection = db.getConnection;
    mockGetConnection.mockClear();
  });

  test.each(["2025-02-29", "10-12-2025", "2025-13-01"])(
    "rechaza fecha inválida: %s",
    async (desde) => {
      await expect(reportesModel.getReport({ tipo: "ordenes", desde, hasta: "2025-12-31" }))
        .rejects.toMatchObject({ statusCode: 400 });
      expect(mockGetConnection).not.toHaveBeenCalled();
    }
  );

  test("rechaza un tipo de reporte no permitido", async () => {
    await expect(reportesModel.getReport({ tipo: "ordenes; DROP TABLE cliente" }))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(mockGetConnection).not.toHaveBeenCalled();
  });

  test("rechaza un rango de fechas invertido", async () => {
    await expect(reportesModel.getReport({
      tipo: "clientes",
      desde: "2025-12-31",
      hasta: "2025-01-01"
    })).rejects.toMatchObject({ statusCode: 400 });
  });

  test("valida filtros dependientes del tipo de reporte", async () => {
    await expect(reportesModel.getReport({ tipo: "ordenes", campoFecha: "fecha_visita" }))
      .rejects.toMatchObject({ statusCode: 400 });
    await expect(reportesModel.getReport({ tipo: "ordenes", costoMin: "100", costoMax: "10" }))
      .rejects.toMatchObject({ statusCode: 400 });
    await expect(reportesModel.getReport({ tipo: "clientes", buscar: ["mal"] }))
      .rejects.toMatchObject({ statusCode: 400 });
  });

  test("filtra órdenes por fecha y parámetros de orden sin interpolarlos", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ id: 8 }]])
      .mockResolvedValueOnce([[{ cantidad_ordenes: 1 }]])
      .mockResolvedValueOnce([[{ estado: "completada", cantidad: 1 }]])
      .mockResolvedValueOnce([[{ prioridad: "alta", cantidad: 1 }]]);

    const report = await reportesModel.getReport({
      tipo: "ordenes",
      campoFecha: "fecha_servicio",
      desde: "2025-01-01",
      hasta: "2025-01-31",
      estado: "completada",
      prioridad: "alta",
      tipoServicioId: "3",
      reclamo: "con",
      costoMin: "10.50",
      costoMax: "200"
    });

    expect(report.datos).toEqual([{ id: 8 }]);
    expect(mockExecute).toHaveBeenCalledTimes(4);
    expect(mockExecute.mock.calls[0][0]).toContain("o.fecha_servicio >= ?");
    expect(mockExecute.mock.calls[0][0]).toContain("o.fecha_servicio < DATE_ADD(?, INTERVAL 1 DAY)");
    expect(mockExecute.mock.calls[0][1]).toEqual([
      "2025-01-01", "2025-01-31", "completada", "alta", 3, 10.5, 200
    ]);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test("resume actividad del cliente y aplica la fecha de alta y filtros de texto", async () => {
    mockExecute.mockResolvedValueOnce([[]]);

    const report = await reportesModel.getReport({
      tipo: "clientes",
      campoFecha: "clientes",
      desde: "2025-01-01",
      hasta: "2025-01-31",
      buscar: "Acme",
      activo: "0",
      clienteId: "7",
      minOrdenes: "2"
    });

    const [query, values] = mockExecute.mock.calls[0];
    expect(report.metricas.cantidad_clientes).toBe(0);
    expect(query).toContain("c.fecha_creacion >= ?");
    expect(query).toContain("GROUP_CONCAT");
    expect(values).toEqual([
      0, 7, "%Acme%", "%Acme%", "%Acme%", "%Acme%", "%Acme%",
      "2025-01-01", "2025-01-31", 2
    ]);
    expect(query).toContain("c.id = ?");
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test("calcula el resumen de técnicos por período de visitas completadas", async () => {
    mockExecute.mockResolvedValueOnce([[
      { tecnico_id: 2, ordenes_asignadas: 3, ordenes_completadas: 2, visitas_realizadas: 4 }
    ]]);

    const report = await reportesModel.getReport({
      tipo: "tecnicos",
      campoFecha: "fecha_visita",
      desde: "2025-01-01",
      hasta: "2025-01-31",
      estado: "completada",
      tecnicoId: "2",
      tipoServicioId: "3"
    });

    const [query, values] = mockExecute.mock.calls[0];
    expect(query).toContain("duracion_promedio_visita_minutos");
    expect(query).toContain("TIME_TO_SEC(TIMEDIFF");
    expect(query).toContain("EXISTS (SELECT 1 FROM visita_tecnica v2");
    expect(values).toEqual([
      "completada", 3, "2025-01-01", "2025-01-31", 2, "2025-01-01", "2025-01-31"
    ]);
    expect(report.metricas).toMatchObject({
      ordenes_asignadas: 3,
      ordenes_completadas: 2,
      visitas_realizadas: 4
    });
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test("incluye todo el historial del técnico cuando no se especifican fechas", async () => {
    mockExecute.mockResolvedValueOnce([[
      { tecnico_id: 2, ordenes_asignadas: 3, visitas_realizadas: 4 }
    ]]);

    const report = await reportesModel.getReport({ tipo: "tecnicos", campoFecha: "fecha_visita" });
    const [query, values] = mockExecute.mock.calls[0];

    expect(query).not.toContain("EXISTS (SELECT 1 FROM visita_tecnica v2");
    expect(query).not.toContain("v.fecha_visita >= ?");
    expect(values).toEqual([]);
    expect(report.metricas).toMatchObject({
      ordenes_asignadas: 3,
      visitas_realizadas: 4
    });
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });
});
