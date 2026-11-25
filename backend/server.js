import "dotenv/config";
import express from "express";
import cors from "cors";
import { MongoClient } from "mongodb";

function escaparRegex(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const app = express();
app.use(cors());
app.use(express.json());

const client = new MongoClient(process.env.MONGODB_URI);
let db;

async function iniciar() {
  await client.connect();
  db = client.db(process.env.DB_NAME);
  console.log("Connected to MongoDB Atlas:", db.databaseName);

  app.get("/api/salud", (req, res) => {
    res.json({ ok: true, baseDeDatos: db.databaseName });
  });

    // Query 1: products, with an optional search (?buscar=...)
  app.get("/api/productos", async (req, res) => {
    try {
      const { buscar } = req.query;
      const filtro = {};
      if (typeof buscar === "string" && buscar.trim() !== "") {
        const texto = escaparRegex(buscar.trim());
        filtro.$or = [
          { nombre: { $regex: texto, $options: "i" } },
          { marca: { $regex: texto, $options: "i" } },
        ];
      }

      const productos = await db
        .collection("productos")
        .aggregate([
          { $match: filtro },
          {
            $lookup: {
              from: "categorias",
              localField: "idCategoria",
              foreignField: "_id",
              as: "categoria",
            },
          },
          { $unwind: "$categoria" },
          { $sort: { nombre: 1 } },
          {
            $project: {
              nombre: 1,
              marca: 1,
              precio: 1,
              stock: 1,
              descripcion: 1,
              "categoria.nombre": 1,
            },
          },
        ])
        .toArray();
      res.json(productos);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Query 2: orders, with an optional status filter (?estado=...)
  app.get("/api/pedidos", async (req, res) => {
    try {
      const { estado } = req.query;
      const filtro = {};
      if (typeof estado === "string" && estado !== "") {
        filtro.estado = estado;
      }

      const pedidos = await db
        .collection("pedidos")
        .aggregate([
          { $match: filtro },
          {
            $lookup: {
              from: "clientes",
              localField: "idCliente",
              foreignField: "_id",
              as: "cliente",
            },
          },
          { $unwind: "$cliente" },
          { $sort: { fechaPedido: -1 } },
          {
            $project: {
              fechaPedido: 1,
              total: 1,
              estado: 1,
              metodoPago: 1,
              productos: 1,
              "cliente.nombre": 1,
              "cliente.telefono": 1,
            },
          },
        ])
        .toArray();
      res.json(pedidos);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.listen(process.env.PORT, () => {
    console.log(`API running on http://localhost:${process.env.PORT}`);
  });
}

iniciar().catch((err) => {
  console.error("Connection error:", err.message);
  process.exit(1);
});