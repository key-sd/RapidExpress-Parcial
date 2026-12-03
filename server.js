require("dotenv").config();
const express = require("express");
const { MongoClient } = require("mongodb");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static("public"));

const client = new MongoClient(process.env.MONGODB_URI);

async function iniciar() {
  try {
    await client.connect();
    app.locals.db = client.db(process.env.DB_NAME);
    console.log("Conectado a MongoDB Atlas");

    app.use("/api/clientes", require("./routes/clientes"));
    app.use("/api/repartidores", require("./routes/repartidores"));
    app.use("/api/envios", require("./routes/envios"));
    app.use("/api/busquedas", require("./routes/busquedas"));

    app.use((err, req, res, next) => {
      console.error(err);
      res.status(err.status || 500).json({ error: err.message || "Error interno" });
    });

    app.listen(PORT, () => console.log(`Servidor en http://localhost:${PORT}`));
  } catch (error) {
    console.error("No se pudo conectar:", error.message);
    process.exit(1);
  }
}

iniciar();