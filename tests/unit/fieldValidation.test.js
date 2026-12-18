const {
  requiredText,
  requiredEmail,
  requiredCuit,
  requiredPhone
} = require("../../src/utils/fieldValidation");

describe("fieldValidation", () => {
  test("requires trimmed text and enforces its maximum length", () => {
    expect(requiredText("  Empresa  ", "Razón social", 20)).toBe("Empresa");
    expect(() => requiredText("   ", "Razón social", 20))
      .toThrow("Razón social es obligatorio");
    expect(() => requiredText("Empresa demasiado larga", "Razón social", 10))
      .toThrow("Razón social no puede superar 10 caracteres");
  });

  test.each(["20-12345678-9", "20123456789"])("accepts an 11-digit CUIT: %s", (cuit) => {
    expect(requiredCuit(cuit)).toBe(cuit);
  });

  test.each(["1", "201234567890", "20-123-45678-9", "abc"])("rejects an invalid CUIT: %s", (cuit) => {
    expect(() => requiredCuit(cuit)).toThrow("CUIT debe tener 11 dígitos");
  });

  test.each(["1234567890", "11-2345-6789", "+54 11 2345-6789", "+54 9 11 2345 6789", "+54 (0) 11 2345-6789"])(
    "accepts a phone with 10 local digits: %s",
    (phone) => expect(requiredPhone(phone)).toBe(phone)
  );

  test.each(["123", "+54 11 2345-678", "12345678901", "123456789"])(
    "rejects a phone without exactly 10 local digits: %s",
    (phone) => expect(() => requiredPhone(phone)).toThrow("debe tener 10 dígitos")
  );

  test("requires a non-empty email with a domain", () => {
    expect(requiredEmail(" persona@example.com ")).toBe("persona@example.com");
    expect(() => requiredEmail("")).toThrow("Email es obligatorio");
    expect(() => requiredEmail("sin-arroba.example.com"))
      .toThrow("dirección de correo válida");
    expect(() => requiredEmail("persona@dominio"))
      .toThrow("dirección de correo válida");
  });
});
