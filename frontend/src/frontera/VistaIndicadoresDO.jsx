import { useState, useMemo, useEffect } from 'react';
import { peticionApi } from '../api';

const CORTES_DO = [
  { id: '2026-11', label: 'Noviembre 2026 (21 oct – 20 nov)' },
  { id: '2026-10', label: 'Octubre 2026 (21 sep – 20 oct)' },
  { id: '2026-09', label: 'Septiembre 2026 (21 ago – 20 sep)' },
];

const AREAS_NETTPLUS = [
  { id: '', label: 'Todas las áreas' },
  { id: '1', label: 'Operaciones' },
  { id: '2', label: 'Soporte Técnico' },
  { id: '3', label: 'Administración' },
];

function formatearDecimal(val, sufijo = '') {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return `0,0${sufijo ? ` ${sufijo}` : ''}`;
  }
  return `${Number(val).toFixed(1).replace('.', ',')}${sufijo ? ` ${sufijo}` : ''}`;
}

export default function VistaIndicadoresDO({ datos = null }) {
  const [corteId, setCorteId] = useState(CORTES_DO[0].id);
  const [areaFiltro, setAreaFiltro] = useState('');
  const [puntoActivoIdx, setPuntoActivoIdx] = useState(null);
  const [indicadoresApi, setIndicadoresApi] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [anio, mes] = useMemo(() => corteId.split('-').map(Number), [corteId]);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);
    const params = new URLSearchParams({ anio: String(anio), mes: String(mes) });
    if (areaFiltro) params.set('idArea', areaFiltro);

    peticionApi(`/api/v1/do/indicadores?${params.toString()}`)
      .then((res) => {
        if (activo) setIndicadoresApi(res);
      })
      .catch((err) => {
        if (activo) {
          setError(err.message || 'No se pudieron cargar los indicadores de DO.');
          setIndicadoresApi(null);
        }
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [anio, mes, areaFiltro]);

  const kpis = useMemo(() => {
    if (datos?.kpis) return datos.kpis;
    if (!indicadoresApi) {
      return {
        tasaAtrasos: null,
        deltaAtrasos: null,
        ausentismo: null,
        deltaAusentismo: null,
        horasExtras: 0,
        deltaHorasExtras: null,
        headcount: 0,
        deltaHeadcount: null,
        rotacion: null,
        deltaRotacion: null,
      };
    }
    return {
      tasaAtrasos: indicadoresApi.tasaAtrasos ?? 0,
      deltaAtrasos: `Corte ${indicadoresApi.periodo?.mes}/${indicadoresApi.periodo?.anio}`,
      ausentismo: indicadoresApi.tasaAusentismo ?? 0,
      deltaAusentismo: `${indicadoresApi.periodo?.mes}/${indicadoresApi.periodo?.anio}`,
      horasExtras: indicadoresApi.horasExtrasTotales ?? 0,
      deltaHorasExtras: 'Aprobadas',
      headcount: indicadoresApi.headcountActivo ?? 0,
      deltaHeadcount: 'Activos',
      rotacion: indicadoresApi.tasaRotacion ?? 0,
      deltaRotacion: `${indicadoresApi.bajasMes ?? 0} bajas`,
    };
  }, [datos, indicadoresApi]);

  const areasOpciones = useMemo(() => {
    const disp = indicadoresApi?.areasDisponibles;
    if (Array.isArray(disp) && disp.length > 0) {
      return [
        { id: '', label: 'Todas las áreas' },
        ...disp.map((a) => ({ id: String(a.id), label: a.nombre })),
      ];
    }
    return AREAS_NETTPLUS;
  }, [indicadoresApi]);

  const atrasosPorArea = useMemo(() => {
    const lista =
      datos?.atrasosPorArea ??
      (indicadoresApi?.atrasosPorArea || []).map((item) => ({
        area: item.area,
        porcentaje: item.tasaAtrasos ?? 0,
        totalAtrasos: item.totalAtrasos ?? 0,
        totalEvaluados: item.totalEvaluados ?? 0,
      }));
    return [...lista].sort((a, b) => Number(b.porcentaje) - Number(a.porcentaje));
  }, [datos, indicadoresApi]);

  const tendenciaMensual = useMemo(() => {
    if (datos?.tendenciaMensual) return datos.tendenciaMensual;
    return (indicadoresApi?.historicoMensual || []).map((item) => ({
      mes: item.periodo,
      valor: item.tasaAtrasos ?? 0,
    }));
  }, [datos, indicadoresApi]);

  const indiceSeleccionado =
    puntoActivoIdx !== null && puntoActivoIdx < tendenciaMensual.length
      ? puntoActivoIdx
      : tendenciaMensual.length - 1;

  const tarjetasKPI = [
    {
      id: 'tasa_atrasos',
      label: 'Tasa de atrasos',
      valorTexto: formatearDecimal(kpis.tasaAtrasos, '%'),
      deltaTexto: kpis.deltaAtrasos ?? 'Sin corte',
      iconBg: '#FFF1F0',
      iconColor: '#E11D48',
      pillBg: '#FFF7ED',
      pillColor: '#C2410C',
      icono: (
        <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" />
        </svg>
      ),
    },
    {
      id: 'ausentismo',
      label: 'Ausentismo',
      valorTexto: formatearDecimal(kpis.ausentismo, '%'),
      deltaTexto: kpis.deltaAusentismo ?? 'Sin corte',
      iconBg: '#FFF1F2',
      iconColor: '#BE123C',
      pillBg: '#DCFCE7',
      pillColor: '#15803D',
      icono: (
        <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
    },
    {
      id: 'horas_extras',
      label: 'Horas extras',
      valorTexto: `${Number(kpis.horasExtras || 0).toLocaleString('es-EC')} h`,
      deltaTexto: kpis.deltaHorasExtras ?? '0 h',
      iconBg: '#EFF6FF',
      iconColor: '#233A84',
      pillBg: '#DBEAFE',
      pillColor: '#1D4ED8',
      icono: (
        <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      ),
    },
    {
      id: 'headcount',
      label: 'Headcount',
      valorTexto: `${Number(kpis.headcount || 0)}`,
      deltaTexto: kpis.deltaHeadcount ?? 'Activos',
      iconBg: '#F0FDF4',
      iconColor: '#73B542',
      pillBg: '#DCFCE7',
      pillColor: '#15803D',
      icono: (
        <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      id: 'rotacion',
      label: 'Rotación',
      valorTexto: formatearDecimal(kpis.rotacion, '%'),
      deltaTexto: kpis.deltaRotacion ?? '=',
      iconBg: '#F5F3FF',
      iconColor: '#6D28D9',
      pillBg: '#F3F4F6',
      pillColor: '#4B5563',
      icono: (
        <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
        </svg>
      ),
    },
  ];

  // Geometría del gráfico SVG de tendencia (últimos 6 cortes)
  const chartW = 460;
  const chartH = 195;
  const padL = 34;
  const padR = 24;
  const padT = 26;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxY = useMemo(() => {
    const maxVal = Math.max(...tendenciaMensual.map((t) => Number(t.valor || 0)), 0);
    return Math.max(10, Math.ceil(maxVal / 5) * 5);
  }, [tendenciaMensual]);

  const puntosSVG = useMemo(() => {
    if (tendenciaMensual.length === 0) return [];
    return tendenciaMensual.map((item, idx) => {
      const x =
        tendenciaMensual.length === 1
          ? padL + plotW / 2
          : padL + (idx / (tendenciaMensual.length - 1)) * plotW;
      const val = Math.max(0, Math.min(maxY, Number(item.valor || 0)));
      const y = padT + plotH - (val / maxY) * plotH;
      return { ...item, x, y, val };
    });
  }, [tendenciaMensual, plotW, plotH, maxY]);

  const linePath = puntosSVG
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    puntosSVG.length > 0
      ? `${linePath} L ${puntosSVG[puntosSVG.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${puntosSVG[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const hayDatos = Boolean(indicadoresApi) || atrasosPorArea.length > 0 || tendenciaMensual.length > 0;

  return (
    <div className="bento-ind-wrap">
      <style>{`
        .bento-ind-wrap,
        .bento-ind-wrap * {
          box-sizing: border-box;
        }
        .bento-ind-wrap {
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
        .ind-header-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          margin-bottom: 1.25rem;
        }
        .ind-filters-group {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.55rem;
        }
        .ind-pill-select {
          padding: 0.48rem 0.95rem;
          border-radius: 999px;
          border: 1px solid #E5E7EB;
          background: #F9FAFB;
          color: #1F2937;
          font-size: 0.78rem;
          font-weight: 600;
          outline: none;
          cursor: pointer;
          transition: all 0.15s;
        }
        .ind-pill-select:hover,
        .ind-pill-select:focus {
          background: #FFFFFF;
          border-color: #233A84;
          color: #233A84;
        }
        .ind-pdf-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.52rem 1.15rem;
          border-radius: 999px;
          border: none;
          background: #73B542;
          color: #FFFFFF;
          font-size: 0.79rem;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 3px 10px rgba(115, 181, 66, 0.25);
          transition: background-color 0.15s;
        }
        .ind-pdf-btn:hover:not(:disabled) {
          background: #5E9A32;
        }
        .ind-pdf-btn:disabled {
          background: #CBD5E1;
          box-shadow: none;
          cursor: not-allowed;
        }
        /* CONTENEDOR INSET DE 5 KPIS */
        .ind-kpi-shell {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 0.55rem;
          background: #F3F5F8;
          padding: 0.5rem;
          border-radius: 18px;
        }
        .ind-kpi-tile {
          padding: 1rem 0.95rem;
          border-radius: 14px;
          background: #FFFFFF;
          border: 1px solid rgba(15, 23, 42, 0.045);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-height: 116px;
          box-shadow: 0 2px 6px rgba(15, 23, 42, 0.02);
        }
        .ind-kpi-top {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .ind-kpi-icon {
          width: 28px;
          height: 28px;
          border-radius: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .ind-kpi-label {
          font-size: 0.76rem;
          font-weight: 600;
          color: #4B5563;
        }
        .ind-kpi-bottom {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 0.35rem;
          margin-top: 0.85rem;
        }
        .ind-kpi-val {
          font-size: 1.75rem;
          font-weight: 800;
          color: #111827;
          line-height: 1;
          font-variant-numeric: tabular-nums;
        }
        .ind-kpi-delta {
          font-size: 0.69rem;
          font-weight: 700;
          padding: 0.2rem 0.5rem;
          border-radius: 999px;
          white-space: nowrap;
        }
        /* GRILLA DE 2 GRÁFICOS INFERIORES */
        .ind-charts-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1.25rem;
        }
        .ind-bar-list {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          margin-top: 0.5rem;
        }
        .ind-bar-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.81rem;
          margin-bottom: 0.38rem;
        }
        .ind-bar-track {
          width: 100%;
          height: 9px;
          border-radius: 999px;
          background: #EEF2F6;
          overflow: hidden;
        }
        .ind-bar-fill {
          height: 100%;
          border-radius: 999px;
          transition: width 0.35s ease;
        }
        .ind-empty-chart {
          background: #F7F8FA;
          border-radius: 16px;
          padding: 2.35rem 1.25rem;
          text-align: center;
          font-size: 0.79rem;
          color: #6B7280;
          line-height: 1.5;
        }
        @media (max-width: 1220px) {
          .ind-kpi-shell {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
        @media (max-width: 900px) {
          .ind-charts-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 640px) {
          .ind-kpi-shell {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `}</style>

      {/* TARJETA SUPERIOR: FILTROS + 5 KPIS ESTRATÉGICOS */}
      <section className="bento-card bento-card-brand">
        <div className="ind-header-row">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.06rem', fontWeight: 700, color: '#233A84' }}>
              Indicadores estratégicos de talento humano
            </h2>
            <p style={{ margin: '0.22rem 0 0 0', fontSize: '0.79rem', color: '#6B7280' }}>
              Atrasos, ausentismo, horas extras, headcount y rotación por área.
            </p>
          </div>

          <div className="ind-filters-group">
            <select
              aria-label="Seleccionar corte"
              value={corteId}
              onChange={(e) => setCorteId(e.target.value)}
              className="ind-pill-select"
            >
              {CORTES_DO.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Seleccionar área"
              value={areaFiltro}
              onChange={(e) => setAreaFiltro(e.target.value)}
              className="ind-pill-select"
            >
              {areasOpciones.map((a) => (
                <option key={a.id || 'todas'} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={!hayDatos}
              onClick={() => window.print()}
              className="ind-pdf-btn"
            >
              <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Exportar a PDF</span>
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              marginBottom: '1rem',
              padding: '0.75rem 1rem',
              borderRadius: 12,
              background: '#FFF1F2',
              border: '1px solid #FECDD3',
              color: '#9F1239',
              fontSize: '0.79rem',
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {cargando ? (
          <div className="ind-empty-chart" aria-label="Cargando indicadores">
            <div style={{ width: '55%', height: 12, background: '#E2E8F0', borderRadius: 6 }} />
            <div style={{ width: '72%', height: 12, background: '#E2E8F0', borderRadius: 6, marginTop: 8 }} />
          </div>
        ) : (
        <div className="ind-kpi-shell">
          {tarjetasKPI.map((kpi) => (
            <div key={kpi.id} className="ind-kpi-tile">
              <div className="ind-kpi-top">
                <span
                  className="ind-kpi-icon"
                  style={{ background: kpi.iconBg, color: kpi.iconColor }}
                >
                  {kpi.icono}
                </span>
                <span className="ind-kpi-label">{kpi.label}</span>
              </div>

              <div className="ind-kpi-bottom">
                <span className="ind-kpi-val">{kpi.valorTexto}</span>
                <span
                  className="ind-kpi-delta"
                  style={{ background: kpi.pillBg, color: kpi.pillColor }}
                >
                  {kpi.deltaTexto}
                </span>
              </div>
            </div>
          ))}
        </div>
        )}
      </section>

      {/* FILA INFERIOR: 2 GRÁFICOS ANALÍTICOS */}
      <div className="ind-charts-grid">
        {/* GRÁFICO 1: ATRASOS POR ÁREA (%) */}
        <section className="bento-card">
          <div style={{ marginBottom: '1.1rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: '#233A84' }}>
              Atrasos por área (%)
            </h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.78rem', color: '#6B7280' }}>
              Porcentaje de marcaciones con atraso en el corte
            </p>
          </div>

          {atrasosPorArea.length > 0 ? (
            <div className="ind-bar-list">
              {atrasosPorArea.map((item) => {
                const pct = Number(item.porcentaje || 0);
                const anchoBarra = Math.min(100, Math.round((pct / 10) * 100));
                const esCritico = pct >= 8.0;

                return (
                  <div key={item.area}>
                    <div className="ind-bar-head">
                      <span style={{ fontWeight: 600, color: '#1F2937' }}>{item.area}</span>
                      <span
                        style={{
                          fontWeight: 800,
                          color: esCritico ? '#C2410C' : '#233A84',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {pct.toFixed(1).replace('.', ',')} %
                      </span>
                    </div>
                    <div className="ind-bar-track">
                      <div
                        className="ind-bar-fill"
                        style={{
                          width: `${anchoBarra}%`,
                          background: esCritico ? '#C2410C' : '#233A84',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="ind-empty-chart">
              <strong style={{ display: 'block', color: '#233A84', marginBottom: '0.25rem' }}>
                Sin datos de atrasos por área
              </strong>
              Los porcentajes por departamento aparecerán automáticamente al procesar los reportes del corte.
            </div>
          )}
        </section>

        {/* GRÁFICO 2: TENDENCIA MENSUAL DE ATRASOS (%) */}
        <section className="bento-card">
          <div style={{ marginBottom: '1rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700, color: '#233A84' }}>
              Tendencia mensual de atrasos (%)
            </h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.78rem', color: '#6B7280' }}>
              Últimos 6 cortes
            </p>
          </div>

          {puntosSVG.length > 0 ? (
            <div style={{ width: '100%', overflow: 'hidden' }}>
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                style={{ width: '100%', height: 'auto', display: 'block' }}
                role="img"
                aria-label="Tendencia mensual de atrasos"
              >
                <defs>
                  <linearGradient id="nettplusAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#233A84" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#233A84" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Líneas guía horizontales (0, 2.5, 5, 7.5, 10) */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const tick = Number((maxY * frac).toFixed(1));
                  const y = padT + plotH - (tick / maxY) * plotH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke="#F1F5F9"
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        fontSize="10"
                        fill="#9CA3AF"
                        fontWeight="600"
                      >
                        {String(tick).replace('.', ',')}
                      </text>
                    </g>
                  );
                })}

                {/* Área bajo la curva */}
                <path d={areaPath} fill="url(#nettplusAreaGrad)" />

                {/* Línea principal */}
                <path
                  d={linePath}
                  fill="none"
                  stroke="#233A84"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Puntos y etiquetas de meses */}
                {puntosSVG.map((p, idx) => {
                  const seleccionado = idx === indiceSeleccionado;
                  return (
                    <g
                      key={p.mes}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setPuntoActivoIdx(idx)}
                      onClick={() => setPuntoActivoIdx(idx)}
                    >
                      <text
                        x={p.x}
                        y={chartH - 7}
                        textAnchor="middle"
                        fontSize="10.5"
                        fill={seleccionado ? '#233A84' : '#9CA3AF'}
                        fontWeight={seleccionado ? '700' : '600'}
                      >
                        {p.mes}
                      </text>

                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={seleccionado ? 5.5 : 4.2}
                        fill="#FFFFFF"
                        stroke={seleccionado ? '#73B542' : '#233A84'}
                        strokeWidth="2.5"
                      />

                      {seleccionado && (
                        <g transform={`translate(${Math.min(chartW - 68, Math.max(8, p.x - 26))}, ${Math.max(2, p.y - 28)})`}>
                          <rect
                            width="52"
                            height="20"
                            rx="6"
                            fill="#233A84"
                          />
                          <text
                            x="26"
                            y="13.5"
                            textAnchor="middle"
                            fontSize="10"
                            fontWeight="700"
                            fill="#FFFFFF"
                          >
                            {p.val.toFixed(1).replace('.', ',')} %
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          ) : (
            <div className="ind-empty-chart">
              <strong style={{ display: 'block', color: '#233A84', marginBottom: '0.25rem' }}>
                Sin histórico de cortes mensuales
              </strong>
              La curva comparativa de los últimos 6 cortes se dibujará conforme existan cierres procesados.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}