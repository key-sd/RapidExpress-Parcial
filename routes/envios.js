// CRUD de la colección "envios"
const express = require("express");
const { toId, wrap } = require("./helpers");
const router = express.Router();

const col = (req) => req.app.locals.db.collection("envios");

const ESTADOS = ["pendiente", "en ruta", "entregado", "devuelto"];

function armarEnvio(b) {
  const peso = Number(b.peso);
  const costo = Number(b.costo);
  if (!b.id_cliente || !b.id_repartidor) {
    const e = new Error("id_cliente e id_repartidor son obligatorios");
    e.status = 400;
    throw e;
  }
  if (Number.isNaN(peso) || Number.isNaN(costo)) {
    const e = new Error("peso y costo deben ser números");
    e.status = 400;
    throw e;
  }
  if (b.estado && !ESTADOS.includes(b.estado)) {
    const e = new Error("Estado inválido. Use: " + ESTADOS.join(", "));
    e.status = 400;
    throw e;
  }
  return {
    id_cliente: toId(b.id_cliente),
    id_repartidor: toId(b.id_repartidor),
    destino: {
      departamento: b.destino?.departamento,
      municipio: b.destino?.municipio,
      colonia: b.destino?.colonia,
      detalle: b.destino?.detalle,
    },
    peso,
    costo,
    estado: b.estado || "pendiente",
  };
}

// Genera un código tipo RE-20261201-12345
function generarCodigo() {
  const f = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const n = String(Math.floor(Math.random() * 100000)).padStart(5, "0");
  return `RE-${f}-${n}`;
}

// CREATE
router.post("/", wrap(async (req, res) => {
  const doc = armarEnvio(req.body);
  doc.codigo_rastreo = req.body.codigo_rastreo || generarCodigo();
  doc.fecha_envio = new Date();
  doc.historial = [];
  const r = await col(req).insertOne(doc);
  res.status(201).json({ _id: r.insertedId, ...doc });
}));

// READ (todos): trae también el nombre del cliente y del repartidor
router.get("/", wrap(async (req, res) => {
  const lista = await col(req).aggregate([
    { $lookup: { from: "clientes", localField: "id_cliente", foreignField: "_id", as: "cliente" } },
    { $lookup: { from: "repartidores", localField: "id_repartidor", foreignField: "_id", as: "repartidor" } },
    {
      $addFields: {
        cliente_nombre: { $first: "$cliente.nombre_completo" },
        repartidor_nombre: { $first: "$repartidor.nombre" },
      },
    },
    { $project: { cliente: 0, repartidor: 0 } },
    { $sort: { fecha_envio: -1 } },
  ]).toArray();
  res.json(lista);
}));

// READ (uno)
router.get("/:id", wrap(async (req, res) => {
  const e = await col(req).findOne({ _id: toId(req.params.id) });
  if (!e) return res.status(404).json({ error: "Envío no encontrado" });
  res.json(e);
}));

// UPDATE: si cambia el estado, se agrega una entrada al historial
router.put("/:id", wrap(async (req, res) => {
  const _id = toId(req.params.id);
  const actual = await col(req).findOne({ _id });
  if (!actual) return res.status(404).json({ error: "Envío no encontrado" });

  const cambios = armarEnvio(req.body);
  const update = { $set: cambios };
  if (cambios.estado !== actual.estado) {
    update.$push = {
      historial: {
        estado: cambios.estado,
        fecha: new Date(),
        ubicacion: cambios.destino.municipio || "",
        comentario: "Cambio de estado desde la API",
      },
    };
  }
  await col(req).updateOne({ _id }, update);
  res.json({ mensaje: "Envío actualizado" });
}));

// DELETE
router.delete("/:id", wrap(async (req, res) => {
  const r = await col(req).deleteOne({ _id: toId(req.params.id) });
  if (!r.deletedCount) return res.status(404).json({ error: "Envío no encontrado" });
  res.json({ mensaje: "Envío eliminado" });
}));

module.exports = router;