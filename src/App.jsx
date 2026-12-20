import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://wfncvrdnghqxacmfskje.supabase.co';
const SUPABASE_KEY = 'sb_publishable_h6x66zdUc-vpqeIDmQXWOw_1JeOEv7Z';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

export default function App() {
  const [vista, setVista] = useState('venta');
  const [productos, setProductos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [ventasHoy, setVentasHoy] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [busqueda, setBusqueda] = useState('');
  const [carrito, setCarrito] = useState([]);
  const [tipoPago, setTipoPago] = useState('EFECTIVO');
  const [clienteFiadoId, setClienteFiadoId] = useState('');
  const [nuevoProd, setNuevoProd] = useState({ nombre: '', codigo: '', precioVenta: '', stock: '' });
  const [mensaje, setMensaje] = useState('');

  const notificar = (texto) => {
    setMensaje(texto);
    setTimeout(() => setMensaje(''), 3000);
  };

  const cargarDatos = async () => {
    setCargando(true);
    const { data: prods } = await supabase.from('productos').select('*').order('id', { ascending: false });
    const { data: clis } = await supabase.from('clientes').select('*').order('id', { ascending: true });
    const { data: vts } = await supabase.from('ventas').select('*').order('id', { ascending: false });

    if (prods) setProductos(prods);
    if (clis) setClientes(clis);
    if (vts) setVentasHoy(vts);
    setCargando(false);
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const agregarAlCarrito = (prod) => {
    if (prod.stock <= 0) return notificar('Sin existencias disponibles');
    const existe = carrito.find((item) => item.id === prod.id);
    if (existe) {
      if (existe.cantidad + 1 > prod.stock) return notificar('Stock insuficiente');
      setCarrito(carrito.map((item) => item.id === prod.id ? { ...item, cantidad: item.cantidad + 1 } : item));
    } else {
      setCarrito([...carrito, { ...prod, cantidad: 1 }]);
    }
  };

  const totalCarrito = carrito.reduce((acc, item) => acc + Number(item.precio_venta) * item.cantidad, 0);

  const registrarVenta = async () => {
    if (carrito.length === 0) return;
    if (tipoPago === 'FIADO' && !clienteFiadoId) return notificar('Selecciona un cliente para fiar');

    notificar('Guardando en la nube...');

    for (const item of carrito) {
      const nuevoStock = item.stock - item.cantidad;
      await supabase.from('productos').update({ stock: nuevoStock }).eq('id', item.id);
    }

    if (tipoPago === 'FIADO') {
      const cliente = clientes.find((c) => c.id === Number(clienteFiadoId));
      if (cliente) {
        const nuevaDeuda = Number(cliente.deuda) + totalCarrito;
        await supabase.from('clientes').update({ deuda: nuevaDeuda }).eq('id', cliente.id);
      }
    }

    await supabase.from('ventas').insert([{ total: totalCarrito, tipo_pago: tipoPago }]);

    setCarrito([]);
    await cargarDatos();
    notificar(`Venta guardada en Supabase por $${totalCarrito.toLocaleString()}`);
  };

  const abonarDeuda = async (cliente) => {
    const monto = Number(prompt(`Ingrese el valor del abono para ${cliente.nombre} ($):`));
    if (!monto || monto <= 0) return;
    const nuevaDeuda = Math.max(0, Number(cliente.deuda) - monto);
    await supabase.from('clientes').update({ deuda: nuevaDeuda }).eq('id', cliente.id);
    await cargarDatos();
    notificar(`Abono de $${monto.toLocaleString()} sincronizado`);
  };

  const agregarProducto = async (e) => {
    e.preventDefault();
    if (!nuevoProd.nombre || !nuevoProd.precioVenta) return;

    const nuevoRegistro = {
      codigo: nuevoProd.codigo || String(Math.floor(1000 + Math.random() * 9000)),
      nombre: nuevoProd.nombre,
      precio_venta: Number(nuevoProd.precioVenta),
      stock: Number(nuevoProd.stock) || 10,
      stock_min: 5,
    };

    const { error } = await supabase.from('productos').insert([nuevoRegistro]);
    if (error) {
      notificar('Error al guardar: ' + error.message);
      return;
    }

    setNuevoProd({ nombre: '', codigo: '', precioVenta: '', stock: '' });
    await cargarDatos();
    notificar('Producto guardado en PostgreSQL');
  };

  const alertasStock = productos.filter((p) => p.stock <= p.stock_min);
  const totalVendidoHoy = ventasHoy.reduce((acc, v) => acc + Number(v.total), 0);
  const totalFiado = clientes.reduce((acc, c) => acc + Number(c.deuda), 0);

  return (
    <div style={{ maxWidth: 460, margin: '0 auto', fontFamily: 'system-ui, sans-serif', background: '#f8fafc', minHeight: '100vh', paddingBottom: 80, border: '1px solid #e2e8f0', color: '#0f172a' }}>
      <header style={{ background: '#0f172a', color: 'white', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 18, color: 'white' }}>Mi Tienda POS</h1>
          <small style={{ color: '#94a3b8' }}>Conectado a PostgreSQL (Supabase)</small>
        </div>
        <span style={{ background: '#16a34a', padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 'bold', color: 'white' }}>
          {cargando ? 'Sincronizando...' : 'Nube Activa'}
        </span>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: 12, background: '#1e293b', color: 'white' }}>
        <div style={{ background: '#334155', padding: 10, borderRadius: 8 }}>
          <div style={{ fontSize: 12, color: '#cbd5e1' }}>Ventas Registradas</div>
          <div style={{ fontSize: 18, fontWeight: 'bold', color: '#4ade80' }}>${totalVendidoHoy.toLocaleString()}</div>
        </div>
        <div style={{ background: '#334155', padding: 10, borderRadius: 8 }}>
          <div style={{ fontSize: 12, color: '#cbd5e1' }}>Cartera Fiado</div>
          <div style={{ fontSize: 18, fontWeight: 'bold', color: '#fbbf24' }}>${totalFiado.toLocaleString()}</div>
        </div>
      </div>

      {alertasStock.length > 0 && (
        <div style={{ background: '#fef2f2', borderLeft: '4px solid #dc2626', color: '#991b1b', padding: '10px 14px', margin: 12, borderRadius: 6, fontSize: 13 }}>
          <strong>Alerta de Inventario:</strong> {alertasStock.length} producto(s) con stock bajo ({alertasStock.map(p => p.nombre).join(', ')}).
        </div>
      )}

      {mensaje && (
        <div style={{ background: '#dcfce7', color: '#166534', padding: 10, margin: '0 12px 12px', borderRadius: 6, textAlign: 'center', fontWeight: 'bold', fontSize: 14 }}>
          {mensaje}
        </div>
      )}

      {vista === 'venta' && (
        <div style={{ padding: 12 }}>
          <input
            type="text"
            placeholder="Buscar producto o código..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 15, boxSizing: 'border-box', marginBottom: 12 }}
          />

          <div style={{ display: 'grid', gap: 8, maxHeight: 220, overflowY: 'auto', marginBottom: 16 }}>
            {productos
              .filter((p) => p.nombre.toLowerCase().includes(busqueda.toLowerCase()) || p.codigo.includes(busqueda))
              .map((prod) => (
                <button
                  key={prod.id}
                  onClick={() => agregarAlCarrito(prod)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, background: 'white', border: '1px solid #e2e8f0', borderRadius: 8, cursor: 'pointer', textAlign: 'left' }}
                >
                  <div>
                    <div style={{ fontWeight: 'bold', fontSize: 15, color: '#0f172a' }}>{prod.nombre}</div>
                    <small style={{ color: prod.stock <= prod.stock_min ? '#dc2626' : '#64748b' }}>
                      Cód: {prod.codigo} • Stock: {prod.stock} und
                    </small>
                  </div>
                  <div style={{ fontWeight: 'bold', color: '#2563eb', fontSize: 16 }}>+${Number(prod.precio_venta).toLocaleString()}</div>
                </button>
              ))}
          </div>

          <div style={{ background: 'white', padding: 14, borderRadius: 10, border: '1px solid #cbd5e1' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>Ticket de Venta ({carrito.length})</h3>
            {carrito.length === 0 ? (
              <p style={{ color: '#94a3b8', fontSize: 13 }}>Toca un producto arriba para agregarlo a la venta.</p>
            ) : (
              <div>
                {carrito.map((item) => (
                  <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px dashed #e2e8f0', fontSize: 14 }}>
                    <span>{item.cantidad}x {item.nombre}</span>
                    <strong>${(item.cantidad * Number(item.precio_venta)).toLocaleString()}</strong>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 18, fontWeight: 'bold' }}>
                  <span>TOTAL:</span>
                  <span>${totalCarrito.toLocaleString()}</span>
                </div>

                <div style={{ marginTop: 12 }}>
                  <label style={{ display: 'block', marginBottom: 4, fontSize: 13, fontWeight: 'bold' }}>Método de Pago:</label>
                  <select
                    value={tipoPago}
                    onChange={(e) => setTipoPago(e.target.value)}
                    style={{ width: '100%', padding: 10, borderRadius: 6, border: '1px solid #cbd5e1' }}
                  >
                    <option value="EFECTIVO">Efectivo</option>
                    <option value="TRANSFERENCIA">Nequi / Daviplata</option>
                    <option value="FIADO">Crédito Informal (Fiado)</option>
                  </select>
                </div>

                {tipoPago === 'FIADO' && (
                  <select
                    value={clienteFiadoId}
                    onChange={(e) => setClienteFiadoId(e.target.value)}
                    style={{ width: '100%', padding: 10, marginTop: 8, borderRadius: 6, border: '1px solid #f59e0b', background: '#fffbeb' }}
                  >
                    <option value="">-- Seleccionar Cliente --</option>
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>{c.nombre} (Debe: ${Number(c.deuda).toLocaleString()})</option>
                    ))}
                  </select>
                )}

                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button
                    onClick={() => setCarrito([])}
                    style={{ flex: 1, padding: 12, background: '#f1f5f9', border: 'none', borderRadius: 8, fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Limpiar
                  </button>
                  <button
                    onClick={registrarVenta}
                    style={{ flex: 2, padding: 12, background: '#16a34a', color: 'white', border: 'none', borderRadius: 8, fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}
                  >
                    Confirmar Venta
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {vista === 'inventario' && (
        <div style={{ padding: 12 }}>
          <form onSubmit={agregarProducto} style={{ background: 'white', padding: 12, borderRadius: 8, marginBottom: 14, border: '1px solid #e2e8f0' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Nuevo Producto (PostgreSQL)</h3>
            <input placeholder="Nombre del producto" value={nuevoProd.nombre} onChange={e => setNuevoProd({ ...nuevoProd, nombre: e.target.value })} style={{ width: '100%', padding: 8, marginBottom: 6, boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              <input placeholder="Precio venta ($)" type="number" value={nuevoProd.precioVenta} onChange={e => setNuevoProd({ ...nuevoProd, precioVenta: e.target.value })} style={{ flex: 1, padding: 8 }} />
              <input placeholder="Stock inicial" type="number" value={nuevoProd.stock} onChange={e => setNuevoProd({ ...nuevoProd, stock: e.target.value })} style={{ flex: 1, padding: 8 }} />
            </div>
            <button type="submit" style={{ width: '100%', padding: 10, background: '#2563eb', color: 'white', border: 'none', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}>+ Guardar en la Nube</button>
          </form>

          {productos.map((p) => (
            <div key={p.id} style={{ background: 'white', padding: 12, borderRadius: 8, marginBottom: 8, display: 'flex', justifyContent: 'space-between', borderLeft: p.stock <= p.stock_min ? '4px solid #dc2626' : '4px solid #16a34a' }}>
              <div>
                <strong>{p.nombre}</strong>
                <div style={{ fontSize: 12, color: '#64748b' }}>Venta: ${Number(p.precio_venta).toLocaleString()}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontWeight: 'bold', color: p.stock <= p.stock_min ? '#dc2626' : '#0f172a' }}>{p.stock} und</span>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>Mín: {p.stock_min}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {vista === 'fiados' && (
        <div style={{ padding: 12 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>Control de Créditos Informales (Fiado)</h3>
          {clientes.map((c) => (
            <div key={c.id} style={{ background: 'white', padding: 14, borderRadius: 8, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ fontWeight: 'bold' }}>{c.nombre}</div>
                <small style={{ color: '#64748b' }}>Tel: {c.telefono}</small>
                <div style={{ color: '#d97706', fontWeight: 'bold', marginTop: 4 }}>Saldo: ${Number(c.deuda).toLocaleString()}</div>
              </div>
              <button
                onClick={() => abonarDeuda(c)}
                style={{ padding: '8px 14px', background: '#0f172a', color: 'white', border: 'none', borderRadius: 6, fontWeight: 'bold', cursor: 'pointer' }}
              >
                Registrar Abono
              </button>
            </div>
          ))}
        </div>
      )}

      <nav style={{ position: 'fixed', bottom: 0, width: '100%', maxWidth: 460, display: 'flex', background: 'white', borderTop: '1px solid #cbd5e1' }}>
        <button onClick={() => setVista('venta')} style={{ flex: 1, padding: 14, border: 'none', background: vista === 'venta' ? '#eff6ff' : 'white', color: vista === 'venta' ? '#2563eb' : '#475569', fontWeight: 'bold', cursor: 'pointer' }}>
          Vender
        </button>
        <button onClick={() => setVista('inventario')} style={{ flex: 1, padding: 14, border: 'none', background: vista === 'inventario' ? '#eff6ff' : 'white', color: vista === 'inventario' ? '#2563eb' : '#475569', fontWeight: 'bold', cursor: 'pointer' }}>
          Inventario
        </button>
        <button onClick={() => setVista('fiados')} style={{ flex: 1, padding: 14, border: 'none', background: vista === 'fiados' ? '#eff6ff' : 'white', color: vista === 'fiados' ? '#2563eb' : '#475569', fontWeight: 'bold', cursor: 'pointer' }}>
          Fiados
        </button>
      </nav>
    </div>
  );
}
