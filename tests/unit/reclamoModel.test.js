let mockExecute;
let mockRelease;
let mockPoolConnection;

jest.mock("../../src/config/db", () => ({
  getConnection: jest.fn(() => Promise.resolve({ execute: mockExecute, release: mockRelease })),
  pool: { getConnection: jest.fn(() => Promise.resolve(mockPoolConnection)) }
}));

const reclamoModel = require("../../src/models/reclamoModel");

describe("reclamoModel", () => {
  beforeEach(() => {
    mockExecute = jest.fn();
    mockRelease = jest.fn();
    mockPoolConnection = {
      execute: mockExecute,
      beginTransaction: jest.fn().mockResolvedValue(),
      commit: jest.fn().mockResolvedValue(),
      rollback: jest.fn().mockResolvedValue(),
      release: mockRelease
    };
  });

  test("lista reclamos con los datos de su visita relacionada", async () => {
    mockExecute.mockResolvedValueOnce([[
      { id: 1, visita_tecnica_id: 7, fecha_visita: "2026-12-10", orden_servicio_id: 4 }
    ]]);

    const rows = await reclamoModel.getAll();

    expect(rows[0].visita_tecnica_id).toBe(7);
    expect(mockExecute.mock.calls[0][0]).toContain("LEFT JOIN visita_tecnica");
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test("obtiene un reclamo por ID con su visita relacionada", async () => {
    mockExecute.mockResolvedValueOnce([[
      { id: 2, visita_tecnica_id: 8, visita_estado: "completada" }
    ]]);

    const row = await reclamoModel.getById(2);

    expect(row.visita_tecnica_id).toBe(8);
    expect(mockExecute.mock.calls[0][1]).toEqual([2]);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test("crea un reclamo asociado a una visita existente", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ id: 8, orden_servicio_id: 12 }]])
      .mockResolvedValueOnce([{ insertId: 31 }]);

    await reclamoModel.create({
      detalles: "Revisar el equipo",
      fecha: "2026-12-10",
      visita_tecnica_id: 8
    });

    expect(mockExecute).toHaveBeenNthCalledWith(
      1,
      "SELECT id, orden_servicio_id FROM visita_tecnica WHERE id = ?",
      [8]
    );
    expect(mockExecute).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("INSERT INTO reclamos (detalles, fecha, visita_tecnica_id)"),
      ["Revisar el equipo", "2026-12-10", 8]
    );
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test("rechaza una visita inexistente sin insertar el reclamo", async () => {
    mockExecute.mockResolvedValueOnce([[]]);

    await expect(reclamoModel.create({
      detalles: "Revisar el equipo",
      fecha: "2026-12-10",
      visita_tecnica_id: 99
    })).rejects.toMatchObject({ statusCode: 404 });

    expect(mockExecute).toHaveBeenCalledTimes(1);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test("rechaza crear un reclamo sin detalles", async () => {
    await expect(reclamoModel.create({ detalles: " " }))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  test.each([
    [{ detalles: "Reclamo", fecha: "2026-02-30" }, "fecha es obligatoria"],
    [{ detalles: "x".repeat(401), fecha: "2026-12-10" }, "no puede superar 400 caracteres"],
    [{ detalles: "Reclamo" }, "fecha es obligatoria"]
  ])("rechaza un reclamo con fecha o longitud inválida", async (data, message) => {
    await expect(reclamoModel.create(data))
      .rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining(message) });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  test("impide asociar una visita de otra orden al reclamo", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ visita_tecnica_id: null }]])
      .mockResolvedValueOnce([[{ id: 8, orden_servicio_id: 12 }]])
      .mockResolvedValueOnce([[{ id: 4 }]]);

    await expect(reclamoModel.update(3, { visita_tecnica_id: 8 }))
      .rejects.toMatchObject({ statusCode: 400 });

    expect(mockExecute).toHaveBeenCalledTimes(3);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test("actualiza la relación si la visita pertenece a una orden del reclamo", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ visita_tecnica_id: null }]])
      .mockResolvedValueOnce([[{ id: 8, orden_servicio_id: 12 }]])
      .mockResolvedValueOnce([[{ id: 12 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const result = await reclamoModel.update(3, { visita_tecnica_id: 8 });

    expect(result.affectedRows).toBe(1);
    expect(mockExecute).toHaveBeenLastCalledWith(
      "UPDATE reclamos SET visita_tecnica_id = ? WHERE id = ?",
      [8, 3]
    );
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test("permite quitar una visita relacionada", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ visita_tecnica_id: 8 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    await reclamoModel.update(3, { visita_tecnica_id: null });

    expect(mockExecute).toHaveBeenCalledWith(
      "UPDATE reclamos SET visita_tecnica_id = ? WHERE id = ?",
      [null, 3]
    );
  });

  test("permite editar otros campos sin revalidar la visita ya guardada", async () => {
    mockExecute
      .mockResolvedValueOnce([[{ visita_tecnica_id: 8 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    await reclamoModel.update(3, {
      detalles: "Detalles actualizados",
      visita_tecnica_id: 8
    });

    expect(mockExecute).toHaveBeenCalledTimes(2);
    expect(mockExecute).toHaveBeenLastCalledWith(
      "UPDATE reclamos SET detalles = ?, visita_tecnica_id = ? WHERE id = ?",
      ["Detalles actualizados", 8, 3]
    );
  });

  test("no trata como inexistente un reclamo que no tuvo cambios efectivos", async () => {
    mockExecute
      .mockResolvedValueOnce([{ affectedRows: 0 }])
      .mockResolvedValueOnce([[{ id: 3 }]]);

    const result = await reclamoModel.update(3, { detalles: "Mismo detalle" });

    expect(result.affectedRows).toBe(1);
  });

  test("desvincula el reclamo de órdenes y lo elimina en una transacción", async () => {
    mockExecute
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const result = await reclamoModel.remove(3);

    expect(result.affectedRows).toBe(1);
    expect(mockPoolConnection.beginTransaction).toHaveBeenCalledTimes(1);
    expect(mockExecute).toHaveBeenNthCalledWith(
      1,
      "UPDATE orden_servicio SET reclamos_id = NULL WHERE reclamos_id = ?",
      [3]
    );
    expect(mockExecute).toHaveBeenNthCalledWith(
      2,
      "DELETE FROM reclamos WHERE id = ?",
      [3]
    );
    expect(mockPoolConnection.commit).toHaveBeenCalledTimes(1);
    expect(mockPoolConnection.rollback).not.toHaveBeenCalled();
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });
});
