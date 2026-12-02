import { useEffect, useState } from 'react'
import { formatoPesos, Logo } from './Componentes'
import { escucharHistorialPedidos } from '../models/modeloCliente'
import '../styles/VistaSeguimiento.css'

const pasosDelivery = [
  { id: 'recibido', nombre: 'Pedido recibido', titulo: 'Recibimos tu pedido' },
  { id: 'en_camino', nombre: 'En camino', titulo: 'Tu pedido va en camino' },
  { id: 'entregado', nombre: 'Entregado', titulo: 'Pedido entregado' },
]

const pasosRetiro = [
  { id: 'recibido', nombre: 'Pedido recibido', titulo: 'Recibimos tu pedido' },
  { id: 'listo_retiro', nombre: 'Listo para retiro', titulo: 'Tu pedido está listo para retiro' },
  { id: 'entregado', nombre: 'Retirado', titulo: 'Pedido retirado' },
]

const estadosEquivalentes = {
  recibido: 'recibido',
  pendiente: 'recibido',
  preparando: 'recibido',
  preparacion: 'recibido',
  listo: 'listo_retiro',
  listo_para_retiro: 'listo_retiro',
  listo_para_retirar: 'listo_retiro',
  en_camino: 'en_camino',
  camino: 'en_camino',
  reparto: 'en_camino',
  en_reparto: 'en_camino',
  tomado: 'en_camino',
  asignado: 'en_camino',
  entregado: 'entregado',
  retirado: 'entregado',
  retirada: 'entregado',
  recogido: 'entregado',
  usado: 'entregado',
  usada: 'entregado',
  codigo_usado: 'entregado',
  codigo_retirado: 'entregado',
}

const obtenerEstadoNormalizado = (estado, esRetiro = false) => {
  const clave = String(estado || 'recibido')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
  const normalizado = estadosEquivalentes[clave] || 'recibido'
  return normalizado === 'listo_retiro' && !esRetiro ? 'recibido' : normalizado
}

const formatearFecha = (valor) => {
  if (!valor) return '-'
  const fecha = typeof valor.toDate === 'function' ? valor.toDate() : new Date(valor)
  return Number.isNaN(fecha.getTime()) ? '-' : fecha.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })
}

const claveFechaSantiago = (valor) => {
  if (!valor) return ''
  const fecha = typeof valor.toDate === 'function' ? valor.toDate() : new Date(valor)
  if (Number.isNaN(fecha.getTime())) return ''
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha)
  const parte = (tipo) => partes.find((item) => item.type === tipo)?.value || ''
  return `${parte('year')}-${parte('month')}-${parte('day')}`
}

const esDeHoyEnSantiago = (fecha) => Boolean(fecha) && claveFechaSantiago(fecha) === claveFechaSantiago(new Date())

const obtenerReferenciaPedido = (pedido) => {
  if (pedido.codigoPedido) return pedido.codigoPedido
  // Pedidos antiguos aún no guardan una referencia separada: mostrar una estable derivada del ID.
  const caracteres = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  const origen = String(pedido.id || pedido.codigoFinal || 'pedido')
  let semilla = 0
  for (const caracter of origen) semilla = (Math.imul(semilla, 31) + caracter.charCodeAt(0)) >>> 0
  let sufijo = ''
  for (let indice = 0; indice < 4; indice += 1) {
    semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0
    sufijo += caracteres[semilla % caracteres.length]
  }
  return `PD${sufijo}`
}

export default function VistaSeguimiento({ ir, usuario }) {
  const [pedidos, setPedidos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [filtroFecha, setFiltroFecha] = useState('activos_hoy')
  const [cantidadVisible, setCantidadVisible] = useState(3)

  useEffect(() => {
    setCargando(true)
    const cancelar = escucharHistorialPedidos(
      usuario?.uid,
      (pedidosActualizados) => {
        setPedidos(pedidosActualizados)
        setError('')
        setCargando(false)
      },
      (err) => {
        console.error('No se pudieron escuchar los pedidos:', err)
        setError('No pudimos actualizar el seguimiento en tiempo real.')
        setCargando(false)
      },
    )

    return () => cancelar()
  }, [usuario?.uid])

  const esRetiroPresencial = (pedido) => (pedido.entrega?.tipo || pedido.entrega?.tipoEntrega || pedido.tipoEntrega) === 'presencial'
  const estadoPedido = (pedido) => obtenerEstadoNormalizado(pedido.estado, esRetiroPresencial(pedido))
  const pedidosActivos = pedidos.filter((pedido) => estadoPedido(pedido) !== 'entregado')
  const pedidosEntregados = pedidos.filter((pedido) => estadoPedido(pedido) === 'entregado' && !esRetiroPresencial(pedido))
  const pedidosRetirados = pedidos.filter((pedido) => estadoPedido(pedido) === 'entregado' && esRetiroPresencial(pedido))
  const pedidosFiltrados = filtroFecha === 'entregados'
    ? pedidosEntregados
    : filtroFecha === 'retirados'
      ? pedidosRetirados
      : pedidosActivos.filter((pedido) => esDeHoyEnSantiago(pedido.creadoEn))
  const pedidosVisibles = pedidosFiltrados.slice(0, cantidadVisible)
  const tituloFiltro = filtroFecha === 'retirados'
    ? 'Pedidos retirados'
    : filtroFecha === 'entregados' ? 'Pedidos entregados' : 'Pedidos activos de hoy'

  return (
    <main className="pagina-simple seguimiento">
      <div className="barra-superior">
        <Logo />
        <button className="enlace" onClick={() => ir('menu')}>
          Volver al menú
        </button>
      </div>
      <section>
        <div className="icono-grande">Pedidos</div>
        <span className="etiqueta">SEGUIMIENTO</span>
        <h1>{cargando ? 'Buscando tus pedidos' : tituloFiltro}</h1>
        <p>
          {cargando
            ? 'Estamos cargando tus pedidos.'
            : pedidosFiltrados.length
              ? `Mostrando ${pedidosVisibles.length} de ${pedidosFiltrados.length} pedidos.`
              : filtroFecha === 'entregados'
                ? 'Todavía no tienes pedidos entregados.'
                : filtroFecha === 'retirados'
                  ? 'Todavía no tienes pedidos retirados presencialmente.'
                  : pedidosActivos.length
                    ? 'No tienes pedidos activos de hoy.'
                    : 'No tienes pedidos activos. Cuando realices uno, aparecerá aquí con su código de entrega.'}
        </p>

        {error && <div className="aviso-seguimiento error">{error}</div>}

        {pedidos.length > 0 && (
          <label className="filtro-seguimiento">
            <span>Filtrar pedidos</span>
            <select value={filtroFecha} onChange={(evento) => { setFiltroFecha(evento.target.value); setCantidadVisible(3); }}>
              <option value="activos_hoy">Pedidos activos hoy</option>
              <option value="entregados">Pedidos entregados</option>
              <option value="retirados">Pedidos retirados</option>
            </select>
          </label>
        )}

        {pedidosVisibles.length > 0 && (
          <div className="lista-seguimiento">
            {pedidosVisibles.map((pedido) => {
              const retiroPresencial = esRetiroPresencial(pedido)
              const pasosPedido = retiroPresencial ? pasosRetiro : pasosDelivery
              const estadoActual = estadoPedido(pedido)
              const indiceActivo = pasosPedido.findIndex((paso) => paso.id === estadoActual)
              const pasoActivo = pasosPedido[indiceActivo] || pasosPedido[0]
              const totalProductos = pedido.productos?.reduce((suma, item) => suma + Number(item.cantidad || 0), 0) || 0
              const totalPedido = pedido.totales?.total ?? pedido.total ?? 0
              const codigo = pedido.codigoFinal || pedido.id || '-'
              const referenciaPedido = obtenerReferenciaPedido(pedido)
              const auto = pedido.repartidorAuto
                ? [pedido.repartidorAuto.marca, pedido.repartidorAuto.color, pedido.repartidorAuto.patente].filter(Boolean).join(' · ')
                : ''

              return (
                <article className="pedido-seguimiento-card" key={pedido.id || codigo}>
                  <div className="encabezado-pedido-seguimiento">
                    <div>
                      <span>{estadoActual === 'entregado' ? (retiroPresencial ? 'Pedido retirado' : 'Pedido entregado') : `Pedido ${referenciaPedido}`}</span>
                      <h2>{pasoActivo.titulo}</h2>
                    </div>
                    <small>Actualizado: {formatearFecha(pedido.actualizadoEn || pedido.creadoEn)}</small>
                  </div>

                  <div className="linea-tiempo">
                    {pasosPedido.map((paso, indice) => (
                      <div className={indice <= indiceActivo ? 'activo' : ''} key={paso.id}>
                        <b>{indice < indiceActivo ? '✓' : indice + 1}</b>
                        <span>{paso.nombre}</span>
                      </div>
                    ))}
                  </div>

                  <div className="panel-seguimiento">
                    <div className="codigo-final-card">
                      <span>{retiroPresencial ? 'Código de retiro' : 'Código de entrega'}</span>
                      <strong>{estadoActual === 'entregado' ? (retiroPresencial ? 'Retirado' : 'Entregado') : codigo}</strong>
                      <p>{estadoActual === 'entregado'
                        ? (retiroPresencial ? 'El pedido fue retirado.' : 'El pedido fue entregado.')
                        : retiroPresencial ? 'Entrega este código al cajero al retirar tu pedido.' : 'Entrega este código al repartidor al recibir tu pedido.'}</p>
                    </div>

                    <div className={`resumen-seguimiento ${retiroPresencial ? 'resumen-retiro' : ''}`}>
                      <div><span>Productos</span><b>{totalProductos}</b></div>
                      <div><span>Total</span><b>{formatoPesos(totalPedido)}</b></div>
                      <div><span>{retiroPresencial ? 'Retiro' : 'Repartidor'}</span><b>{retiroPresencial ? 'En el local' : pedido.repartidorNombre || 'Por asignar'}</b></div>
                      {!retiroPresencial && <div><span>Auto</span><b>{auto || 'Por asignar'}</b></div>}
                      <div><span>Entrega</span><b>{retiroPresencial ? 'Retiro presencial' : 'Delivery'}</b></div>
                    </div>
                  </div>

                  {pedido.productos?.length > 0 && (
                    <ul className="productos-seguimiento">
                      {pedido.productos.map((producto, indice) => (
                        <li key={`${producto.id}-${indice}`}>
                          <span>{producto.cantidad} × {producto.nombre}</span>
                          <b>{formatoPesos(producto.subtotal ?? producto.precio * producto.cantidad)}</b>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              )
            })}
          </div>
        )}

        {!cargando && pedidosFiltrados.length === 0 && !error && (
          <div className="aviso-seguimiento">
            {filtroFecha === 'entregados'
              ? 'Los pedidos delivery aparecerán aquí después de ser entregados.'
              : filtroFecha === 'retirados'
                ? 'Los pedidos presenciales aparecerán aquí después de ser retirados.'
                : 'Los pedidos entregados y retirados dejan de aparecer en esta lista y puedes verlos en sus filtros.'}
          </div>
        )}

        {pedidosFiltrados.length > cantidadVisible && (
          <button className="boton-primario mostrar-mas-pedidos" onClick={() => setCantidadVisible((actual) => actual + 2)}>
            Mostrar más
          </button>
        )}
      </section>
    </main>
  )
}
