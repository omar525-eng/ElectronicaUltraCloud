import { useEffect, useState } from "react";
import { House, Package, Receipt, Cloud } from "lucide-react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL;

function formatoMoneda(valor) {
  return Number(valor).toLocaleString("es-MX", {
    style: "currency",
    currency: "MXN",
  });
}

function App() {
  const [vista, setVista] = useState("inicio");

  // Full data (used for the summary cards)
  const [productos, setProductos] = useState([]);
  const [pedidos, setPedidos] = useState([]);

  // Filtered data (used for the tables)
  const [busqueda, setBusqueda] = useState("");
  const [productosFiltrados, setProductosFiltrados] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState("");
  const [pedidosFiltrados, setPedidosFiltrados] = useState([]);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // Load all the data once (for Inicio)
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
  }, [busqueda]);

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
  }, [filtroEstado]);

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
            <h2>Productos ({productosFiltrados.length})</h2>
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
                <option value="Pendiente">Pendiente</option>
                <option value="Enviado">Enviado</option>
                <option value="Entregado">Entregado</option>
                <option value="Cancelado">Cancelado</option>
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