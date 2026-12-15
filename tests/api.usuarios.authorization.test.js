const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const request = require('supertest');
const app = require('../src/app');
const usuarioModel = require('../src/models/usuarioModel');

function tokenFor(rol) {
  return jwt.sign({ id: 1, username: 'test-user', rol }, process.env.JWT_SECRET);
}

describe('Autorización de usuarios', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('rechaza solicitudes sin token', async () => {
    const response = await request(app).get('/api/usuarios');

    expect(response.status).toBe(401);
  });

  test('rechaza el acceso de roles distintos de admin', async () => {
    const response = await request(app)
      .get('/api/usuarios')
      .set('Authorization', `Bearer ${tokenFor('empleado')}`);

    expect(response.status).toBe(403);
  });

  test('permite a admin acceder al módulo de usuarios', async () => {
    jest.spyOn(usuarioModel, 'getAll').mockResolvedValue([]);

    const response = await request(app)
      .get('/api/usuarios')
      .set('Authorization', `Bearer ${tokenFor('admin')}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  test.each(['tecnico', 'usuario', 'supervisor'])(
    'rechaza el rol no permitido %s al crear usuarios',
    async (rol) => {
      const createSpy = jest.spyOn(usuarioModel, 'create');

      const response = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${tokenFor('admin')}`)
        .send({ usuario: 'nuevo', password: 'pass', rol });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Rol inválido');
      expect(createSpy).not.toHaveBeenCalled();
    }
  );

  test.each(['tecnico', 'usuario', 'supervisor'])(
    'rechaza el rol no permitido %s al actualizar usuarios',
    async (rol) => {
      const updateSpy = jest.spyOn(usuarioModel, 'update');

      const response = await request(app)
        .put('/api/usuarios/1')
        .set('Authorization', `Bearer ${tokenFor('admin')}`)
        .send({ usuario: 'existente', rol, activo: 1 });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Rol inválido');
      expect(updateSpy).not.toHaveBeenCalled();
    }
  );
});
