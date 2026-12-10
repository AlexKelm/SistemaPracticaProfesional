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
      .set('Authorization', `Bearer ${tokenFor('tecnico')}`);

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
});
