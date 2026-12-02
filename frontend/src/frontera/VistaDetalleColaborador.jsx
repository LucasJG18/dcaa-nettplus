import { useState, useMemo } from 'react';

function obtenerIniciales(nombre = 'CO') {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export default function VistaDetalleColaborador({
  colaboradores = [],
  colaboradorInicial = null,
  busquedaGlobal = '',
  onVolverADashboard,
  onIrACargaReportes,
}) {
  const [seleccionadoId, setSeleccionadoId] = useState(
    colaboradorInicial?.id ?? colaboradorInicial?.cedula ?? null
  );
  const [verTodoHistorial, setVerTodoHistorial] = useState(false);

  const colaboradorActual = useMemo(() => {
    if (colaboradores.length === 0) return null;

    if (busquedaGlobal.trim() !== '') {
      const q = busquedaGlobal.toLowerCase();
      const coincidencia = colaboradores.find(
        (c) =>
          c.nombre?.toLowerCase().includes(q) ||
          c.cedula?.toLowerCase().includes(q) ||
          String(c.idBiotime || '').toLowerCase().includes(q)
      );
      if (coincidencia) return coincidencia;
    }

    if (seleccionadoId) {
      const encontrado = colaboradores.find(
        (c) => (c.id ?? c.cedula) === seleccionadoId
      );
      if (encontrado) return encontrado;
    }

    return colaboradores[0];
  }, [colaboradores, seleccionadoId, busquedaGlobal]);

  if (!colaboradorActual) {
    return (
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 22,
          padding: '2.75rem 1.5rem',
          border: '1px solid rgba(15, 23, 42, 0.055)',
          textAlign: 'center',
        }}
      >
        <h2 style={{ margin: '0 0 0.4rem 0', fontSize: '1.05rem', color: '#233A84' }}>
          Sin colaborador seleccionado o sin reportes cargados
        </h2>
        <p
          style={{
            margin: '0 auto 1.25rem auto',
            maxWidth: 440,
            fontSize: '0.8rem',
            color: '#6B7280',
            lineHeight: 1.5,
          }}
        >
          Cuando existan marcaciones procesadas desde Z-BioTime, podrás consultar aquí el turno, atrasos, horas extras aprobadas y novedades pendientes de cualquier colaborador.
        </p>
        <div style={{ display: 'inline-flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          {onVolverADashboard && (
            <button
              type="button"
              onClick={onVolverADashboard}
              style={{
                padding: '0.55rem 1.15rem',
                borderRadius: 999,
                border: '1.5px solid #233A84',
                background: '#FFFFFF',
                color: '#233A84',
                fontSize: '0.79rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Volver a Dashboard diario
            </button>
          )}
          {onIrACargaReportes && (
            <button
              type="button"
              onClick={onIrACargaReportes}
              style={{
                padding: '0.58rem 1.2rem',
                borderRadius: 999,
                border: 'none',
                background: '#233A84',
                color: '#FFFFFF',
                fontSize: '0.79rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Ir a Carga de reportes
            </button>
          )}
        </div>
      </div>
    );
  }

  const marcaciones = colaboradorActual.marcaciones ?? [];
  const marcacionesVisibles = verTodoHistorial ? marcaciones : marcaciones.slice(0, 5);
  const novedades = colaboradorActual.novedades ?? [];

  const estiloForma = (forma = '') => {
    const f = forma.toLowerCase();
    if (f.includes('móvil') || f.includes('movil')) {
      return { bg: '#DCFCE7', color: '#15803D' };
    }
    if (f.includes('huella')) {
      return { bg: '#F3F4F6', color: '#374151' };
    }
    return { bg: '#DBEAFE', color: '#1D4ED8' };
  };

  return (
    <div className="bento-dc-wrap">
      <style>{`
        .bento-dc-wrap,
        .bento-dc-wrap * {
          box-sizing: border-box;
        }
        .bento-dc-wrap {
          display: flex;
          flex-direction: column;
          gap: 1.2rem;
          width: 100%;
        }
        .bento-card {
          background: #FFFFFF;
          border-radius: 22px;
          padding: 1.45rem;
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
        .dc-profile-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1.25rem;
        }
        .dc-meta-grid {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 1.75rem;
        }
        .dc-meta-item {
          padding-left: 1.25rem;
          border-left: 1px solid #E5E7EB;
        }
        .dc-meta-label {
          font-size: 0.67rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #9CA3AF;
          margin-bottom: 0.2rem;
        }
        .dc-meta-val {
          font-size: 0.88rem;
          font-weight: 800;
          color: #111827;
        }
        .dc-kpis-row {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 1rem;
        }
        .dc-kpi-box {
          background: #FFFFFF;
          border-radius: 18px;
          padding: 1.15rem 1.25rem;
          border: 1px solid rgba(15, 23, 42, 0.055);
          box-shadow: 0 2px 10px rgba(15, 23, 42, 0.02);
        }
        .dc-bottom-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
          gap: 1.2rem;
          align-items: start;
        }
        .dc-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 0.82rem;
        }
        .dc-table thead {
          background: #F3F5F8;
        }
        .dc-table th {
          padding: 0.72rem 0.95rem;
          font-size: 0.69rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.045em;
          color: #6B7280;
        }
        .dc-table td {
          padding: 0.88rem 0.95rem;
          border-bottom: 1px solid #F3F4F6;
          color: #1F2937;
          font-variant-numeric: tabular-nums;
        }
        .dc-table tbody tr:last-child td {
          border-bottom: none;
        }
        @media (max-width: 1024px) {
          .dc-kpis-row {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .dc-bottom-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* TARJETA DE PERFIL DEL COLABORADOR */}
      <section className="bento-card bento-card-brand">
        {colaboradores.length > 1 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.85rem' }}>
            <select
              aria-label="Cambiar colaborador"
              value={colaboradorActual.id ?? colaboradorActual.cedula}
              onChange={(e) => {
                setSeleccionadoId(e.target.value);
                setVerTodoHistorial(false);
              }}
              style={{
                padding: '0.42rem 0.9rem',
                borderRadius: 999,
                border: '1px solid #E5E7EB',
                background: '#F9FAFB',
                fontSize: '0.77rem',
                fontWeight: 600,
                color: '#233A84',
              }}
            >
              {colaboradores.map((c) => (
                <option key={c.id ?? c.cedula} value={c.id ?? c.cedula}>
                  {c.nombre} ({c.cedula})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="dc-profile-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: '#233A84',
                color: '#FFFFFF',
                fontSize: '1.15rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {obtenerIniciales(colaboradorActual.nombre)}
            </div>
            <div>
              <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#111827' }}>
                {colaboradorActual.nombre}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginTop: '0.28rem' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    padding: '0.18rem 0.6rem',
                    borderRadius: 999,
                    background: '#DCFCE7',
                    color: '#15803D',
                    fontSize: '0.71rem',
                    fontWeight: 700,
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#16A34A' }} />
                  {colaboradorActual.estadoLaboral || 'Activo'}
                </span>
                <span style={{ fontSize: '0.8rem', color: '#6B7280', fontWeight: 500 }}>
                  {colaboradorActual.cargo || 'Colaborador operativo'}
                </span>
              </div>
            </div>
          </div>

          <div className="dc-meta-grid">
            <div className="dc-meta-item">
              <div className="dc-meta-label">Cédula</div>
              <div className="dc-meta-val">{colaboradorActual.cedula || '—'}</div>
            </div>
            <div className="dc-meta-item">
              <div className="dc-meta-label">ID Z-BioTime</div>
              <div className="dc-meta-val">{colaboradorActual.idBiotime || '—'}</div>
            </div>
            <div className="dc-meta-item">
              <div className="dc-meta-label">Área</div>
              <div className="dc-meta-val">{colaboradorActual.area || '—'}</div>
            </div>
            <div className="dc-meta-item">
              <div className="dc-meta-label">Turno</div>
              <div className="dc-meta-val">{colaboradorActual.turno || 'Fijo 07:30 – 16:30'}</div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 TARJETAS KPI DEL CORTE */}
      <div className="dc-kpis-row">
        <div className="dc-kpi-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', color: '#6B7280', fontSize: '0.78rem', fontWeight: 600 }}>
            <span style={{ width: 28, height: 28, borderRadius: 8, background: '#FFF7ED', color: '#C2410C', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              ⏱
            </span>
            <span>Atrasos en el corte</span>
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#111827', marginTop: '0.65rem' }}>
            {colaboradorActual.atrasosCorte ?? 0}
          </div>
        </div>

        <div className="dc-kpi-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', color: '#6B7280', fontSize: '0.78rem', fontWeight: 600 }}>
            <span style={{ width: 28, height: 28, borderRadius: 8, background: '#FEF2F2', color: '#DC2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              ⚠
            </span>
            <span>Tiempo total de atraso</span>
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#111827', marginTop: '0.65rem' }}>
            {colaboradorActual.minutosAtrasoTotal ?? 0} min
          </div>
        </div>

        <div className="dc-kpi-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', color: '#6B7280', fontSize: '0.78rem', fontWeight: 600 }}>
            <span style={{ width: 28, height: 28, borderRadius: 8, background: '#EFF6FF', color: '#233A84', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              ↗
            </span>
            <span>Horas extras aprobadas</span>
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#111827', marginTop: '0.65rem' }}>
            {colaboradorActual.horasExtrasAprobadas ?? 0} h
          </div>
        </div>

        <div className="dc-kpi-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', color: '#6B7280', fontSize: '0.78rem', fontWeight: 600 }}>
            <span style={{ width: 28, height: 28, borderRadius: 8, background: '#F0FDF4', color: '#15803D', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              👤
            </span>
            <span>Ausencias</span>
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#111827', marginTop: '0.65rem' }}>
            {colaboradorActual.ausenciasCorte ?? 0}
          </div>
        </div>
      </div>

      {/* PANEL INFERIOR: MARCACIONES + NOVEDADES POR REVISAR */}
      <div className="dc-bottom-grid">
        <section className="bento-card">
          <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.02rem', fontWeight: 800, color: '#111827' }}>
            Marcaciones
          </h3>

          {marcacionesVisibles.length > 0 ? (
            <div style={{ borderRadius: 14, border: '1px solid #EEF2F6', overflowX: 'auto' }}>
              <table className="dc-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Entrada</th>
                    <th>Salida</th>
                    <th>Forma</th>
                    <th>Atraso</th>
                  </tr>
                </thead>
                <tbody>
                  {marcacionesVisibles.map((m, idx) => {
                    const badge = estiloForma(m.forma);
                    return (
                      <tr key={idx}>
                        <td style={{ fontWeight: 700 }}>{m.fecha}</td>
                        <td>{m.entrada || '—'}</td>
                        <td>{m.salida || '—'}</td>
                        <td>
                          <span
                            style={{
                              padding: '0.22rem 0.65rem',
                              borderRadius: 999,
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              background: badge.bg,
                              color: badge.color,
                            }}
                          >
                            {m.forma || 'Biométrico'}
                          </span>
                        </td>
                        <td
                          style={{
                            fontWeight: 700,
                            color: m.atrasoMin > 0 ? '#DC2626' : '#9CA3AF',
                          }}
                        >
                          {m.atrasoMin > 0 ? `${m.atrasoMin} min` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B7280' }}>
              No hay marcaciones registradas en este corte.
            </p>
          )}
        </section>

        <section className="bento-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800, color: '#111827' }}>
            Novedades por revisar
          </h3>

          {novedades.length > 0 ? (
            novedades.map((nov, i) => {
              const esCritica = nov.tipo === 'error' || nov.titulo?.toLowerCase().includes('sin par');
              return (
                <div
                  key={i}
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: 14,
                    background: '#F8FAFC',
                    borderLeft: `4px solid ${esCritica ? '#DC2626' : '#D97706'}`,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '0.18rem 0.55rem',
                      borderRadius: 999,
                      fontSize: '0.71rem',
                      fontWeight: 700,
                      background: esCritica ? '#FEE2E2' : '#FEF3C7',
                      color: esCritica ? '#B91C1C' : '#B45309',
                      marginBottom: '0.4rem',
                    }}
                  >
                    {nov.titulo}
                  </span>
                  <div style={{ fontSize: '0.79rem', color: '#374151', fontWeight: 500 }}>
                    {nov.descripcion}
                  </div>
                </div>
              );
            })
          ) : (
            <div
              style={{
                padding: '0.9rem 1rem',
                borderRadius: 14,
                background: '#F8FAFC',
                fontSize: '0.79rem',
                color: '#6B7280',
              }}
            >
              Sin novedades pendientes de aprobación en este corte.
            </div>
          )}

          <div
            style={{
              padding: '0.8rem 0.95rem',
              borderRadius: 12,
              background: '#EFF6FF',
              color: '#1E40AF',
              fontSize: '0.76rem',
              fontWeight: 500,
              lineHeight: 1.45,
            }}
          >
            ⚠ Las novedades no suman a horas extras hasta ser aprobadas.
          </div>

          {marcaciones.length > 5 && (
            <button
              type="button"
              onClick={() => setVerTodoHistorial((v) => !v)}
              style={{
                width: '100%',
                padding: '0.62rem 1rem',
                borderRadius: 12,
                border: '1.5px solid #233A84',
                background: '#FFFFFF',
                color: '#233A84',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {verTodoHistorial ? 'Mostrar resumen reciente' : 'Ver historial completo'}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}