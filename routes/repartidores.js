// CRUD de la colección "repartidores"
const express = require("express");
const { toId, wrap } = require("./helpers");
const router = express.Router();

const col = (req) => req.app.locals.db.collection("repartidores");

// zonas: [{ departamento: "San Salvador", municipios: ["San Salvador","Soyapango"] }]
function armarRepartidor(b) {
  return {
    nombre: b.nombre,
    licencia: b.licencia,
    telefono: b.telefono,
    activo: b.activo === true || b.activo === "true",
    zonas: Array.isArray(b.zonas) ? b.zonas : [],
  };
}

// CREATE
router.post("/", wrap(async (req, res) => {
  const doc = armarRepartidor(req.body);
  if (!doc.nombre || !doc.licencia) {
    return res.status(400).json({ error: "nombre y licencia son obligatorios" });
  }
  const r = await col(req).insertOne(doc);
  res.status(201).json({ _id: r.insertedId, ...doc });
}));

// READ (todos)
router.get("/", wrap(async (req, res) => {
  res.json(await col(req).find().toArray());
}));

// READ (uno)
router.get("/:id", wrap(async (req, res) => {
  const d = await col(req).findOne({ _id: toId(req.params.id) });
  if (!d) return res.status(404).json({ error: "Repartidor no encontrado" });
  res.json(d);
}));

// UPDATE
router.put("/:id", wrap(async (req, res) => {
  const r = await col(req).updateOne(
    { _id: toId(req.params.id) },
    { $set: armarRepartidor(req.body) }
  );
  if (!r.matchedCount) return res.status(404).json({ error: "Repartidor no encontrado" });
  res.json({ mensaje: "Repartidor actualizado" });
}));

// DELETE
router.delete("/:id", wrap(async (req, res) => {
  const r = await col(req).deleteOne({ _id: toId(req.params.id) });
  if (!r.deletedCount) return res.status(404).json({ error: "Repartidor no encontrado" });
  res.json({ mensaje: "Repartidor eliminado" });
}));

module.exports = router;