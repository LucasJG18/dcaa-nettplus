import { useState, useMemo, useEffect } from 'react';
import { peticionApi } from '../api';

const FILAS_POR_PAGINA = 6;

function extraerFechaYHora(item) {
  if (item.fecha && item.hora) {
    return { fechaTexto: item.fecha, horaTexto: item.hora, fechaISO: item.fechaISO || '' };
  }

  // Formato ISO del backend: "2026-12-15T15:07:59.095862"
  if (typeof item.fecha === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item.fecha)) {
    const [fechaISO, resto] = item.fecha.split('T');
    const [yyyy, mm, dd] = fechaISO.split('-');
    const horaTexto = resto ? resto.slice(0, 5) : '—';
    return {
      fechaTexto: `${dd}/${mm}/${yyyy}`,
      horaTexto,
      fechaISO,
    };
  }

  const raw = item.fechaHora || '';
  const partes = raw.split(',');
  const fechaParte = (partes[0] || '').trim();
  const horaParte = (partes[1] || '').trim() || '—';

  // Convertir DD/MM/YYYY a YYYY-MM-DD para filtrar con <input type="date">
  let fechaISO = '';
  const match = fechaParte.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (match) {
    fechaISO = `${match[3]}-${match[2]}-${match[1]}`;
  }

  return {
    fechaTexto: fechaParte || '—',
    horaTexto: horaParte,
    fechaISO,
  };
}

function obtenerIniciales(nombre = 'RR') {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export default function VistaHistorialCargas({
  cargas: cargasProp = [],
  busquedaGlobal = '',
  onIrACargaReportes,
}) {
  const [cargasApi, setCargasApi] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('Todos');
  const [paginaActual, setPaginaActual] = useState(1);
  const [cargaSeleccionada, setCargaSeleccionada] = useState(null);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);
    peticionApi('/api/v1/cargas/historial')
      .then((res) => {
        if (activo) setCargasApi(Array.isArray(res) ? res : []);
      })
      .catch((err) => {
        if (activo) setError(err.message || 'No se pudo cargar el historial de cargas.');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  const cargas = cargasApi.length > 0 ? cargasApi : cargasProp;

  const cargasNormalizadas = useMemo(() => {
    return cargas.map((item, idx) => {
      const { fechaTexto, horaTexto, fechaISO } = extraerFechaYHora(item);
      const errores = Number(item.erroresEstructura ?? item.errores ?? 0);
      const exitosa =
        item.estado === 'Exitoso' ||
        item.estado === 'Exitosa' ||
        (item.estado === 'Procesado' && errores === 0);
      const archivosLista = item.archivosCargados ?? (item.archivo ? [item.archivo] : []);

      return {
        id: item.id ?? idx + 1,
        fechaTexto,
        horaTexto,
        fechaISO,
        usuario: item.responsable || item.usuario || 'Asistente de RR. HH.',
        rol: item.tipo || item.rol || 'RRHH',
        archivosCount: item.cantidadArchivos ?? archivosLista.length,
        archivosLista,
        registros: Number(item.registrosProcesados ?? item.registros ?? 0),
        errores,
        idsDesconocidos: Number(item.idsDesconocidos ?? 0),
        estadoLabel: exitosa ? 'Exitosa' : 'Con errores',
        exitosa,
        detalleError: item.detalleError || null,
      };
    });
  }, [cargas]);

  const cargasFiltradas = useMemo(() => {
    return cargasNormalizadas.filter((c) => {
      if (estadoFiltro !== 'Todos' && c.estadoLabel !== estadoFiltro) {
        return false;
      }
      if (fechaDesde && c.fechaISO && c.fechaISO < fechaDesde) {
        return false;
      }
      if (fechaHasta && c.fechaISO && c.fechaISO > fechaHasta) {
        return false;
      }
      if (busquedaGlobal.trim() !== '') {
        const q = busquedaGlobal.toLowerCase();
        const enUsuario = c.usuario.toLowerCase().includes(q);
        const enFecha = c.fechaTexto.toLowerCase().includes(q);
        const enArchivos = c.archivosLista.some((a) => a.toLowerCase().includes(q));
        if (!enUsuario && !enFecha && !enArchivos) return false;
      }
      return true;
    });
  }, [cargasNormalizadas, estadoFiltro, fechaDesde, fechaHasta, busquedaGlobal]);

  const totalPaginas = Math.max(1, Math.ceil(cargasFiltradas.length / FILAS_POR_PAGINA));
  const paginaSegura = Math.min(paginaActual, totalPaginas);

  const cargasPaginadas = useMemo(() => {
    const inicio = (paginaSegura - 1) * FILAS_POR_PAGINA;
    return cargasFiltradas.slice(inicio, inicio + FILAS_POR_PAGINA);
  }, [cargasFiltradas, paginaSegura]);

  const limpiarFiltros = () => {
    setFechaDesde('');
    setFechaHasta('');
    setEstadoFiltro('Todos');
    setPaginaActual(1);
  };

  const exportarCSV = () => {
    if (cargasFiltradas.length === 0) return;

    const encabezados = ['Fecha', 'Hora', 'Usuario', 'Rol', 'Archivos', 'Registros', 'Errores', 'Estado'];
    const filas = cargasFiltradas.map((c) => [
      c.fechaTexto,
      c.horaTexto,
      `"${c.usuario}"`,
      c.rol,
      c.archivosCount,
      c.registros,
      c.errores,
      c.estadoLabel,
    ]);

    const contenido = [encabezados.join(','), ...filas.map((f) => f.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `historial_cargas_nettplus_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const hayFiltrosActivos = Boolean(fechaDesde || fechaHasta || estadoFiltro !== 'Todos');

  return (
    <div className="bento-hc-wrap">
      <style>{`
        .bento-hc-wrap,
        .bento-hc-wrap * {
          box-sizing: border-box;
        }
        .bento-hc-wrap {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
          width: 100%;
        }
        .bento-card {
          background: #FFFFFF;
          border-radius: 22px;
          padding: 1.5rem;
          border: 1px solid rgba(15, 23, 42, 0.055);
          box-shadow: 0 2px 12px rgba(15, 23, 42, 0.025);
          position: relative;
          overflow: hidden;
        }
        .bento-card-brand::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
          background: linear-gradient(90deg, #233A84 0%, #233A84 58%, #73B542 86%, #FDEA18 100%);
        }
        .hc-top-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          justify-content: space-between;
          gap: 1rem;
        }
        .hc-filters-row {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          gap: 0.85rem;
        }
        .hc-field {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }
        .hc-field label {
          font-size: 0.73rem;
          font-weight: 700;
          color: #4B5563;
          padding-left: 0.25rem;
        }
        .hc-input-pill {
          padding: 0.5rem 0.9rem;
          border-radius: 999px;
          border: 1px solid #E5E7EB;
          background: #F9FAFB;
          color: #1F2937;
          font-size: 0.79rem;
          font-weight: 600;
          outline: none;
          min-width: 158px;
          cursor: pointer;
          transition: all 0.15s;
        }
        .hc-input-pill:hover,
        .hc-input-pill:focus {
          background: #FFFFFF;
          border-color: #233A84;
          color: #233A84;
        }
        .hc-export-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.54rem 1.15rem;
          border-radius: 999px;
          border: 1.5px solid #233A84;
          background: #FFFFFF;
          color: #233A84;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s;
        }
        .hc-export-btn:hover:not(:disabled) {
          background: #233A84;
          color: #FFFFFF;
        }
        .hc-export-btn:disabled {
          border-color: #E5E7EB;
          color: #9CA3AF;
          cursor: not-allowed;
        }
        /* TABLA DE AUDITORÍA DE CARGAS */
        .hc-table-shell {
          background: #F8FAFC;
          border-radius: 16px;
          border: 1px solid #EEF2F6;
          overflow: hidden;
        }
        .hc-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 0.82rem;
          background: #FFFFFF;
        }
        .hc-table thead {
          background: #F3F5F8;
        }
        .hc-table th {
          padding: 0.75rem 1rem;
          font-size: 0.7rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.045em;
          color: #6B7280;
          border-bottom: 1px solid #E5E7EB;
        }
        .hc-table td {
          padding: 0.88rem 1rem;
          border-bottom: 1px solid #F3F4F6;
          color: #1F2937;
          vertical-align: middle;
        }
        .hc-table tbody tr:last-child td {
          border-bottom: none;
        }
        .hc-table tbody tr:hover {
          background: #F8FAFC;
        }
        .hc-detail-link {
          background: none;
          border: none;
          padding: 0.3rem 0.55rem;
          border-radius: 8px;
          color: #233A84;
          font-size: 0.79rem;
          font-weight: 700;
          cursor: pointer;
          transition: background-color 0.14s;
        }
        .hc-detail-link:hover {
          background: #EFF6FF;
        }
        /* PAGINACIÓN */
        .hc-pagination-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin-top: 1.15rem;
        }
        .hc-page-btns {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }
        .hc-page-btn {
          min-width: 32px;
          height: 32px;
          padding: 0 0.5rem;
          border-radius: 9px;
          border: 1px solid #E5E7EB;
          background: #FFFFFF;
          color: #374151;
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: all 0.14s;
        }
        .hc-page-btn:hover:not(:disabled) {
          border-color: #233A84;
          color: #233A84;
        }
        .hc-page-btn.active {
          background: #233A84;
          border-color: #233A84;
          color: #FFFFFF;
          font-weight: 700;
        }
        .hc-page-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
        .hc-empty-box {
          background: #F7F8FA;
          border-radius: 16px;
          padding: 2.75rem 1.5rem;
          text-align: center;
        }
        .hc-navy-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.6rem 1.25rem;
          border-radius: 999px;
          border: none;
          background: #233A84;
          color: #FFFFFF;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          transition: background-color 0.15s;
        }
        .hc-navy-pill:hover {
          background: #192B63;
        }
      `}</style>

      {/* TARJETA 1: FILTROS Y EXPORTACIÓN */}
      <section className="bento-card bento-card-brand">
        <div style={{ marginBottom: '1.1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.06rem', fontWeight: 700, color: '#233A84' }}>
            Bitácora de cargas Z-BioTime
          </h2>
          <p style={{ margin: '0.22rem 0 0 0', fontSize: '0.79rem', color: '#6B7280' }}>
            Fecha, usuario, archivos y errores de cada carga realizada.
          </p>
        </div>

        <div className="hc-top-bar">
          <div className="hc-filters-row">
            <div className="hc-field">
              <label htmlFor="hc-desde">Desde</label>
              <input
                id="hc-desde"
                type="date"
                value={fechaDesde}
                onChange={(e) => {
                  setFechaDesde(e.target.value);
                  setPaginaActual(1);
                }}
                className="hc-input-pill"
              />
            </div>

            <div className="hc-field">
              <label htmlFor="hc-hasta">Hasta</label>
              <input
                id="hc-hasta"
                type="date"
                value={fechaHasta}
                onChange={(e) => {
                  setFechaHasta(e.target.value);
                  setPaginaActual(1);
                }}
                className="hc-input-pill"
              />
            </div>

            <div className="hc-field">
              <label htmlFor="hc-estado">Estado</label>
              <select
                id="hc-estado"
                value={estadoFiltro}
                onChange={(e) => {
                  setEstadoFiltro(e.target.value);
                  setPaginaActual(1);
                }}
                className="hc-input-pill"
              >
                <option value="Todos">Todos</option>
                <option value="Exitosa">Exitosa</option>
                <option value="Con errores">Con errores</option>
              </select>
            </div>

            {hayFiltrosActivos && (
              <button
                type="button"
                onClick={limpiarFiltros}
                style={{
                  padding: '0.5rem 0.85rem',
                  borderRadius: 999,
                  border: 'none',
                  background: '#F3F4F6',
                  color: '#4B5563',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Limpiar filtros
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={exportarCSV}
            disabled={cargasFiltradas.length === 0}
            className="hc-export-btn"
          >
            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            <span>Exportar</span>
          </button>
        </div>
      </section>

      {/* TARJETA 2: TABLA DE HISTORIAL */}
      <section className="bento-card">
        {cargando ? (
          <div className="hc-empty-box">
            <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: '#233A84' }}>
              Cargando historial de cargas...
            </p>
          </div>
        ) : error ? (
          <div className="hc-empty-box" style={{ background: '#FFF1F2' }}>
            <p style={{ margin: '0 0 0.3rem 0', fontSize: '0.9rem', fontWeight: 700, color: '#9F1239' }}>
              No se pudo consultar el historial
            </p>
            <p style={{ margin: 0, fontSize: '0.79rem', color: '#BE123C' }}>
              {error}
            </p>
          </div>
        ) : cargasFiltradas.length > 0 ? (
          <>
            <div className="hc-table-shell" style={{ overflowX: 'auto' }}>
              <table className="hc-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Hora</th>
                    <th>Usuario</th>
                    <th>Archivos</th>
                    <th>Registros</th>
                    <th>Errores</th>
                    <th>Estado</th>
                    <th style={{ textAlign: 'right' }}>Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {cargasPaginadas.map((item) => (
                    <tr key={item.id}>
                      <td style={{ fontWeight: 700, color: '#111827', whiteSpace: 'nowrap' }}>
                        {item.fechaTexto}
                      </td>
                      <td style={{ color: '#6B7280', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {item.horaTexto}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <span
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: '50%',
                              background: '#EFF6FF',
                              color: '#233A84',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {obtenerIniciales(item.usuario)}
                          </span>
                          <div>
                            <div style={{ fontWeight: 700, color: '#111827', lineHeight: 1.2 }}>
                              {item.usuario}
                            </div>
                            <div style={{ fontSize: '0.71rem', color: '#9CA3AF' }}>{item.rol}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {item.archivosCount}
                      </td>
                      <td style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {item.registros.toLocaleString('es-EC')}
                      </td>
                      <td
                        style={{
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color: item.errores > 0 ? '#DC2626' : '#111827',
                        }}
                      >
                        {item.errores}
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.24rem 0.68rem',
                            borderRadius: 999,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: item.exitosa ? '#DCFCE7' : '#FEE2E2',
                            color: item.exitosa ? '#15803D' : '#B91C1C',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: item.exitosa ? '#16A34A' : '#DC2626',
                            }}
                          />
                          {item.estadoLabel}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          onClick={() => setCargaSeleccionada(item)}
                          className="hc-detail-link"
                        >
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* PIE DE PAGINACIÓN */}
            <div className="hc-pagination-bar">
              <span style={{ fontSize: '0.77rem', color: '#6B7280', fontWeight: 500 }}>
                Mostrando <strong>{cargasPaginadas.length}</strong> de{' '}
                <strong>{cargasFiltradas.length}</strong> cargas
              </span>

              <div className="hc-page-btns">
                <button
                  type="button"
                  disabled={paginaSegura <= 1}
                  onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                  className="hc-page-btn"
                  aria-label="Página anterior"
                >
                  ‹
                </button>

                {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPaginaActual(num)}
                    className={`hc-page-btn ${paginaSegura === num ? 'active' : ''}`}
                  >
                    {num}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={paginaSegura >= totalPaginas}
                  onClick={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
                  className="hc-page-btn"
                  aria-label="Página siguiente"
                >
                  ›
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="hc-empty-box">
            <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.92rem', fontWeight: 700, color: '#233A84' }}>
              {cargasNormalizadas.length === 0
                ? 'Aún no hay cargas registradas'
                : 'Ninguna carga coincide con los filtros'}
            </p>
            <p
              style={{
                margin: '0 auto 1.15rem auto',
                maxWidth: 400,
                fontSize: '0.79rem',
                color: '#6B7280',
                lineHeight: 1.5,
              }}
            >
              {cargasNormalizadas.length === 0
                ? 'Cuando proceses un lote de reportes Excel de Z-BioTime, aparecerá aquí con su auditoría completa.'
                : 'Prueba ampliando el rango de fechas o cambiando el filtro de estado.'}
            </p>

            {cargasNormalizadas.length === 0 && onIrACargaReportes ? (
              <button type="button" onClick={onIrACargaReportes} className="hc-navy-pill">
                <span>Ir a Carga de reportes</span>
              </button>
            ) : (
              hayFiltrosActivos && (
                <button type="button" onClick={limpiarFiltros} className="hc-navy-pill">
                  <span>Restablecer filtros</span>
                </button>
              )
            )}
          </div>
        )}
      </section>

      {/* MODAL VER DETALLE DE CARGA */}
      {cargaSeleccionada && (
        <div
          onClick={() => setCargaSeleccionada(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(17, 24, 39, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 480,
              background: '#FFFFFF',
              borderRadius: 22,
              padding: '1.5rem',
              boxShadow: '0 20px 35px rgba(15, 23, 42, 0.18)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1rem',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#233A84' }}>
                  Detalle de carga #{cargaSeleccionada.id}
                </h3>
                <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.76rem', color: '#6B7280' }}>
                  {cargaSeleccionada.fechaTexto} · {cargaSeleccionada.horaTexto} · {cargaSeleccionada.usuario}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setCargaSeleccionada(null)}
                style={{
                  background: '#F3F4F6',
                  border: 'none',
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  fontSize: '1.1rem',
                  cursor: 'pointer',
                  color: '#4B5563',
                }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '0.6rem',
                marginBottom: '1.1rem',
              }}
            >
              <div style={{ background: '#F8FAFC', padding: '0.75rem', borderRadius: 12 }}>
                <div style={{ fontSize: '0.7rem', color: '#6B7280', fontWeight: 600 }}>Registros</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#233A84', marginTop: 2 }}>
                  {cargaSeleccionada.registros.toLocaleString('es-EC')}
                </div>
              </div>
              <div style={{ background: '#F8FAFC', padding: '0.75rem', borderRadius: 12 }}>
                <div style={{ fontSize: '0.7rem', color: '#6B7280', fontWeight: 600 }}>Errores</div>
                <div
                  style={{
                    fontSize: '1.2rem',
                    fontWeight: 800,
                    color: cargaSeleccionada.errores > 0 ? '#DC2626' : '#15803D',
                    marginTop: 2,
                  }}
                >
                  {cargaSeleccionada.errores}
                </div>
              </div>
              <div style={{ background: '#F8FAFC', padding: '0.75rem', borderRadius: 12 }}>
                <div style={{ fontSize: '0.7rem', color: '#6B7280', fontWeight: 600 }}>IDs nuevos</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#A16207', marginTop: 2 }}>
                  {cargaSeleccionada.idsDesconocidos}
                </div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#374151', marginBottom: '0.5rem' }}>
                Archivos incluidos ({cargaSeleccionada.archivosCount})
              </div>

              {cargaSeleccionada.archivosLista.length > 0 ? (
                <ul
                  style={{
                    listStyle: 'none',
                    margin: 0,
                    padding: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.4rem',
                  }}
                >
                  {cargaSeleccionada.archivosLista.map((nombreArchivo, i) => (
                    <li
                      key={i}
                      style={{
                        padding: '0.5rem 0.75rem',
                        borderRadius: 10,
                        background: '#F8FAFC',
                        border: '1px solid #EEF2F6',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: '#1F2937',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>{nombreArchivo}</span>
                      <span style={{ fontSize: '0.7rem', color: '#15803D', fontWeight: 700 }}>✓ OK</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ margin: 0, fontSize: '0.78rem', color: '#6B7280' }}>
                  Sin listado individual de archivos adjunto.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}