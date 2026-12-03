import { useEffect, useState } from "react";
import {
  House,
  Package,
  Receipt,
  Cloud,
  Pencil,
  Trash2,
  Plus,
} from "lucide-react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL;

const ESTADOS = ["Pendiente", "Enviado", "Entregado", "Cancelado"];

const formVacio = {
  nombre: "",
  marca: "",
  idCategoria: "",
  precio: "",
  stock: "",
  descripcion: "",
};

function formatoMoneda(valor) {
  return Number(valor).toLocaleString("es-MX", {
    style: "currency",
    currency: "MXN",
  });
}

// Basic validation before sending the form
function validarFormulario(f) {
  const errores = [];
  if (!f.nombre.trim()) errores.push("El nombre es obligatorio");
  if (!f.marca.trim()) errores.push("La marca es obligatoria");
  if (!f.idCategoria) errores.push("Selecciona una categoría");
  if (f.precio === "" || Number(f.precio) <= 0) {
    errores.push("El precio debe ser mayor a 0");
  }
  if (
    f.stock === "" ||
    !Number.isInteger(Number(f.stock)) ||
    Number(f.stock) < 0
  ) {
    errores.push("El stock debe ser un número entero de 0 o más");
  }
  return errores;
}

function App() {
  const [vista, setVista] = useState("inicio");

  // Counter: when it changes, all the data is loaded again from the API
  const [recarga, setRecarga] = useState(0);

  // Full data (used for the summary cards)
  const [productos, setProductos] = useState([]);
  const [pedidos, setPedidos] = useState([]);

  // Filtered data (used for the tables)
  const [busqueda, setBusqueda] = useState("");
  const [productosFiltrados, setProductosFiltrados] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState("");
  const [pedidosFiltrados, setPedidosFiltrados] = useState([]);

  // Product form
  const [categorias, setCategorias] = useState([]);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [formProducto, setFormProducto] = useState(formVacio);
  const [erroresForm, setErroresForm] = useState([]);
  const [guardando, setGuardando] = useState(false);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  function mostrarAviso(texto) {
    setAviso(texto);
    setTimeout(() => setAviso(""), 3000);
  }

  // Load all the data (for Inicio)
  useEffect(() => {
    async function cargarDatos() {
      try {
        const [resProductos, resPedidos] = await Promise.all([
          fetch(`${API_URL}/api/productos`),
          fetch(`${API_URL}/api/pedidos`),
        ]);
        if (!resProductos.ok || !resPedidos.ok) {
          throw new Error("La API respondió con un error");
        }
        setProductos(await resProductos.json());
        setPedidos(await resPedidos.json());
      } catch (err) {
        setError("No se pudo cargar la información: " + err.message);
      } finally {
        setCargando(false);
      }
    }
    cargarDatos();
  }, [recarga]);

  // Load the categories (for the form dropdown)
  useEffect(() => {
    async function cargarCategorias() {
      try {
        const res = await fetch(`${API_URL}/api/categorias`);
        if (!res.ok) throw new Error("La API respondió con un error");
        setCategorias(await res.json());
      } catch (err) {
        setError("No se pudieron cargar las categorías: " + err.message);
      }
    }
    cargarCategorias();
  }, []);

  // Search products every time the search box changes
  useEffect(() => {
    async function buscarProductos() {
      try {
        const res = await fetch(
          `${API_URL}/api/productos?buscar=${encodeURIComponent(busqueda)}`
        );
        if (!res.ok) throw new Error("La API respondió con un error");
        setProductosFiltrados(await res.json());
      } catch (err) {
        setError("No se pudo buscar productos: " + err.message);
      }
    }
    buscarProductos();
  }, [busqueda, recarga]);

  // Filter orders every time the status dropdown changes
  useEffect(() => {
    async function filtrarPedidos() {
      try {
        const res = await fetch(
          `${API_URL}/api/pedidos?estado=${encodeURIComponent(filtroEstado)}`
        );
        if (!res.ok) throw new Error("La API respondió con un error");
        setPedidosFiltrados(await res.json());
      } catch (err) {
        setError("No se pudo filtrar pedidos: " + err.message);
      }
    }
    filtrarPedidos();
  }, [filtroEstado, recarga]);

  // ----- Product form actions -----
  function abrirFormNuevo() {
    setEditandoId(null);
    setFormProducto(formVacio);
    setErroresForm([]);
    setMostrarForm(true);
  }

  function abrirFormEditar(p) {
    setEditandoId(p._id);
    setFormProducto({
      nombre: p.nombre,
      marca: p.marca,
      idCategoria: p.idCategoria,
      precio: String(p.precio),
      stock: String(p.stock),
      descripcion: p.descripcion || "",
    });
    setErroresForm([]);
    setMostrarForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cambiarCampo(e) {
    setFormProducto({ ...formProducto, [e.target.name]: e.target.value });
    setErroresForm([]); // clear the errors as soon as the user edits a field
  }

  async function guardarProducto(e) {
    e.preventDefault();
    const errores = validarFormulario(formProducto);
    setErroresForm(errores);
    if (errores.length > 0) return;

    setGuardando(true);
    try {
      const url = editandoId
        ? `${API_URL}/api/productos/${editandoId}`
        : `${API_URL}/api/productos`;
      const res = await fetch(url, {
        method: editandoId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formProducto),
      });
      const datos = await res.json();
      if (!res.ok) {
        setErroresForm(datos.errores || [datos.error || "Error al guardar"]);
        return;
      }
      setMostrarForm(false);
      mostrarAviso(editandoId ? "Producto actualizado" : "Producto creado");
      setRecarga((r) => r + 1);
    } catch (err) {
      setErroresForm(["No se pudo conectar con la API"]);
    } finally {
      setGuardando(false);
    }
  }

  async function eliminarProducto(p) {
    if (!window.confirm(`¿Eliminar el producto "${p.nombre}"?`)) return;
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/productos/${p._id}`, {
        method: "DELETE",
      });
      const datos = await res.json();
      if (!res.ok) {
        throw new Error((datos.errores && datos.errores[0]) || "Error");
      }
      mostrarAviso("Producto eliminado");
      setRecarga((r) => r + 1);
    } catch (err) {
      setError("No se pudo eliminar: " + err.message);
    }
  }

  // ----- Order actions -----
  async function cambiarEstado(p, nuevoEstado) {
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/pedidos/${p._id}/estado`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      const datos = await res.json();
      if (!res.ok) {
        throw new Error((datos.errores && datos.errores[0]) || "Error");
      }
      mostrarAviso(`Pedido marcado como ${nuevoEstado}`);
      setRecarga((r) => r + 1);
    } catch (err) {
      setError("No se pudo actualizar el pedido: " + err.message);
    }
  }

  async function eliminarPedido(p) {
    if (!window.confirm(`¿Eliminar el pedido de ${p.cliente.nombre}?`)) return;
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/pedidos/${p._id}`, {
        method: "DELETE",
      });
      const datos = await res.json();
      if (!res.ok) {
        throw new Error((datos.errores && datos.errores[0]) || "Error");
      }
      mostrarAviso("Pedido eliminado");
      setRecarga((r) => r + 1);
    } catch (err) {
      setError("No se pudo eliminar el pedido: " + err.message);
    }
  }

  const pendientes = pedidos.filter((p) => p.estado === "Pendiente").length;
  const ventasTotales = pedidos
    .filter((p) => p.estado !== "Cancelado")
    .reduce((suma, p) => suma + p.total, 0);

  return (
    <div className="app">
      <header className="encabezado">
        <Cloud className="logo" size={34} strokeWidth={1.5} />
        <div>
          <h1>Electrónica Ultra Cloud</h1>
          <p>Sistema de pedidos y ventas</p>
        </div>
      </header>

      <main className="contenido">
        {cargando && <p>Cargando datos desde la nube...</p>}
        {error && <p className="error">{error}</p>}
        {aviso && <p className="aviso">{aviso}</p>}

        {vista === "inicio" && (
          <section>
            <h2>Resumen</h2>
            <div className="tarjetas">
              <div className="tarjeta">
                <div className="numero">{productos.length}</div>
                <div className="texto">Productos registrados</div>
              </div>
              <div className="tarjeta">
                <div className="numero">{pedidos.length}</div>
                <div className="texto">Pedidos totales</div>
              </div>
              <div className="tarjeta">
                <div className="numero">{pendientes}</div>
                <div className="texto">Pedidos pendientes</div>
              </div>
              <div className="tarjeta">
                <div className="numero">{formatoMoneda(ventasTotales)}</div>
                <div className="texto">Ventas (sin cancelados)</div>
              </div>
            </div>
          </section>
        )}

        {vista === "productos" && (
          <section>
            <div className="barra-titulo">
              <h2>Productos ({productosFiltrados.length})</h2>
              <button className="boton" onClick={abrirFormNuevo}>
                <Plus size={18} strokeWidth={2} />
                Nuevo producto
              </button>
            </div>

            {mostrarForm && (
              <form className="formulario" onSubmit={guardarProducto}>
                <h3>{editandoId ? "Editar producto" : "Nuevo producto"}</h3>

                <div className="campos">
                  <label>
                    Nombre
                    <input
                      name="nombre"
                      value={formProducto.nombre}
                      onChange={cambiarCampo}
                    />
                  </label>
                  <label>
                    Marca
                    <input
                      name="marca"
                      value={formProducto.marca}
                      onChange={cambiarCampo}
                    />
                  </label>
                  <label>
                    Categoría
                    <select
                      name="idCategoria"
                      value={formProducto.idCategoria}
                      onChange={cambiarCampo}
                    >
                      <option value="">Selecciona...</option>
                      {categorias.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Precio
                    <input
                      name="precio"
                      type="number"
                      min="0"
                      step="0.01"
                      value={formProducto.precio}
                      onChange={cambiarCampo}
                    />
                  </label>
                  <label>
                    Stock
                    <input
                      name="stock"
                      type="number"
                      min="0"
                      step="1"
                      value={formProducto.stock}
                      onChange={cambiarCampo}
                    />
                  </label>
                  <label className="ancho-completo">
                    Descripción
                    <input
                      name="descripcion"
                      value={formProducto.descripcion}
                      onChange={cambiarCampo}
                    />
                  </label>
                </div>

                {erroresForm.length > 0 && (
                  <ul className="errores">
                    {erroresForm.map((er) => (
                      <li key={er}>{er}</li>
                    ))}
                  </ul>
                )}

                <div className="botones-form">
                  <button className="boton" type="submit" disabled={guardando}>
                    {guardando ? "Guardando..." : "Guardar"}
                  </button>
                  <button
                    className="boton boton-secundario"
                    type="button"
                    onClick={() => setMostrarForm(false)}
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            <div className="filtros">
              <input
                type="text"
                placeholder="Buscar por nombre o marca..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <div className="tabla-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Marca</th>
                    <th>Categoría</th>
                    <th>Precio</th>
                    <th>Stock</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {productosFiltrados.map((p) => (
                    <tr key={p._id}>
                      <td>{p.nombre}</td>
                      <td>{p.marca}</td>
                      <td>{p.categoria.nombre}</td>
                      <td>{formatoMoneda(p.precio)}</td>
                      <td>{p.stock}</td>
                      <td>
                        <div className="acciones">
                          <button
                            title="Editar"
                            onClick={() => abrirFormEditar(p)}
                          >
                            <Pencil size={18} strokeWidth={1.75} />
                          </button>
                          <button
                            title="Eliminar"
                            className="peligro"
                            onClick={() => eliminarProducto(p)}
                          >
                            <Trash2 size={18} strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!cargando && productosFiltrados.length === 0 && (
              <p className="vacio">No se encontraron productos.</p>
            )}
          </section>
        )}

        {vista === "pedidos" && (
          <section>
            <h2>Pedidos ({pedidosFiltrados.length})</h2>
            <div className="filtros">
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
              >
                <option value="">Todos los estados</option>
                {ESTADOS.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </div>
            <div className="tabla-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Cliente</th>
                    <th>Productos</th>
                    <th>Total</th>
                    <th>Estado</th>
                    <th>Pago</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {pedidosFiltrados.map((p) => (
                    <tr key={p._id}>
                      <td>
                        {new Date(p.fechaPedido).toLocaleDateString("es-MX")}
                      </td>
                      <td>{p.cliente.nombre}</td>
                      <td>
                        {p.productos
                          .map((i) => `${i.cantidad} × ${i.nombre}`)
                          .join(", ")}
                      </td>
                      <td>{formatoMoneda(p.total)}</td>
                      <td>
                        <span className={`badge ${p.estado.toLowerCase()}`}>
                          {p.estado}
                        </span>
                      </td>
                      <td>{p.metodoPago}</td>
                      <td>
                        <div className="acciones">
                          <select
                            value={p.estado}
                            onChange={(e) => cambiarEstado(p, e.target.value)}
                          >
                            {ESTADOS.map((e) => (
                              <option key={e} value={e}>
                                {e}
                              </option>
                            ))}
                          </select>
                          {p.estado === "Cancelado" && (
                            <button
                              title="Eliminar"
                              className="peligro"
                              onClick={() => eliminarPedido(p)}
                            >
                              <Trash2 size={18} strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!cargando && pedidosFiltrados.length === 0 && (
              <p className="vacio">No se encontraron pedidos.</p>
            )}
          </section>
        )}
      </main>

      <nav className="navegacion">
        <button
          className={vista === "inicio" ? "activo" : ""}
          onClick={() => setVista("inicio")}
        >
          <House size={24} strokeWidth={1.75} />
          Inicio
        </button>
        <button
          className={vista === "productos" ? "activo" : ""}
          onClick={() => setVista("productos")}
        >
          <Package size={24} strokeWidth={1.75} />
          Productos
        </button>
        <button
          className={vista === "pedidos" ? "activo" : ""}
          onClick={() => setVista("pedidos")}
        >
          <Receipt size={24} strokeWidth={1.75} />
          Pedidos
        </button>
      </nav>
    </div>
  );
}

export default App;