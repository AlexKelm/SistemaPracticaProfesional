let mockExecute;

jest.mock('../../src/config/db', () => ({
  getConnection: jest.fn(() => Promise.resolve({ execute: mockExecute }))
}));

const visitaTecnicaModel = require('../../src/models/visitaTecnicaModel');

describe('visitaTecnicaModel', () => {
  beforeEach(() => {
    mockExecute = jest.fn();
  });

  test('lista visitas de una orden existente', async () => {
    const visitas = [{ id_visita: 3, estado: 'programada' }];
    mockExecute
      .mockResolvedValueOnce([[{ id: 8 }]])
      .mockResolvedValueOnce([visitas]);

    await expect(visitaTecnicaModel.getByOrder('8')).resolves.toEqual(visitas);
    expect(mockExecute).toHaveBeenLastCalledWith(expect.stringContaining('WHERE v.orden_servicio_id = ?'), [8]);
    expect(mockExecute.mock.calls[1][0]).toContain("tecnico_nombre");
  });

  test('no lista visitas cuando la orden no existe', async () => {
    mockExecute.mockResolvedValueOnce([[]]);

    await expect(visitaTecnicaModel.getByOrder(999)).rejects.toMatchObject({ statusCode: 404 });
    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  test('requiere una fecha válida al crear una visita', async () => {
    await expect(visitaTecnicaModel.create(1, { fecha_visita: '2026-02-30' }))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  test('requiere un técnico al crear una visita', async () => {
    await expect(visitaTecnicaModel.create(1, { fecha_visita: '2026-12-10' }))
      .rejects.toMatchObject({ statusCode: 400, message: 'tecnico_id es obligatorio' });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  test.each(["descripcion", "observaciones"])("limita el largo de %s al crear una visita", async (field) => {
    await expect(visitaTecnicaModel.create(1, {
      fecha_visita: "2026-12-10",
      tecnico_id: 2,
      [field]: "x".repeat(2001)
    })).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining("2000 caracteres") });
    expect(mockExecute).not.toHaveBeenCalled();
  });

  test('crea visita con datos asociados a su orden', async () => {
    mockExecute
      .mockResolvedValueOnce([[{ id: 8, fecha_servicio: '2026-12-09' }]])
      .mockResolvedValueOnce([[{ id: 2 }]])
      .mockResolvedValueOnce([{ insertId: 12 }]);

    const result = await visitaTecnicaModel.create(8, {
      fecha_visita: '2026-12-10',
      tecnico_id: '2',
      hora_inicio: '09:30',
      direccion: 'Calle 123',
      estado: 'programada'
    });

    expect(result.insertId).toBe(12);
    expect(mockExecute).toHaveBeenLastCalledWith(
      expect.stringContaining('INSERT INTO visita_tecnica'),
      ['2026-12-10', '09:30:00', null, 'Calle 123', null, 'programada', null, 8, 2]
    );
  });

  test('rechaza una visita en el día del servicio o antes', async () => {
    mockExecute.mockResolvedValueOnce([[{ id: 8, fecha_servicio: '2026-12-10' }]]);

    await expect(visitaTecnicaModel.create(8, {
      fecha_visita: '2026-12-10',
      tecnico_id: 2
    })).rejects.toMatchObject({
      statusCode: 400,
      message: 'La fecha de la visita debe ser posterior a la fecha del servicio'
    });
    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  test('rechaza un técnico que no existe', async () => {
    mockExecute
      .mockResolvedValueOnce([[{ id: 8, fecha_servicio: '2026-12-09' }]])
      .mockResolvedValueOnce([[]]);

    await expect(visitaTecnicaModel.create(8, {
      fecha_visita: '2026-12-10',
      tecnico_id: 99
    })).rejects.toMatchObject({ statusCode: 400, message: 'El técnico asignado no existe' });
    expect(mockExecute).toHaveBeenCalledTimes(2);
  });

  test('actualiza el técnico asignado a una visita', async () => {
    mockExecute
      .mockResolvedValueOnce([[{ id: 12 }]])
      .mockResolvedValueOnce([[{ id: 3 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    await expect(visitaTecnicaModel.update(8, 12, { tecnico_id: "3" }))
      .resolves.toMatchObject({ affectedRows: 1 });
    expect(mockExecute).toHaveBeenLastCalledWith(
      expect.stringContaining("UPDATE visita_tecnica SET tecnico_id = ?"),
      [3, 12, 8]
    );
  });

  test('rechaza cambiar una visita para que quede antes o en el día del servicio', async () => {
    mockExecute.mockResolvedValueOnce([[
      { id: 12, fecha_visita: '2026-12-11', fecha_servicio: '2026-12-10' }
    ]]);

    await expect(visitaTecnicaModel.update(8, 12, { fecha_visita: '2026-12-10' }))
      .rejects.toMatchObject({
        statusCode: 400,
        message: 'La fecha de la visita debe ser posterior a la fecha del servicio'
      });
    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  test('no permite actualizar una visita que pertenece a otra orden', async () => {
    mockExecute.mockResolvedValueOnce([[]]);

    await expect(visitaTecnicaModel.update(8, 12, { estado: 'completada' })).resolves.toBeNull();
    expect(mockExecute).toHaveBeenCalledTimes(1);
    expect(mockExecute).toHaveBeenCalledWith(
      expect.stringContaining('v.id = ? AND v.orden_servicio_id = ?'),
      [12, 8]
    );
  });
});
