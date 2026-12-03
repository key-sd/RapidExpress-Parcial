// Las 5 búsquedas con filtros. Todos los filtros son opcionales y van por query string.
const express = require("express");
const { wrap } = require("./helpers");
const router = express.Router();

const db = (req) => req.app.locals.db;

// Arma { $gte, $lte } solo con los valores que vengan
function rango(min, max) {
  const r = {};
  if (min !== undefined && min !== "") r.$gte = Number(min);
  if (max !== undefined && max !== "") r.$lte = Number(max);
  return Object.keys(r).length ? r : null;
}

/* 1) Envíos pendientes o en ruta, por departamento y costo
   GET /api/busquedas/envios?estado=pendiente&departamento=San Salvador&costoMin=3&costoMax=10
   Sin "estado" trae pendientes y en ruta. */
router.get("/envios", wrap(async (req, res) => {
  const { estado, departamento, costoMin, costoMax } = req.query;
  const filtro = { estado: estado ? estado : { $in: ["pendiente", "en ruta"] } };
  if (departamento) filtro["destino.departamento"] = departamento;
  const r = rango(costoMin, costoMax);
  if (r) filtro.costo = r;
  res.json(await db(req).collection("envios").find(filtro).sort({ fecha_envio: -1 }).toArray());
}));

/* 2) Repartidores disponibles por zona
   GET /api/busquedas/repartidores-disponibles?disponible=true&departamento=Santa Ana&municipio=Chalchuapa */
router.get("/repartidores-disponibles", wrap(async (req, res) => {
  const { disponible = "true", departamento, municipio } = req.query;
  const filtro = { activo: disponible === "true" };
  if (departamento) filtro["zonas.departamento"] = departamento;
  if (municipio) filtro["zonas.municipios"] = municipio;
  res.json(await db(req).collection("repartidores").find(filtro).toArray());
}));

/* 3) Pagos que requieren revisión (por defecto pendientes y fallidos), por estado, monto y método
   GET /api/busquedas/pagos-revision?estado=fallido&montoMin=5&montoMax=50&metodo_pago=tarjeta */
router.get("/pagos-revision", wrap(async (req, res) => {
  const { estado, montoMin, montoMax, metodo_pago } = req.query;
  const filtro = { estado: estado ? estado : { $in: ["pendiente", "fallido"] } };
  if (metodo_pago) filtro.metodo_pago = metodo_pago;
  const r = rango(montoMin, montoMax);
  if (r) filtro.monto = r;

  res.json(await db(req).collection("pagos").aggregate([
    { $match: filtro },
    { $lookup: { from: "envios", localField: "id_envio", foreignField: "_id", as: "envio" } },
    { $addFields: { codigo_rastreo: { $first: "$envio.codigo_rastreo" } } },
    { $project: { envio: 0 } },
    { $sort: { fecha: -1 } },
  ]).toArray());
}));

/* 4) Clientes con más envíos y costos acumulados
   GET /api/busquedas/clientes-top?minEnvios=2&limite=10 */
router.get("/clientes-top", wrap(async (req, res) => {
  const minEnvios = Number(req.query.minEnvios) || 1;
  const limite = Number(req.query.limite) || 10;
  res.json(await db(req).collection("envios").aggregate([
    { $group: { _id: "$id_cliente", total_envios: { $sum: 1 }, costo_acumulado: { $sum: "$costo" } } },
    { $match: { total_envios: { $gte: minEnvios } } },
    { $sort: { total_envios: -1, costo_acumulado: -1 } },
    { $limit: limite },
    { $lookup: { from: "clientes", localField: "_id", foreignField: "_id", as: "cliente" } },
    {
      $project: {
        nombre_completo: { $first: "$cliente.nombre_completo" },
        total_envios: 1,
        costo_acumulado: { $round: ["$costo_acumulado", 2] },
      },
    },
  ]).toArray());
}));

/* 5) Repartidores con alto volumen de entregas
   GET /api/busquedas/repartidores-top?minEntregados=2 */
router.get("/repartidores-top", wrap(async (req, res) => {
  const minEntregados = Number(req.query.minEntregados) || 1;
  res.json(await db(req).collection("envios").aggregate([
    { $match: { estado: "entregado" } },
    { $group: { _id: "$id_repartidor", envios_entregados: { $sum: 1 } } },
    { $match: { envios_entregados: { $gte: minEntregados } } },
    { $sort: { envios_entregados: -1 } },
    { $lookup: { from: "repartidores", localField: "_id", foreignField: "_id", as: "repartidor" } },
    {
      $project: {
        nombre: { $first: "$repartidor.nombre" },
        licencia: { $first: "$repartidor.licencia" },
        envios_entregados: 1,
      },
    },
  ]).toArray());
}));

module.exports = router;