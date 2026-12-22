import { useState, useMemo, useEffect } from 'react';
import { peticionApi } from '../api';

const METRICAS_CONFIG = [
  {
    id: 'atrasos',
    label: 'Atrasos',
    keyVal: 'atrasos',
    keyMeta: 'atrasosMinutos',
    sufijo: ' min',
    iconBg: '#FFF1F0',
    iconColor: '#E11D48',
    pillBg: '#FFF7ED',
    pillColor: '#C2410C',
  },
  {
    id: 'ausencias',
    label: 'Ausencias',
    keyVal: 'ausencias',
    textoMeta: 'Sin respaldo',
    iconBg: '#FFF1F2',
    iconColor: '#BE123C',
    pillBg: '#FEE2E2',
    pillColor: '#B91C1C',
  },
  {
    id: 'incompletas',
    label: 'Incompletas',
    keyVal: 'incompletas',
    textoMeta: 'Sin salida / turno',
    iconBg: '#FEFCE8',
    iconColor: '#CA8A04',
    pillBg: '#FEF3C7',
    pillColor: '#B45309',
  },
  {
    id: 'horas_extras',
    label: 'Horas extras',
    keyVal: 'horasExtras',
    keyMeta: 'horasExtrasTotalHoras',
    sufijo: ' h',
    iconBg: '#EFF6FF',
    iconColor: '#233A84',
    pillBg: '#DBEAFE',
    pillColor: '#1D4ED8',
  },
  {
    id: 'justificados',
    label: 'Justificados',
    keyVal: 'justificados',
    textoMeta: 'Permisos / Vac. / Fer.',
    iconBg: '#F0FDF4',
    iconColor: '#73B542',
    pillBg: '#DCFCE7',
    pillColor: '#15803D',
  },
];

const AREAS_NETTPLUS = [
  { id: '', label: 'Todas las áreas' },
  { id: '1', label: 'Operaciones' },
  { id: '2', label: 'Soporte Técnico' },
  { id: '3', label: 'Administración' },
];

const ESTADOS_ASISTENCIA = [
  'Todos',
  'Presente',
  'Atraso',
  'Ausente',
  'Permiso',
  'Vacaciones',
  'Feriado',
  'Incompleta',
  'SinTurno',
];

function IconoMetrica({ id }) {
  switch (id) {
    case 'atrasos':
      return (
        <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" />
        </svg>
      );
    case 'ausencias':
      return (
        <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      );
    case 'incompletas':
      return (
        <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
        </svg>
      );
    case 'horas_extras':
      return (
        <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      );
    default:
      return (
        <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      );
  }
}

function getBadgeClaseStyle(clase = '') {
  const norm = clase.toLowerCase();
  if (norm.includes('feriad')) {
    return { background: '#EFF6FF', color: '#1D4ED8' };
  }
  if (norm.includes('grave') || norm.includes('ausent')) {
    return { background: '#FEE2E2', color: '#B91C1C' };
  }
  if (norm.includes('moderado') || norm.includes('pendiente') || norm.includes('incomplet') || norm.includes('sinturno') || norm.includes('atraso')) {
    return { background: '#FEF3C7', color: '#B45309' };
  }
  return { background: '#DCFCE7', color: '#15803D' };
}

function clasificarFila(f) {
  const est = f.estado || '';
  if (est === 'Atraso') return 'atrasos';
  if (est === 'Ausente') return 'ausencias';
  if (est === 'Incompleta' || est === 'SinTurno') return 'incompletas';
  if (est === 'Permiso' || est === 'Vacaciones' || est === 'Feriado') return 'justificados';
  if (Number(f.horasExtras || 0) > 0) return 'horas_extras';
  return 'presentes';
}

export default function VistaDashboardDiario({
  datos = null,
  busquedaGlobal = '',
  onIrACargaReportes,
}) {
  const [fecha, setFecha] = useState('2026-11-05');
  const [area, setArea] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('Todos');
  const [tabActiva, setTabActiva] = useState('todos');
  const [colaboradorSeleccionado, setColaboradorSeleccionado] = useState(null);
  const [detalleModal, setDetalleModal] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  const [apiDiario, setApiDiario] = useState(null);
  const [alertas, setAlertas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [busquedaLocal, setBusquedaLocal] = useState('');
  const [filasPorPagina, setFilasPorPagina] = useState(15);
  const [paginaActual, setPaginaActual] = useState(1);
  const [ordenCol, setOrdenCol] = useState('default');
  const [ordenDir, setOrdenDir] = useState('asc');

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);

    const params = new URLSearchParams();
    if (fecha) params.set('fecha', fecha);
    if (area) params.set('idArea', area);
    if (estadoFiltro && estadoFiltro !== 'Todos') params.set('estado', estadoFiltro);

    Promise.all([
      peticionApi(`/api/v1/dashboard/diario?${params.toString()}`),
      peticionApi('/api/v1/alerts').catch(() => []),
    ])
      .then(([diarioRes, alertsRes]) => {
        if (!activo) return;
        setApiDiario(diarioRes);
        setAlertas(Array.isArray(alertsRes) ? alertsRes : []);
      })
      .catch((err) => {
        if (!activo) return;
        setError(err.message || 'Error al cargar el dashboard diario.');
        setApiDiario(null);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [fecha, area, estadoFiltro]);

  useEffect(() => {
    if (!colaboradorSeleccionado?.cedula) {
      setDetalleModal(null);
      return;
    }
    let activo = true;
    setCargandoDetalle(true);
    peticionApi(`/api/v1/dashboard/detalle/${encodeURIComponent(colaboradorSeleccionado.cedula)}?fecha=${fecha}`)
      .then((res) => {
        if (activo) setDetalleModal(res);
      })
      .catch(() => {
        if (activo) setDetalleModal(null);
      })
      .finally(() => {
        if (activo) setCargandoDetalle(false);
      });
    return () => {
      activo = false;
    };
  }, [colaboradorSeleccionado, fecha]);

  useEffect(() => {
    setPaginaActual(1);
  }, [tabActiva, busquedaGlobal, fecha, area, estadoFiltro]);

  const filasApi = apiDiario?.filas ?? [];
  const kpisApi = apiDiario?.kpis ?? {};

  const resumen = useMemo(() => {
    if (datos?.resumen) return datos.resumen;
    const totalMinAtraso = filasApi.reduce((acc, f) => acc + Number(f.minutosAtraso || 0), 0);
    const countHorasExtras = filasApi.filter((f) => Number(f.horasExtras || 0) > 0).length;
    return {
      atrasos: kpisApi.atrasos ?? 0,
      atrasosMinutos: totalMinAtraso,
      ausencias: kpisApi.ausentes ?? 0,
      incompletas: (kpisApi.incompletas ?? 0) + (kpisApi.sinTurno ?? 0),
      horasExtras: countHorasExtras,
      horasExtrasTotalHoras: kpisApi.horasExtras ?? 0,
      justificados: (kpisApi.permisos ?? 0) + (kpisApi.vacaciones ?? 0) + (kpisApi.feriados ?? 0),
      presentes: kpisApi.presentes ?? 0,
      totalPlantilla: filasApi.length,
      metaMensual: 95,
    };
  }, [datos, filasApi, kpisApi]);

  const registros = useMemo(() => {
    if (datos?.registros) return datos.registros;
    return filasApi.map((f) => ({
      id: f.cedula,
      cedula: f.cedula,
      nombre: f.nombres,
      area: `Cédula / ID: ${f.cedula}`,
      turno: f.estado === 'SinTurno' ? 'Sin turno' : 'Asignado',
      marcacion: f.estado,
      detalle:
        Number(f.minutosAtraso || 0) > 0
          ? `${f.minutosAtraso} min atraso`
          : Number(f.horasExtras || 0) > 0
          ? `${f.horasExtras} h extras`
          : 'Jornada regular',
      clase: f.estado,
      categoria: clasificarFila(f),
      horasExtras: Number(f.horasExtras || 0),
      estado: f.estado,
    }));
  }, [datos, filasApi]);

  const solicitudesPendientes = useMemo(() => {
    if (datos?.solicitudesPendientes) return datos.solicitudesPendientes;
    return alertas.slice(0, 8).map((a, idx) => ({
      id: `${a.tipo}-${a.cedula}-${idx}`,
      nombre: `ID ${a.cedula} · ${a.tipo}`,
      detalle: a.fecha ? `${a.fecha} · ${a.detalle}` : a.detalle,
    }));
  }, [datos, alertas]);

  const registrosFiltrados = useMemo(() => {
    return registros.filter((item) => {
      if (tabActiva !== 'todos') {
        if (tabActiva === 'horas_extras') {
          if (Number(item.horasExtras || 0) <= 0) return false;
        } else if (item.categoria !== tabActiva) {
          return false;
        }
      }

      if (busquedaGlobal.trim() !== '') {
        const q = busquedaGlobal.toLowerCase();
        const coincideNombre = item.nombre?.toLowerCase().includes(q);
        const coincideCedula = String(item.cedula || '').toLowerCase().includes(q);
        if (!coincideNombre && !coincideCedula) return false;
      }
      if (busquedaLocal.trim() !== '') {
        const q = busquedaLocal.toLowerCase();
        const coincideNombre = item.nombre?.toLowerCase().includes(q);
        const coincideCedula = String(item.cedula || '').toLowerCase().includes(q);
        if (!coincideNombre && !coincideCedula) return false;
      }
      return true;
    });
  }, [registros, tabActiva, busquedaGlobal, busquedaLocal]);

  const prioridadIncidencia = {
    Incompleta: 0,
    Ausente: 1,
    Atraso: 2,
    SinTurno: 3,
    Permiso: 4,
    Vacaciones: 5,
    Presente: 6,
  };

  const registrosOrdenados = useMemo(() => {
    const copia = [...registrosFiltrados];
    if (ordenCol !== 'default') {
      copia.sort((a, b) => {
        const va = a[ordenCol];
        const vb = b[ordenCol];
        const cmp = String(va || '').localeCompare(String(vb || ''), 'es', { numeric: true });
        return ordenDir === 'asc' ? cmp : -cmp;
      });
      return copia;
    }
    copia.sort((a, b) => {
      const pa = prioridadIncidencia[a.clase] ?? 7;
      const pb = prioridadIncidencia[b.clase] ?? 7;
      if (pa !== pb) return pa - pb;
      return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', {
        numeric: true,
        sensitivity: 'base',
      });
    });
    return copia;
  }, [registrosFiltrados, ordenCol, ordenDir]);

  const totalFilas = registrosOrdenados.length;
  const totalPaginas = Math.max(1, Math.ceil(totalFilas / filasPorPagina));
  const paginaSegura = Math.min(paginaActual, totalPaginas);
  const inicioIdx = (paginaSegura - 1) * filasPorPagina;
  const finIdx = Math.min(inicioIdx + filasPorPagina, totalFilas);
  const filasPaginadas = registrosOrdenados.slice(inicioIdx, finIdx);

  const manejarOrden = (colId) => {
    if (ordenCol === colId) {
      setOrdenDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setOrdenCol(colId);
      setOrdenDir('asc');
    }
    setPaginaActual(1);
  };

  const exportarResumenCSV = () => {
    if (registrosFiltrados.length === 0) return;
    const headers = ['Cedula', 'Colaborador', 'Estado', 'Detalle'];
    const rows = registrosFiltrados.map((r) => [
      `"${r.cedula}"`,
      `"${r.nombre}"`,
      `"${r.clase}"`,
      `"${r.detalle}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resumen_diario_${fecha}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const porcentajeAsistencia =
    resumen.totalPlantilla > 0
      ? Math.round((resumen.presentes / resumen.totalPlantilla) * 100)
      : null;

  const hayDatos = registros.length > 0;

  return (
    <div className="bento-dd-grid">
      <style>{`
        .bento-dd-grid,
        .bento-dd-grid * {
          box-sizing: border-box;
        }
        .bento-dd-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.95fr) minmax(290px, 1fr);
          gap: 1.25rem;
          align-items: start;
        }
        .bento-col-stack {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
          min-width: 0;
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
          height: 3.5px;
          background: linear-gradient(111deg, #233A84 70%, #73B542 100%);
        }
        .bento-card-head {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin-bottom: 1.2rem;
        }
        .bento-card-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: #233A84;
          margin: 0;
          letter-spacing: -0.015em;
        }
        .bento-inline-filters {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.5rem;
        }
        .bento-chip-select {
          padding: 0.42rem 0.85rem;
          border-radius: 999px;
          border: 1px solid #E5E7EB;
          background: #F9FAFB;
          color: #1F2937;
          font-size: 0.76rem;
          font-weight: 600;
          outline: none;
          cursor: pointer;
          transition: all 0.15s;
        }
        .bento-chip-select:hover,
        .bento-chip-select:focus {
          background: #FFFFFF;
          border-color: #233A84;
          color: #233A84;
        }
        /* CONTENEDOR INSET PARA MÉTRICAS */
        .bento-metrics-shell {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 0.55rem;
          background: #F3F5F8;
          padding: 0.5rem;
          border-radius: 18px;
        }
        .bento-metric-tile {
          padding: 0.95rem 0.9rem;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.55);
          border: 1.5px solid transparent;
          text-align: left;
          cursor: pointer;
          transition: all 0.16s ease;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-height: 116px;
        }
        .bento-metric-tile:hover {
          background: #FFFFFF;
        }
        .bento-metric-tile.selected {
          background: #FFFFFF;
          border-color: rgba(35, 58, 132, 0.28);
          box-shadow: 0 5px 15px rgba(35, 58, 132, 0.08);
        }
        .bento-metric-top {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .bento-metric-icon {
          width: 28px;
          height: 28px;
          border-radius: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .bento-metric-label {
          font-size: 0.76rem;
          font-weight: 600;
          color: #4B5563;
          line-height: 1.2;
        }
        .bento-metric-tile.selected .bento-metric-label {
          color: #233A84;
          font-weight: 700;
        }
        .bento-metric-bottom {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 0.35rem;
          margin-top: 0.85rem;
        }
        .bento-metric-num {
          font-size: 1.85rem;
          font-weight: 800;
          color: #111827;
          line-height: 1;
          font-variant-numeric: tabular-nums;
        }
        .bento-metric-tile.selected .bento-metric-num {
          color: #233A84;
        }
        .bento-metric-pill {
          font-size: 0.68rem;
          font-weight: 700;
          padding: 0.18rem 0.48rem;
          border-radius: 6px;
          white-space: nowrap;
        }
        .bento-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 0.82rem;
          font-variant-numeric: tabular-nums;
        }
        .bento-table th {
          padding: 0.6rem 0.75rem;
          font-size: 0.7rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: #6B7280;
          border-bottom: 1px solid #F3F4F6;
        }
        .bento-table td {
          padding: 0.85rem 0.75rem;
          border-bottom: 1px solid #F9FAFB;
          color: #1F2937;
        }
        .bento-table tbody tr {
          cursor: pointer;
          transition: background-color 0.12s;
        }
        .bento-table tbody tr:hover {
          background: #F8FAFC;
        }
        .bento-table-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin-bottom: 0.85rem;
        }
        .bento-table-search {
          min-width: 220px;
          padding: 0.48rem 0.95rem;
          border-radius: 999px;
          border: 1px solid #E2E8F0;
          background: #F9FAFB;
          font-size: 0.79rem;
          color: #0F172A;
          outline: none;
        }
        .bento-table-search:focus {
          background: #FFFFFF;
          border-color: #243385;
        }
        .bento-page-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin-top: 0.85rem;
          font-size: 0.78rem;
          color: #64748B;
        }
        .bento-page-btns {
          display: inline-flex;
          gap: 0.35rem;
        }
        .bento-page-btn {
          min-width: 32px;
          height: 32px;
          padding: 0 0.65rem;
          border: 1px solid #E2E8F0;
          border-radius: 8px;
          background: #FFFFFF;
          color: #243385;
          font-size: 0.75rem;
          font-weight: 700;
          cursor: pointer;
        }
        .bento-page-btn:disabled {
          cursor: not-allowed;
          color: #94A3B8;
        }
        .bento-soft-empty {
          background: #F7F8FA;
          border-radius: 16px;
          padding: 2.5rem 1.5rem;
          text-align: center;
        }
        .bento-navy-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.6rem 1.2rem;
          border-radius: 999px;
          border: none;
          background: #233A84;
          color: #FFFFFF;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          transition: background-color 0.15s;
        }
        .bento-navy-pill:hover {
          background: #192B63;
        }
        .bento-full-pill-btn {
          width: 100%;
          padding: 0.68rem 1rem;
          border-radius: 999px;
          border: 1.5px solid #233A84;
          background: #FFFFFF;
          color: #233A84;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s;
        }
        .bento-full-pill-btn:hover:not(:disabled) {
          background: #233A84;
          color: #FFFFFF;
        }
        .bento-full-pill-btn:disabled {
          border-color: #E5E7EB;
          color: #9CA3AF;
          cursor: not-allowed;
        }
        @media (max-width: 1220px) {
          .bento-dd-grid {
            grid-template-columns: 1fr;
          }
          .bento-metrics-shell {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
        @media (max-width: 640px) {
          .bento-metrics-shell {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `}</style>

      {/* COLUMNA IZQUIERDA (2/3): RESUMEN + DETALLE */}
      <div className="bento-col-stack">
        <section className="bento-card bento-card-brand">
          <div className="bento-card-head">
            <h2 className="bento-card-title">Resumen de jornada</h2>

            <div className="bento-inline-filters">
              <input
                type="date"
                aria-label="Fecha"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="bento-chip-select"
              />
              <select
                aria-label="Área"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="bento-chip-select"
              >
                {AREAS_NETTPLUS.map((a) => (
                  <option key={a.id || 'todas'} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Estado"
                value={estadoFiltro}
                onChange={(e) => setEstadoFiltro(e.target.value)}
                className="bento-chip-select"
              >
                {ESTADOS_ASISTENCIA.map((est) => (
                  <option key={est} value={est}>
                    {est === 'Todos' ? 'Todos los estados' : est}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bento-metrics-shell">
            {METRICAS_CONFIG.map((m) => {
              const selected = tabActiva === m.id;
              const valor = resumen[m.keyVal] ?? 0;
              const metaTexto = m.keyMeta
                ? `${resumen[m.keyMeta] ?? 0}${m.sufijo}`
                : m.textoMeta;

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTabActiva((prev) => (prev === m.id ? 'todos' : m.id))}
                  className={`bento-metric-tile ${selected ? 'selected' : ''}`}
                >
                  <div className="bento-metric-top">
                    <span
                      className="bento-metric-icon"
                      style={{ background: m.iconBg, color: m.iconColor }}
                    >
                      <IconoMetrica id={m.id} />
                    </span>
                    <span className="bento-metric-label">{m.label}</span>
                  </div>

                  <div className="bento-metric-bottom">
                    <span className="bento-metric-num">{valor}</span>
                    <span
                      className="bento-metric-pill"
                      style={{ background: m.pillBg, color: m.pillColor }}
                    >
                      {metaTexto}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="bento-card">
          <div className="bento-card-head">
            <div>
              <h2 className="bento-card-title">
                Detalle · {tabActiva === 'todos' ? 'Todos los colaboradores' : METRICAS_CONFIG.find((m) => m.id === tabActiva)?.label}
              </h2>
              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.78rem', color: '#9CA3AF' }}>
                {tabActiva === 'todos'
                  ? 'Mostrando la plantilla evaluada del día. Haz clic en una métrica superior para filtrar.'
                  : 'Mostrando categoría seleccionada. Haz clic de nuevo en la métrica para ver todos.'}
              </p>
            </div>
            {tabActiva !== 'todos' && (
              <button
                type="button"
                onClick={() => setTabActiva('todos')}
                className="bento-chip-select"
              >
                Ver todos
              </button>
            )}
          </div>

          {cargando ? (
            <div className="bento-soft-empty">
              <p style={{ margin: 0, fontSize: '0.86rem', fontWeight: 700, color: '#233A84' }}>
                <div className="skeleton-line" style={{ width: '60%', height: 14, background: '#E2E8F0', borderRadius: 6 }} />
              </p>
            </div>
          ) : error ? (
            <div className="bento-soft-empty" style={{ background: '#FFF1F2' }}>
              <p style={{ margin: '0 0 0.25rem 0', fontSize: '0.88rem', fontWeight: 700, color: '#9F1239' }}>
                No se pudo cargar el dashboard diario
              </p>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#BE123C' }}>
                {error}
              </p>
            </div>
          ) : registrosFiltrados.length > 0 ? (
            <>
            <div className="bento-table-toolbar">
              <input
                type="text"
                value={busquedaLocal}
                onChange={(e) => {
                  setBusquedaLocal(e.target.value);
                  setPaginaActual(1);
                }}
                placeholder="Buscar por nombre o cédula..."
                className="bento-table-search"
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <label htmlFor="dashboard-page-size" style={{ fontSize: '0.76rem', fontWeight: 600, color: '#64748B' }}>
                  Filas por página
                </label>
                <select
                  id="dashboard-page-size"
                  value={filasPorPagina}
                  onChange={(e) => {
                    setFilasPorPagina(Number(e.target.value));
                    setPaginaActual(1);
                  }}
                  className="bento-chip-select"
                >
                  {[10, 15, 25, 50].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ width: '100%', overflowX: 'auto' }}>
              <table className="bento-table">
                <thead>
                  <tr>
                    <th onClick={() => manejarOrden('nombre')} style={{ cursor: 'pointer' }}>
                      COLABORADOR {ordenCol === 'nombre' ? (ordenDir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th onClick={() => manejarOrden('turno')} style={{ cursor: 'pointer' }}>
                      TURNO {ordenCol === 'turno' ? (ordenDir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th onClick={() => manejarOrden('marcacion')} style={{ cursor: 'pointer' }}>
                      MARCACIÓN {ordenCol === 'marcacion' ? (ordenDir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th>Detalle</th>
                    <th onClick={() => manejarOrden('clase')} style={{ cursor: 'pointer', textAlign: 'right' }}>
                      CLASE {ordenCol === 'clase' ? (ordenDir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filasPaginadas.map((row) => {
                    const iniciales = (row.nombre || 'NP')
                      .split(' ')
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join('')
                      .toUpperCase();
                    const badgeStyle = getBadgeClaseStyle(row.clase);

                    return (
                      <tr key={row.id} onClick={() => setColaboradorSeleccionado(row)}>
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
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {iniciales}
                            </span>
                            <div>
                              <div style={{ fontWeight: 600, color: '#111827' }}>{row.nombre}</div>
                              <div style={{ fontSize: '0.73rem', color: '#9CA3AF' }}>{row.area}</div>
                            </div>
                          </div>
                        </td>
                        <td>{row.turno}</td>
                        <td>{row.marcacion}</td>
                        <td style={{ fontWeight: 600 }}>{row.detalle}</td>
                        <td>
                          <span
                            style={{
                              padding: '0.22rem 0.6rem',
                              borderRadius: 999,
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              background: badgeStyle.background,
                              color: badgeStyle.color,
                            }}
                          >
                            {row.clase}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="bento-page-bar">
              <span>
                Mostrando <strong>{totalFilas === 0 ? 0 : inicioIdx + 1}–{finIdx}</strong> de <strong>{totalFilas}</strong>
              </span>
              <div className="bento-page-btns">
                <button
                  type="button"
                  className="bento-page-btn"
                  disabled={paginaSegura <= 1}
                  onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="bento-page-btn"
                  disabled={paginaSegura >= totalPaginas}
                  onClick={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
                >
                  Siguiente
                </button>
              </div>
            </div>
            </>
          ) : (
            <div className="bento-soft-empty">
              <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.9rem', fontWeight: 700, color: '#233A84' }}>
                Sin registros en esta categoría
              </p>
              <p style={{ margin: '0 auto 1.15rem auto', maxWidth: 380, fontSize: '0.79rem', color: '#6B7280', lineHeight: 1.5 }}>
                Sube los reportes de Z-BioTime para poblar automáticamente la asistencia y novedades del día.
              </p>
              {onIrACargaReportes && (
                <button type="button" onClick={onIrACargaReportes} className="bento-navy-pill">
                  <span>Ir a Carga de reportes</span>
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {/* COLUMNA DERECHA (1/3): ASISTENCIA + PENDIENTES */}
      <div className="bento-col-stack">
        {/* TARJETA 3: ASISTENCIA DEL DÍA */}
        <section className="bento-card">
          <div className="bento-card-head" style={{ marginBottom: '0.75rem' }}>
            <h2 className="bento-card-title">Asistencia del día</h2>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: '#15803D',
                background: '#DCFCE7',
                padding: '0.24rem 0.65rem',
                borderRadius: 999,
              }}
            >
              Meta {resumen.metaMensual}%
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
            <span
              style={{
                fontSize: '2.25rem',
                fontWeight: 800,
                color: '#73B542',
                lineHeight: 1,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {porcentajeAsistencia !== null ? `${porcentajeAsistencia}%` : '— %'}
            </span>
            <span style={{ fontSize: '0.8rem', color: '#6B7280' }}>
              presentes ({resumen.presentes} de {resumen.totalPlantilla})
            </span>
          </div>

          <div
            style={{
              width: '100%',
              height: 9,
              borderRadius: 999,
              background: '#EEF2F6',
              overflow: 'hidden',
              marginTop: '1rem',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${porcentajeAsistencia ?? 0}%`,
                borderRadius: 999,
                background: '#73B542',
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        </section>

        {/* TARJETA 4: ALERTAS Y SOLICITUDES PENDIENTES */}
        <section className="bento-card">
          <div className="bento-card-head" style={{ marginBottom: '0.55rem' }}>
            <h2 className="bento-card-title">Alertas y solicitudes pendientes</h2>
            <span
              style={{
                padding: '0.2rem 0.62rem',
                borderRadius: 999,
                fontSize: '0.72rem',
                fontWeight: 800,
                background: '#FDEA18',
                color: '#233A84',
                border: '1px solid #EAB308',
              }}
            >
              {solicitudesPendientes.length}
            </span>
          </div>
          <p style={{ margin: '0 0 1rem 0', fontSize: '0.77rem', color: '#6B7280' }}>
            No suman a ningún total hasta ser aprobadas.
          </p>

          {solicitudesPendientes.length === 0 ? (
            <div
              style={{
                background: '#F7F8FA',
                borderRadius: 14,
                padding: '1.25rem 1rem',
                textAlign: 'center',
                fontSize: '0.79rem',
                color: '#6B7280',
                marginBottom: '1.1rem',
              }}
            >
              No hay solicitudes pendientes.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.1rem' }}>
              {solicitudesPendientes.map((sol) => (
                <div
                  key={sol.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.55rem 0.65rem',
                    borderRadius: 12,
                    background: '#F7F8FA',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: '50%',
                        background: '#FFF7ED',
                        color: '#C2410C',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {sol.nombre?.slice(0, 2).toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.81rem', fontWeight: 600, color: '#111827' }}>
                        {sol.nombre}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: '#6B7280' }}>{sol.detalle}</div>
                    </div>
                  </div>
                  <span
                    style={{
                      padding: '0.2rem 0.55rem',
                      borderRadius: 999,
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      background: '#FEF3C7',
                      color: '#B45309',
                    }}
                  >
                    Pendiente
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={!hayDatos}
            onClick={exportarResumenCSV}
            className="bento-full-pill-btn"
          >
            Exportar resumen diario
          </button>
        </section>
      </div>

      {/* MODAL DETALLE DE COLABORADOR */}
      {colaboradorSeleccionado && (
        <div
          onClick={() => setColaboradorSeleccionado(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(17, 24, 39, 0.4)',
            display: 'flex',
            alignItems: 'stretch',
            justifyContent: 'flex-end',
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 420,
              background: '#FFFFFF',
              borderLeft: '1px solid #E2E8F0',
              borderRadius: '14px 0 0 14px',
              padding: '1.5rem',
              boxShadow: 'none',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#233A84' }}>
                ¿Por qué este resultado?
              </h3>
              <button
                type="button"
                onClick={() => setColaboradorSeleccionado(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#6B7280' }}
              >
                ×
              </button>
            </div>
            <p style={{ margin: '0 0 0.3rem 0', fontSize: '0.9rem', fontWeight: 600 }}>
              {colaboradorSeleccionado.nombre}
            </p>
            <p style={{ margin: '0 0 0.75rem 0', fontSize: '0.8rem', color: '#6B7280' }}>
              Cédula / ID: {colaboradorSeleccionado.cedula} · Estado: {colaboradorSeleccionado.clase}
            </p>
            {cargandoDetalle ? (
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#6B7280' }}>Cargando detalle...</p>
            ) : detalleModal ? (
              <div style={{ fontSize: '0.78rem', color: '#374151', display: 'flex', flexDirection: 'column', gap: '0.35rem', background: '#F8FAFC', padding: '0.85rem', borderRadius: 12 }}>
                <div><strong>Turno:</strong> {detalleModal.turno ? `${detalleModal.turno.codigo} (${detalleModal.turno.entrada} – ${detalleModal.turno.salida})` : 'Sin turno asignado'}</div>
                <div><strong>Marcas agrupadas del día:</strong> {detalleModal.marcacion ? `${detalleModal.marcacion.entrada || '—'} / ${detalleModal.marcacion.salida || '—'}` : 'Sin marcas'}</div>
                <div><strong>Tolerancia aplicada:</strong> {detalleModal.toleranciaAtrasoMin ?? detalleModal.evaluacion?.toleranciaAtrasoMin ?? 5} min</div>
                {detalleModal.feriado?.esFeriado && (
                  <span style={{ alignSelf: 'flex-start', marginTop: 4, background: '#EFF6FF', color: '#1D4ED8', padding: '0.25rem 0.55rem', borderRadius: 999, fontWeight: 700 }}>
                    Día feriado: {detalleModal.feriado.descripcion}
                  </span>
                )}
                {detalleModal.turno?.cruzaMedianoche && <span style={{ alignSelf: 'flex-start', marginTop: 4, background: '#DBEAFE', color: '#1D4ED8', padding: '0.25rem 0.55rem', borderRadius: 999, fontWeight: 700 }}>Salida post-medianoche asociada al día anterior</span>}
                <div><strong>Atraso:</strong> {detalleModal.evaluacion?.minutosAtraso ?? 0} min · <strong>HE aprobadas:</strong> {detalleModal.evaluacion?.horasExtras ?? 0} h</div>
                <div><strong>Solicitudes:</strong> {detalleModal.solicitudes?.length || 0}</div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}