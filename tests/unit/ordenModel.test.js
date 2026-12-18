let mockExecute, mockEnd;

jest.mock('../../src/config/db', () => ({
  getConnection: jest.fn(() => Promise.resolve({ execute: mockExecute, end: mockEnd }))
}));

const ordenModel = require('../../src/models/ordenModel');

function dateInFuture(days = 2) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

describe('ordenModel', () => {
  beforeEach(() => {
    mockExecute = jest.fn();
    mockEnd = jest.fn().mockResolvedValue();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('getAll', () => {
    test('retorna lista de órdenes con JOIN', async () => {
      const mockData = [
        { 
          id: 1, 
          cliente_id: 2,
          razon_social: 'Empresa A',
          estado: 'pendiente',
          tecnico_nombre: 'Juan Pérez'
        }
      ];
      mockExecute.mockResolvedValueOnce([mockData]);
      
      const rows = await ordenModel.getAll();
      
      expect(rows.length).toBe(1);
      expect(rows[0]).toHaveProperty('razon_social');
      expect(rows[0]).toHaveProperty('tecnico_nombre');
    });

    test('retorna array vacío si no hay órdenes', async () => {
      mockExecute.mockResolvedValueOnce([[]]);
      
      const rows = await ordenModel.getAll();
      
      expect(Array.isArray(rows)).toBe(true);
      expect(rows.length).toBe(0);
    });
  });

  describe('getById', () => {
    test('retorna orden con datos completos', async () => {
      const mockData = [{
        id: 99,
        cliente_id: 5,
        razon_social: 'Cliente Test',
        tipo_servicio_detalle: 'Reparación',
        tecnico_nombre: 'María González'
      }];
      mockExecute.mockResolvedValueOnce([mockData]);
      
      const row = await ordenModel.getById(99);
      
      expect(row.id).toBe(99);
      expect(row).toHaveProperty('razon_social');
      expect(mockExecute).toHaveBeenCalledWith(
        expect.stringContaining('WHERE o.id = ?'),
        [99]
      );
    });

    test('retorna undefined si orden no existe', async () => {
      mockExecute.mockResolvedValueOnce([[]]);
      
      const row = await ordenModel.getById(999);
      
      expect(row).toBeUndefined();
    });
  });

  describe('create', () => {
    test('crea orden con todos los parámetros', async () => {
      // SELECT cliente exists
      mockExecute.mockResolvedValueOnce([[{ id: 5 }]]);
      mockExecute
        .mockResolvedValueOnce([[{ id: 1 }]])
        .mockResolvedValueOnce([[{ id: 3 }]]);
      mockExecute.mockResolvedValueOnce([{ insertId: 10 }]);
      
      await ordenModel.create({
        cliente_id: 5,
        observacion: 'Test orden',
        estado: 'pendiente',
        prioridad: 'alta',
        fecha_creacion: '2025-11-20',
        fecha_servicio: dateInFuture(),
        costo: 1500.50,
        tipo_servicio_id: 1,
        tecnico_id: 3,
        reclamos_id: 2
      });
      
      expect(mockExecute).toHaveBeenCalledTimes(4);
    });

    test('usa valores por defecto si faltan campos opcionales', async () => {
      mockExecute
        .mockResolvedValueOnce([[{ id: 5 }]])
        .mockResolvedValueOnce([[{ id: 1 }]])
        .mockResolvedValueOnce([[{ id: 3 }]]);
      mockExecute.mockResolvedValueOnce([{ insertId: 10 }]);
      
      await ordenModel.create({
        cliente_id: 5,
        tipo_servicio_id: 1,
        tecnico_id: 3,
        fecha_servicio: dateInFuture()
      });
      
      expect(mockExecute).toHaveBeenCalledTimes(4);
    });

    test('genera fecha_creacion automática si falta', async () => {
      mockExecute
        .mockResolvedValueOnce([[{ id: 5 }]])
        .mockResolvedValueOnce([[{ id: 1 }]])
        .mockResolvedValueOnce([[{ id: 3 }]]);
      mockExecute.mockResolvedValueOnce([{ insertId: 10 }]);
      
      await ordenModel.create({
        cliente_id: 5,
        tipo_servicio_id: 1,
        tecnico_id: 3,
        fecha_servicio: dateInFuture()
      });
      
      expect(mockExecute).toHaveBeenCalledTimes(4);
    });

    test('usa la fecha local actual aunque se envíe otra fecha de creación', async () => {
      mockExecute
        .mockResolvedValueOnce([[{ id: 5 }]])
        .mockResolvedValueOnce([[{ id: 1 }]])
        .mockResolvedValueOnce([[{ id: 3 }]])
        .mockResolvedValueOnce([{ insertId: 10 }]);

      await ordenModel.create({
        cliente_id: 5,
        tipo_servicio_id: 1,
        tecnico_id: 3,
        fecha_creacion: '2000-01-01',
        fecha_servicio: dateInFuture()
      });

      const today = new Date();
      const expectedToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      expect(mockExecute.mock.calls[3][1][4]).toBe(expectedToday);
    });

    test.each([
      ['fecha actual', () => {
        const today = new Date();
        return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      }],
      ['fecha pasada', () => '2000-01-01'],
      ['sin fecha', () => null]
    ])('rechaza fecha de servicio %s', async (_label, getDate) => {
      await expect(ordenModel.create({
        cliente_id: 5,
        tipo_servicio_id: 1,
        tecnico_id: 3,
        fecha_servicio: getDate()
      }))
        .rejects.toMatchObject({ statusCode: 400 });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    test('lanza error si no puede setear cliente_id', async () => {
      await expect(ordenModel.create({}))
        .rejects.toMatchObject({ statusCode: 400, message: 'cliente_id debe ser un entero positivo' });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    test.each([
      [{ tipo_servicio_id: undefined }, "tipo_servicio_id debe ser un entero positivo"],
      [{ tecnico_id: undefined }, "tecnico_id debe ser un entero positivo"],
      [{ cliente_id: "abc" }, "cliente_id debe ser un entero positivo"],
      [{ costo: "-1" }, "El costo debe ser un número no negativo con hasta 2 decimales"],
      [{ costo: "1.234" }, "El costo debe ser un número no negativo con hasta 2 decimales"],
      [{ estado: "incorrecto" }, "estado no es válido"]
    ])('rechaza datos de orden inválidos antes de consultar la base', async (changes, message) => {
      const data = {
        cliente_id: 5,
        tipo_servicio_id: 1,
        tecnico_id: 3,
        fecha_servicio: dateInFuture(),
        ...changes
      };
      await expect(ordenModel.create(data))
        .rejects.toMatchObject({ statusCode: 400, message });
      expect(mockExecute).not.toHaveBeenCalled();
    });

    test('lanza error si cliente no existe', async () => {
      // SELECT cliente exists -> vacío
      mockExecute.mockResolvedValueOnce([[]]);
      
      await expect(ordenModel.create({
        cliente_id: 999,
        tipo_servicio_id: 1,
        tecnico_id: 3,
        fecha_creacion: '2025-11-20',
        fecha_servicio: dateInFuture()
      }))
        .rejects.toThrow('El cliente con id 999 no existe en la base de datos');
    });

    test('crea orden sin campos opcionales', async () => {
      mockExecute
        .mockResolvedValueOnce([[{ id: 5 }]])
        .mockResolvedValueOnce([[{ id: 1 }]])
        .mockResolvedValueOnce([[{ id: 3 }]]);
      mockExecute.mockResolvedValueOnce([{ insertId: 10 }]);

      await ordenModel.create({
        cliente_id: 5,
        tipo_servicio_id: 1,
        tecnico_id: 3,
        fecha_servicio: dateInFuture()
      });

      expect(mockExecute).toHaveBeenCalledTimes(4);
    });
  });

  describe('update', () => {
    test('actualiza múltiples campos', async () => {
      mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
      
      const res = await ordenModel.update(2, {
        estado: 'completada',
        observacion: 'Trabajo finalizado',
        costo: 2500.00
      });
      
      expect(res.affectedRows).toBe(1);
      expect(mockExecute).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE orden_servicio SET'),
        expect.arrayContaining(['completada', 'Trabajo finalizado', 2500.00, 2])
      );
    });

    test('actualiza solo los campos proporcionados', async () => {
      mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
      
      await ordenModel.update(5, { estado: 'completada' });
      
      expect(mockExecute).toHaveBeenCalledWith(
        'UPDATE orden_servicio SET estado = ? WHERE id = ?',
        ['completada', 5]
      );
    });

    test('rechaza cambiar fecha de servicio a hoy o a una fecha pasada', async () => {
      mockExecute.mockResolvedValueOnce([[{ fecha_servicio: dateInFuture() }]]);

      await expect(ordenModel.update(5, { fecha_servicio: '2025-11-25' }))
        .rejects.toMatchObject({ statusCode: 400 });
      expect(mockExecute).toHaveBeenCalledTimes(1);
    });

    test('permite conservar una fecha histórica sin cambios', async () => {
      mockExecute
        .mockResolvedValueOnce([[{ fecha_servicio: '2025-11-25' }]])
        .mockResolvedValueOnce([{ affectedRows: 1 }]);

      await expect(ordenModel.update(5, { fecha_servicio: '2025-11-25' }))
        .resolves.toMatchObject({ affectedRows: 1 });
      expect(mockExecute).toHaveBeenLastCalledWith(
        'UPDATE orden_servicio SET fecha_servicio = ? WHERE id = ?',
        ['2025-11-25', 5]
      );
    });

    test('no permite mover el servicio a una fecha que alcance una visita existente', async () => {
      const currentServiceDate = dateInFuture(2);
      const visitDate = dateInFuture(3);
      const requestedDate = dateInFuture(4);
      mockExecute
        .mockResolvedValueOnce([[{ fecha_servicio: currentServiceDate }]])
        .mockResolvedValueOnce([[{ id: 12, fecha_visita: visitDate }]]);

      await expect(ordenModel.update(5, { fecha_servicio: requestedDate }))
        .rejects.toMatchObject({
          statusCode: 400,
          message: 'La fecha de servicio debe ser anterior a las visitas técnicas existentes'
        });
      expect(mockExecute).toHaveBeenCalledTimes(2);
    });

    test('retorna 0 affectedRows si no se proporcionan campos', async () => {
      const res = await ordenModel.update(1, {});
      
      expect(res.affectedRows).toBe(0);
      expect(mockExecute).not.toHaveBeenCalled();
    });

    test('retorna affectedRows cuando actualiza', async () => {
      mockExecute.mockResolvedValueOnce([{ affectedRows: 2 }]);
      
      const res =       await ordenModel.update(2, { estado: 'completada' });
      
      expect(res.affectedRows).toBe(2);
    });

    test('puede actualizar con undefined en campos opcionales', async () => {
      mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
      
      await ordenModel.update(1, {
        observacion: undefined,
        estado: 'pendiente'
      });
      
      // Solo debe actualizar estado, no observacion
      expect(mockExecute).toHaveBeenCalledWith(
        'UPDATE orden_servicio SET estado = ? WHERE id = ?',
        ['pendiente', 1]
      );
    });
  });

  describe('remove', () => {
    test('elimina orden correctamente', async () => {
      mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
      
      const res = await ordenModel.remove(3);
      
      expect(res.affectedRows).toBe(1);
      expect(mockExecute).toHaveBeenCalledWith(
        'DELETE FROM orden_servicio WHERE id = ?',
        [3]
      );
    });

    test('retorna 0 affectedRows si orden no existe', async () => {
      mockExecute.mockResolvedValueOnce([{ affectedRows: 0 }]);
      
      const res = await ordenModel.remove(999);
      
      expect(res.affectedRows).toBe(0);
    });
  });
});
