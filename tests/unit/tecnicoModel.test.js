let mockExecute, mockRelease, mockTransactionConnection;

jest.mock('../../src/config/db', () => ({
  getConnection: jest.fn(() => Promise.resolve({ execute: mockExecute })),
  pool: {
    getConnection: jest.fn(() => Promise.resolve(mockTransactionConnection))
  }
}));

const tecnicoModel = require('../../src/models/tecnicoModel');

describe('tecnicoModel', () => {
  beforeEach(() => {
    mockExecute = jest.fn();
    mockRelease = jest.fn();
    mockTransactionConnection = {
      execute: mockExecute,
      beginTransaction: jest.fn().mockResolvedValue(),
      commit: jest.fn().mockResolvedValue(),
      rollback: jest.fn().mockResolvedValue(),
      release: mockRelease
    };
    // Silenciar console logs
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('getAll devuelve lista con datos de persona', async () => {
    const mockData = [{ 
      id_tecnico: 1, 
      fecha_creacion: '2026-12-13T03:00:00.000Z',
      nombre: 'Juan', 
      apellido: 'Pérez',
      email: 'juan@test.com',
      telefono: '123456',
      persona_id: 5
    }];
    mockExecute.mockResolvedValueOnce([mockData]);
    const rows = await tecnicoModel.getAll();
    expect(rows.length).toBe(1);
    expect(rows[0]).toHaveProperty('nombre');
    expect(rows[0]).toHaveProperty('persona_id');
    expect(rows[0].fecha_creacion).toBe('2026-12-13T03:00:00.000Z');
    expect(mockExecute.mock.calls[0][0]).toContain('t.fecha_creacion');
  });

  test('getById devuelve objeto con datos completos', async () => {
    const mockData = [{ 
      id_tecnico: 10, 
      fecha_creacion: '2026-12-13T03:00:00.000Z',
      nombre: 'María',
      apellido: 'González',
      usuario: 'mgonzalez'
    }];
    mockExecute.mockResolvedValueOnce([mockData]);
    const row = await tecnicoModel.getById(10);
    expect(row.id_tecnico).toBe(10);
    expect(row).toHaveProperty('usuario');
    expect(row.fecha_creacion).toBe('2026-12-13T03:00:00.000Z');
    expect(mockExecute.mock.calls[0][0]).toContain('t.fecha_creacion');
  });

  test('create valida campos obligatorios', async () => {
    await expect(tecnicoModel.create({ nombre: 'x' }))
      .rejects.toThrow('Apellido es obligatorio');
  });

  test.each([
    [{ email: "" }, "Email es obligatorio"],
    [{ email: "sin-arroba" }, "dirección de correo válida"],
    [{ telefono: "123" }, "Teléfono debe tener 10 dígitos"]
  ])('create rechaza datos de contacto inválidos', async (changes, message) => {
    await expect(tecnicoModel.create({
      nombre: "Pedro",
      apellido: "López",
      email: "pedro@example.com",
      telefono: "1123456789",
      ...changes
    })).rejects.toThrow(message);
    expect(mockTransactionConnection.beginTransaction).not.toHaveBeenCalled();
  });

  test('create inserta persona y tecnico correctamente', async () => {
    // INSERT persona
    mockExecute.mockResolvedValueOnce([{ insertId: 15 }]);
    // INSERT tecnico
    mockExecute.mockResolvedValueOnce([{ insertId: 10, affectedRows: 1 }]);
    
    await tecnicoModel.create({ 
      nombre: 'Pedro', 
      apellido: 'López',
      email: 'pedro@test.com',
      telefono: '1123456789'
    });
    
    expect(mockExecute).toHaveBeenCalledTimes(2); // INSERT persona + INSERT tecnico
    expect(mockTransactionConnection.beginTransaction).toHaveBeenCalledTimes(1);
    expect(mockTransactionConnection.commit).toHaveBeenCalledTimes(1);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test('create revierte y libera la conexión si falla la inserción', async () => {
    mockExecute.mockRejectedValueOnce(new Error('Error de base de datos'));

    await expect(tecnicoModel.create({
      nombre: 'Pedro',
      apellido: 'López',
      email: 'pedro@example.com',
      telefono: '1123456789'
    }))
      .rejects.toThrow('Error de base de datos');

    expect(mockTransactionConnection.rollback).toHaveBeenCalledTimes(1);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test('update falla si técnico no existe', async () => {
    mockExecute.mockResolvedValueOnce([[]]); // Técnico no encontrado
    await expect(tecnicoModel.update(999, { nombre: 'Test' }))
      .rejects.toThrow('Técnico no encontrado');
  });

  test('update actualiza persona correctamente', async () => {
    // SELECT tecnico by id -> existe
    mockExecute.mockResolvedValueOnce([[{ id_tecnico: 1, persona_id: 5 }]]);
    // UPDATE persona
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    
    const res = await tecnicoModel.update(1, { 
      nombre: 'Carlos',
      email: 'carlos@test.com',
      telefono: '9876543210'
    });
    
    expect(res.affectedRows).toBe(1);
  });

  test('remove elimina tecnico y persona correctamente', async () => {
    // SELECT persona_id
    mockExecute.mockResolvedValueOnce([[{ persona_id: 10 }]]);
    // DELETE tecnico
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    // DELETE persona
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    
    const res = await tecnicoModel.remove(1);
    
    expect(mockExecute).toHaveBeenCalledTimes(3);
    expect(res.affectedRows).toBe(1);
    expect(mockTransactionConnection.commit).toHaveBeenCalledTimes(1);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test('remove lanza error si tecnico no existe', async () => {
    mockExecute.mockResolvedValueOnce([[]]); // Técnico no encontrado
    
    await expect(tecnicoModel.remove(999))
      .rejects.toThrow('Técnico no encontrado');
    expect(mockTransactionConnection.rollback).toHaveBeenCalledTimes(1);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test('getOrdenesAsignadas retorna lista de ordenes', async () => {
    const mockOrdenes = [
      { id: 1, observacion: 'Orden 1', razon_social: 'Cliente A' },
      { id: 2, observacion: 'Orden 2', razon_social: 'Cliente B' }
    ];
    mockExecute.mockResolvedValueOnce([mockOrdenes]);
    const rows = await tecnicoModel.getOrdenesAsignadas(1);
    expect(rows.length).toBe(2);
    expect(rows[0]).toHaveProperty('razon_social');
  });

  test('asignarOrden falla si técnico no encontrado', async () => {
    mockExecute.mockResolvedValueOnce([[]]); // Técnico no encontrado
    await expect(tecnicoModel.asignarOrden(999, 2))
      .rejects.toThrow('Técnico no encontrado');
  });

  test('asignarOrden actualiza orden correctamente', async () => {
    // SELECT tecnico -> existe
    mockExecute.mockResolvedValueOnce([[{ nombre_completo: 'Juan Pérez' }]]);
    // UPDATE orden
    mockExecute.mockResolvedValueOnce([{ affectedRows: 1 }]);
    
    const res = await tecnicoModel.asignarOrden(1, 5);
    expect(res.affectedRows).toBe(1);
  });
});
