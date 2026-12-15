const request = require("supertest");
const app = require("../src/app");

describe("API de reportes", () => {
  test("requiere autenticación para consultar reportes", async () => {
    const response = await request(app).get("/api/reportes?tipo=ordenes");

    expect(response.status).toBe(401);
  });
});
