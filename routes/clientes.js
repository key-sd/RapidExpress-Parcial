// CRUD de la colección "clientes"
const express = require("express");
const { toId, wrap } = require("./helpers");
const router = express.Router();

const col = (req) => req.app.locals.db.collection("clientes");

// Arma el documento a partir del body (solo los campos del esquema)
function armarCliente(b) {
  return {
    nombre_completo: b.nombre_completo,
    dui: b.dui,
    telefono: b.telefono,
    correo: b.correo,
    direccion: {
      departamento: b.direccion?.departamento,
      municipio: b.direccion?.municipio,
      colonia: b.direccion?.colonia,
      detalle: b.direccion?.detalle,
    },
  };
}

// CREATE
router.post("/", wrap(async (req, res) => {
  const doc = armarCliente(req.body);
  if (!doc.nombre_completo || !doc.dui) {
    return res.status(400).json({ error: "nombre_completo y dui son obligatorios" });
  }
  doc.auditoria = [{ fecha: new Date(), usuario: "admin", accion: "creación" }];
  const r = await col(req).insertOne(doc);
  res.status(201).json({ _id: r.insertedId, ...doc });
}));

// READ (todos)
router.get("/", wrap(async (req, res) => {
  res.json(await col(req).find().toArray());
}));

// READ (uno)
router.get("/:id", wrap(async (req, res) => {
  const c = await col(req).findOne({ _id: toId(req.params.id) });
  if (!c) return res.status(404).json({ error: "Cliente no encontrado" });
  res.json(c);
}));

// UPDATE
router.put("/:id", wrap(async (req, res) => {
  const cambios = armarCliente(req.body);
  const r = await col(req).updateOne(
    { _id: toId(req.params.id) },
    {
      $set: cambios,
      $push: { auditoria: { fecha: new Date(), usuario: "admin", accion: "modificación" } },
    }
  );
  if (!r.matchedCount) return res.status(404).json({ error: "Cliente no encontrado" });
  res.json({ mensaje: "Cliente actualizado" });
}));

// DELETE
router.delete("/:id", wrap(async (req, res) => {
  const r = await col(req).deleteOne({ _id: toId(req.params.id) });
  if (!r.deletedCount) return res.status(404).json({ error: "Cliente no encontrado" });
  res.json({ mensaje: "Cliente eliminado" });
}));

module.exports = router;