function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function requiredText(value, field, maxLength) {
  if (typeof value !== "string" || !value.trim()) {
    throw validationError(`${field} es obligatorio`);
  }
  const normalized = value.trim();
  if (normalized.length > maxLength) {
    throw validationError(`${field} no puede superar ${maxLength} caracteres`);
  }
  return normalized;
}

function optionalText(value, field, maxLength) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw validationError(`${field} debe ser texto`);
  }
  const normalized = value.trim();
  if (normalized.length > maxLength) {
    throw validationError(`${field} no puede superar ${maxLength} caracteres`);
  }
  return normalized || null;
}

function requiredEmail(value, field = "Email", maxLength = 100) {
  const email = requiredText(value, field, maxLength);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw validationError(`${field} debe ser una dirección de correo válida`);
  }
  return email;
}

function requiredCuit(value) {
  const cuit = requiredText(value, "CUIT", 20);
  if (!/^(?:\d{11}|\d{2}-\d{8}-\d)$/.test(cuit)) {
    throw validationError("CUIT debe tener 11 dígitos, con o sin guiones");
  }
  return cuit;
}

function requiredPhone(value, field = "Teléfono", maxLength = 20) {
  const phone = requiredText(value, field, maxLength);
  if (!/^\+?[\d\s().-]+$/.test(phone)) {
    throw validationError(`${field} solo puede contener números y separadores telefónicos`);
  }

  let digits = phone.replace(/\D/g, "");
  if ((digits.startsWith("549") || digits.startsWith("540")) && digits.length === 13) {
    digits = digits.slice(3);
  } else if (digits.startsWith("54") && digits.length === 12) {
    digits = digits.slice(2);
  }

  if (!/^\d{10}$/.test(digits)) {
    throw validationError(`${field} debe tener 10 dígitos, sin contar el código de país`);
  }
  return phone;
}

module.exports = {
  validationError,
  requiredText,
  optionalText,
  requiredEmail,
  requiredCuit,
  requiredPhone
};
