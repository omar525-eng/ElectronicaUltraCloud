import "dotenv/config";
import express from "express";
import cors from "cors";
import { MongoClient, ObjectId } from "mongodb";

const ESTADOS = ["Pendiente", "Enviado", "Entregado", "Cancelado"];

// Escapes special characters so what the user types can't break the search
function escaparRegex(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Checks that a text looks like a MongoDB id (24 hexadecimal characters)
function esIdValido(id) {
  return typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);
}

// Checks the data of a product and returns the list of errors
function validarProducto(datos) {
  const errores = [];
  const nombre = typeof datos.nombre === "string" ? datos.nombre.trim() : "";
  const marca = typeof datos.marca === "string" ? datos.marca.trim() : "";
  const descripcion =
    typeof datos.descripcion === "string" ? datos.descripcion.trim() : "";
  const precio = Number(datos.precio);
  const stock = Number(datos.stock);

  if (!nombre) errores.push("El nombre es obligatorio");
  if (!marca) errores.push("La marca es obligatoria");
  if (!esIdValido(datos.idCategoria)) errores.push("Selecciona una categoría");
  if (!Number.isFinite(precio) || precio <= 0) {
    errores.push("El precio debe ser mayor a 0");
  }
  if (!Number.isInteger(stock) || stock < 0) {
    errores.push("El stock debe ser un número entero de 0 o más");
  }

  const producto = {
    nombre,
    marca,
    descripcion,
    precio,
    stock,
    idCategoria: esIdValido(datos.idCategoria)
      ? new ObjectId(datos.idCategoria)
      : null,
  };
  return { errores, producto };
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

  // Categories list (for the dropdown in the product form)
  app.get("/api/categorias", async (req, res) => {
    try {
      const categorias = await db
        .collection("categorias")
        .find({ activa: true })
        .sort({ nombre: 1 })
        .toArray();
      res.json(categorias);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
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
              idCategoria: 1,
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

  // CREATE a product
  app.post("/api/productos", async (req, res) => {
    try {
      const { errores, producto } = validarProducto(req.body);
      if (errores.length > 0) return res.status(400).json({ errores });

      const categoria = await db
        .collection("categorias")
        .findOne({ _id: producto.idCategoria });
      if (!categoria) {
        return res.status(400).json({ errores: ["La categoría no existe"] });
      }

      const resultado = await db.collection("productos").insertOne(producto);
      res.status(201).json({ _id: resultado.insertedId, ...producto });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // UPDATE a product
  app.put("/api/productos/:id", async (req, res) => {
    try {
      if (!esIdValido(req.params.id)) {
        return res.status(400).json({ errores: ["ID inválido"] });
      }
      const { errores, producto } = validarProducto(req.body);
      if (errores.length > 0) return res.status(400).json({ errores });

      const categoria = await db
        .collection("categorias")
        .findOne({ _id: producto.idCategoria });
      if (!categoria) {
        return res.status(400).json({ errores: ["La categoría no existe"] });
      }

      const resultado = await db
        .collection("productos")
        .updateOne({ _id: new ObjectId(req.params.id) }, { $set: producto });
      if (resultado.matchedCount === 0) {
        return res.status(404).json({ errores: ["Producto no encontrado"] });
      }
      res.json({ mensaje: "Producto actualizado" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // DELETE a product
  app.delete("/api/productos/:id", async (req, res) => {
    try {
      if (!esIdValido(req.params.id)) {
        return res.status(400).json({ errores: ["ID inválido"] });
      }
      const resultado = await db
        .collection("productos")
        .deleteOne({ _id: new ObjectId(req.params.id) });
      if (resultado.deletedCount === 0) {
        return res.status(404).json({ errores: ["Producto no encontrado"] });
      }
      res.json({ mensaje: "Producto eliminado" });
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

  // UPDATE the status of an order
  app.patch("/api/pedidos/:id/estado", async (req, res) => {
    try {
      if (!esIdValido(req.params.id)) {
        return res.status(400).json({ errores: ["ID inválido"] });
      }
      const { estado } = req.body;
      if (!ESTADOS.includes(estado)) {
        return res.status(400).json({ errores: ["Estado inválido"] });
      }

      const resultado = await db
        .collection("pedidos")
        .updateOne({ _id: new ObjectId(req.params.id) }, { $set: { estado } });
      if (resultado.matchedCount === 0) {
        return res.status(404).json({ errores: ["Pedido no encontrado"] });
      }
      res.json({ mensaje: "Estado actualizado" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // DELETE an order (only if it is cancelled)
  app.delete("/api/pedidos/:id", async (req, res) => {
    try {
      if (!esIdValido(req.params.id)) {
        return res.status(400).json({ errores: ["ID inválido"] });
      }
      const resultado = await db
        .collection("pedidos")
        .deleteOne({ _id: new ObjectId(req.params.id), estado: "Cancelado" });
      if (resultado.deletedCount === 0) {
        return res.status(400).json({
          errores: ["Solo se pueden eliminar pedidos cancelados"],
        });
      }
      res.json({ mensaje: "Pedido eliminado" });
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