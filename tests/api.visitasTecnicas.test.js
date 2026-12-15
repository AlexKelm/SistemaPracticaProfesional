const request = require("supertest");
const app = require("../src/app");

describe("API de catálogo de visitas técnicas", () => {
  test("requiere autenticación para listar visitas", async () => {
    const response = await request(app).get("/api/visitas-tecnicas");

    expect(response.status).toBe(401);
  });
});
