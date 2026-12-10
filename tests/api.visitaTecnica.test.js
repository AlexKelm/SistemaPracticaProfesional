const request = require('supertest');
const app = require('../src/app');

describe('API de visitas técnicas', () => {
  test('requiere autenticación para consultar visitas de una orden', async () => {
    const response = await request(app).get('/api/ordenes/1/visitas');

    expect(response.status).toBe(401);
  });

  test('requiere autenticación para crear visitas en una orden', async () => {
    const response = await request(app)
      .post('/api/ordenes/1/visitas')
      .send({ fecha_visita: '2026-12-10' });

    expect(response.status).toBe(401);
  });
});
