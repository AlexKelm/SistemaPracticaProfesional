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
    expect(mockExecute).toHaveBeenLastCalledWith(expect.stringContaining('WHERE orden_servicio_id = ?'), [8]);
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

  test('crea visita con datos asociados a su orden', async () => {
    mockExecute
      .mockResolvedValueOnce([[{ id: 8 }]])
      .mockResolvedValueOnce([{ insertId: 12 }]);

    const result = await visitaTecnicaModel.create(8, {
      fecha_visita: '2026-12-10',
      hora_inicio: '09:30',
      direccion: 'Calle 123',
      estado: 'programada'
    });

    expect(result.insertId).toBe(12);
    expect(mockExecute).toHaveBeenLastCalledWith(
      expect.stringContaining('INSERT INTO visita_tecnica'),
      ['2026-12-10', '09:30:00', null, 'Calle 123', null, 'programada', null, 8]
    );
  });

  test('no permite actualizar una visita que pertenece a otra orden', async () => {
    mockExecute.mockResolvedValueOnce([[]]);

    await expect(visitaTecnicaModel.update(8, 12, { estado: 'completada' })).resolves.toBeNull();
    expect(mockExecute).toHaveBeenCalledTimes(1);
    expect(mockExecute).toHaveBeenCalledWith(
      expect.stringContaining('id = ? AND orden_servicio_id = ?'),
      [12, 8]
    );
  });
});
