const { ObjectId } = require("mongodb");

// Convierte un texto en ObjectId; si no es válido lanza error 400
function toId(valor) {
  if (!ObjectId.isValid(valor)) {
    const e = new Error("ID inválido");
    e.status = 400;
    throw e;
  }
  return new ObjectId(valor);
}

// Permite escribir rutas async sin try/catch en cada una
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { toId, wrap };