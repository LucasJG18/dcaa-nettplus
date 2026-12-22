import { useState, useMemo, useEffect } from 'react';
import { peticionApi, descargarBlobApi } from '../api';

const CORTES_DISPONIBLES = [
  { id: '2026-11', label: 'Noviembre 2026 (21 oct – 20 nov)', inicio: '2026-10-21', fin: '2026-11-20' },
  { id: '2026-10', label: 'Octubre 2026 (21 sep – 20 oct)', inicio: '2026-09-21', fin: '2026-10-20' },
  { id: '2026-09', label: 'Septiembre 2026 (21 ago – 20 sep)', inicio: '2026-08-21', fin: '2026-09-20' },
];

const COLUMNAS_PLANTILLA = [
  { id: 'cedula', label: 'Cédula', obligatorio: false, apiKey: 'cedula' },
  { id: 'area', label: 'Área', obligatorio: false, apiKey: 'area' },
  { id: 'diasTrabajados', label: 'Días trab.', obligatorio: false, apiKey: 'dias_trabajados' },
  { id: 'diasEvaluados', label: 'Días eval.', obligatorio: true, apiKey: 'dias_evaluados' },
  { id: 'minutosAtraso', label: 'Min. atraso', obligatorio: false, apiKey: 'minutos_atraso' },
  { id: 'ausencias', label: 'Ausencias', obligatorio: false, apiKey: 'ausencias' },
  { id: 'horasExtras', label: 'Horas extras', obligatorio: false, apiKey: 'horas_extras' },
];

const STORAGE_KEY_COLS = 'dcaa_nomina_columnas_visibles_v3';

export default function VistaResumenNomina({
  datos = null,
  busquedaGlobal = '',
  modalColumnasAbierto = false,
  onCambiarModalColumnas,
}) {
  const [corteId, setCorteId] = useState(CORTES_DISPONIBLES[0].id);
  const [areaId, setAreaId] = useState('');
  const [busquedaLocal, setBusquedaLocal] = useState('');
  const [filasPorPagina, setFilasPorPagina] = useState(15);
  const [paginaActual, setPaginaActual] = useState(1);
  const [ordenCol, setOrdenCol] = useState('default');
  const [ordenDir, setOrdenDir] = useState('desc');

  const [resumenApi, setResumenApi] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [exportando, setExportando] = useState(false);
  const [error, setError] = useState(null);
  const [columnasVisibles, setColumnasVisibles] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY_COLS);
      if (guardado) return JSON.parse(guardado);
    } catch {
      // Ignorar errores de almacenamiento
    }
    return COLUMNAS_PLANTILLA.reduce((acc, col) => ({ ...acc, [col.id]: true }), {});
  });
  const [borradorColumnas, setBorradorColumnas] = useState(columnasVisibles);

  useEffect(() => {
    if (modalColumnasAbierto) {
      setBorradorColumnas(columnasVisibles);
    }
  }, [modalColumnasAbierto, columnasVisibles]);

  const corteActual =
    CORTES_DISPONIBLES.find((c) => c.id === corteId) || CORTES_DISPONIBLES[0];

  const [anioSeleccionado, mesSeleccionado] = useMemo(
    () => corteId.split('-').map(Number),
    [corteId]
  );

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);

    const params = new URLSearchParams({
      anio: String(anioSeleccionado),
      mes: String(mesSeleccionado),
    });
    if (areaId) params.set('idArea', areaId);

    peticionApi(`/api/v1/nomina/resumen?${params.toString()}`)
      .then((res) => {
        if (activo) {
          setResumenApi(res);
          setPaginaActual(1);
        }
      })
      .catch((err) => {
        if (activo) {
          setError(err.message || 'No se pudo cargar el resumen de nómina.');
          setResumenApi(null);
        }
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [anioSeleccionado, mesSeleccionado, areaId]);

  const areasDisponibles = resumenApi?.areasDisponibles ?? [];

  const filasBase = useMemo(() => {
    if (datos?.colaboradores) return datos.colaboradores;
    const filas = resumenApi?.filas ?? [];
    return filas.map((f) => ({
      id: f.idColaborador,
      cedula: f.cedula,
      nombre: f.nombres,
      area: f.area || 'Sin área',
      diasTrabajados: Number(f.diasTrabajados ?? 0),
      diasEvaluados: Number(f.diasEvaluados ?? 0),
      minutosAtraso: Number(f.minutosAtraso ?? 0),
      ausencias: Number(f.ausencias ?? 0),
      horasExtras: Number(f.horasExtras ?? 0),
    }));
  }, [datos, resumenApi]);

  const terminoBusqueda = (busquedaLocal || busquedaGlobal).trim().toLowerCase();

  const filasFiltradas = useMemo(() => {
    if (!terminoBusqueda) return filasBase;
    return filasBase.filter(
      (f) =>
        f.nombre?.toLowerCase().includes(terminoBusqueda) ||
        String(f.cedula || '').toLowerCase().includes(terminoBusqueda) ||
        String(f.area || '').toLowerCase().includes(terminoBusqueda)
    );
  }, [filasBase, terminoBusqueda]);

  const filasOrdenadas = useMemo(() => {
    if (ordenCol === 'default') return filasFiltradas;
    const copia = [...filasFiltradas];
    copia.sort((a, b) => {
      const va = a[ordenCol];
      const vb = b[ordenCol];
      let cmp = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb;
      } else {
        cmp = String(va || '').localeCompare(String(vb || ''), 'es', { numeric: true });
      }
      return ordenDir === 'asc' ? cmp : -cmp;
    });
    return copia;
  }, [filasFiltradas, ordenCol, ordenDir]);

  const totalFilas = filasOrdenadas.length;
  const totalPaginas = Math.max(1, Math.ceil(totalFilas / filasPorPagina));
  const paginaSegura = Math.min(paginaActual, totalPaginas);
  const inicioIdx = (paginaSegura - 1) * filasPorPagina;
  const finIdx = Math.min(inicioIdx + filasPorPagina, totalFilas);

  const filasPaginadas = useMemo(
    () => filasOrdenadas.slice(inicioIdx, finIdx),
    [filasOrdenadas, inicioIdx, finIdx]
  );

  const manejarOrden = (colId) => {
    if (ordenCol === colId) {
      setOrdenDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setOrdenCol(colId);
      setOrdenDir(
        colId === 'nombre' || colId === 'cedula' || colId === 'area' ? 'asc' : 'desc'
      );
    }
    setPaginaActual(1);
  };

  const totales = useMemo(() => {
    const acc = filasFiltradas.reduce(
      (sum, f) => ({
        colaboradores: sum.colaboradores + 1,
        diasTrabajados: sum.diasTrabajados + Number(f.diasTrabajados || 0),
        diasEvaluados: sum.diasEvaluados + Number(f.diasEvaluados || 0),
        minutosAtraso: sum.minutosAtraso + Number(f.minutosAtraso || 0),
        ausencias: sum.ausencias + Number(f.ausencias || 0),
        horasExtras: sum.horasExtras + Number(f.horasExtras || 0),
      }),
      {
        colaboradores: 0,
        diasTrabajados: 0,
        diasEvaluados: 0,
        minutosAtraso: 0,
        ausencias: 0,
        horasExtras: 0,
      }
    );
    return {
      ...acc,
      horasExtras: Number(acc.horasExtras.toFixed(2)),
    };
  }, [filasFiltradas]);

  const columnasActivas = useMemo(
    () => COLUMNAS_PLANTILLA.filter((c) => columnasVisibles[c.id]),
    [columnasVisibles]
  );

  const toggleBorradorColumna = (col) => {
    if (col.obligatorio) return;
    setBorradorColumnas((prev) => ({ ...prev, [col.id]: !prev[col.id] }));
  };

  const aplicarFormato = () => {
    setColumnasVisibles(borradorColumnas);
    localStorage.setItem(STORAGE_KEY_COLS, JSON.stringify(borradorColumnas));
    if (onCambiarModalColumnas) onCambiarModalColumnas(false);
  };

  const restablecerColumnas = () => {
    const porDefecto = COLUMNAS_PLANTILLA.reduce(
      (acc, col) => ({ ...acc, [col.id]: true }),
      {}
    );
    setBorradorColumnas(porDefecto);
    setColumnasVisibles(porDefecto);
    localStorage.setItem(STORAGE_KEY_COLS, JSON.stringify(porDefecto));
  };

  const exportarArchivo = async (formato) => {
    if (filasFiltradas.length === 0 || exportando) return;
    setExportando(true);
    setError(null);
    try {
      const colsApi = ['nombres', ...columnasActivas.map((c) => c.apiKey)].join(',');
      const params = new URLSearchParams({
        anio: String(anioSeleccionado),
        mes: String(mesSeleccionado),
        formato,
        columnas: colsApi,
      });
      if (areaId) params.set('idArea', areaId);
      if (terminoBusqueda) params.set('q', terminoBusqueda);

      await descargarBlobApi(
        `/api/v1/nomina/export?${params.toString()}`,
        `nomina_${corteActual.inicio}_${corteActual.fin}.${formato}`
      );
    } catch (err) {
      setError(err.message || `No se pudo exportar el archivo ${formato.toUpperCase()}.`);
    } finally {
      setExportando(false);
    }
  };

  const exportarExcel = () => exportarArchivo('xlsx');
  const exportarPDF = () => exportarArchivo('pdf');

  const hayDatos = filasFiltradas.length > 0;

  return (
    <div className="bento-rn-wrap">
      <style>{`
        .bento-rn-wrap,
        .bento-rn-wrap * {
          box-sizing: border-box;
        }
        .bento-rn-wrap {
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
        .rn-top-controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
        }
        .rn-corte-group {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.65rem;
        }
        .rn-corte-select {
          padding: 0.54rem 1rem;
          border-radius: 999px;
          border: 1.5px solid #CBD5E1;
          background: #F8FAFC;
          color: #233A84;
          font-size: 0.81rem;
          font-weight: 700;
          outline: none;
          cursor: pointer;
          transition: all 0.15s;
        }
        .rn-corte-select:hover,
        .rn-corte-select:focus {
          background: #FFFFFF;
          border-color: #233A84;
        }
        .rn-kpi-pill {
          display: inline-flex;
          align-items: baseline;
          gap: 0.35rem;
          padding: 0.48rem 0.9rem;
          border-radius: 999px;
          background: #F3F5F8;
          border: 1px solid #E5E7EB;
          font-size: 0.77rem;
          color: #4B5563;
          font-weight: 500;
        }
        .rn-kpi-pill strong {
          font-size: 0.92rem;
          font-weight: 800;
          color: #233A84;
          font-variant-numeric: tabular-nums;
        }
        .rn-actions-group {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.55rem;
        }
        .rn-btn-outline {
          display: inline-flex;
          align-items: center;
          gap: 0.42rem;
          padding: 0.54rem 1rem;
          border-radius: 999px;
          border: 1.5px solid #CBD5E1;
          background: #FFFFFF;
          color: #1F2937;
          font-size: 0.79rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s;
        }
        .rn-btn-outline:hover:not(:disabled) {
          border-color: #233A84;
          color: #233A84;
          background: #F8FAFC;
        }
        .rn-btn-outline:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .rn-btn-excel {
          display: inline-flex;
          align-items: center;
          gap: 0.42rem;
          padding: 0.56rem 1.15rem;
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
        .rn-btn-excel:hover:not(:disabled) {
          background: #5E9A32;
        }
        .rn-btn-excel:disabled {
          background: #CBD5E1;
          box-shadow: none;
          cursor: not-allowed;
        }
        /* TABLA DE CONSOLIDADO 21-20 */
        .rn-table-shell {
          border-radius: 16px;
          border: 1px solid #EEF2F6;
          overflow: hidden;
        }
        .rn-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 0.82rem;
          background: #FFFFFF;
        }
        .rn-table thead {
          background: #F3F5F8;
        }
        .rn-table th {
          padding: 0.78rem 0.95rem;
          font-size: 0.7rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.045em;
          color: #6B7280;
          border-bottom: 1px solid #E5E7EB;
          white-space: nowrap;
        }
        .rn-table td {
          padding: 0.88rem 0.95rem;
          border-bottom: 1px solid #F3F4F6;
          color: #1F2937;
          font-variant-numeric: tabular-nums;
        }
        .rn-table tbody tr:hover {
          background: #F8FAFC;
        }
        .rn-total-row td {
          background: #E8F0FE;
          color: #233A84;
          font-weight: 800;
          border-top: 1.5px solid #BFDBFE;
          border-bottom: none;
        }
        .rn-footnote {
          margin-top: 0.95rem;
          font-size: 0.75rem;
          color: #6B7280;
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }
        .rn-empty-state {
          background: #F7F8FA;
          border-radius: 16px;
          padding: 2.75rem 1.5rem;
          text-align: center;
        }
        .rn-table-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin-bottom: 1rem;
        }
        .rn-toolbar-filters {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.55rem;
        }
        .rn-search-input {
          padding: 0.48rem 0.95rem;
          border-radius: 999px;
          border: 1px solid #E5E7EB;
          background: #F9FAFB;
          font-size: 0.79rem;
          color: #111827;
          min-width: 220px;
          outline: none;
        }
        .rn-search-input:focus {
          background: #FFFFFF;
          border-color: #233A84;
        }
        .rn-th-sort {
          cursor: pointer;
          user-select: none;
          transition: color 0.14s;
        }
        .rn-th-sort:hover {
          color: #233A84;
        }
        .rn-pagination-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin-top: 1rem;
        }
        .rn-page-btns {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }
        .rn-page-btn {
          min-width: 32px;
          height: 32px;
          padding: 0 0.65rem;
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
        .rn-page-btn:hover:not(:disabled) {
          border-color: #233A84;
          color: #233A84;
        }
        .rn-page-btn.active {
          background: #233A84;
          border-color: #233A84;
          color: #FFFFFF;
          font-weight: 700;
        }
        .rn-page-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
      `}</style>

      {/* TARJETA 1: CORTE 21-20, INDICADORES Y EXPORTACIÓN */}
      <section className="bento-card bento-card-brand">
        <div style={{ marginBottom: '1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.06rem', fontWeight: 700, color: '#233A84' }}>
            Consolidado mensual · Corte del 21 al 20
          </h2>
          <p style={{ margin: '0.22rem 0 0 0', fontSize: '0.79rem', color: '#6B7280' }}>
            Resumen por colaborador listo para liquidación en rol de pagos.
          </p>
        </div>

        <div className="rn-top-controls">
          {/* Selector de corte + 4 píldoras resumen */}
          <div className="rn-corte-group">
            <select
              aria-label="Seleccionar corte de nómina"
              value={corteId}
              onChange={(e) => setCorteId(e.target.value)}
              className="rn-corte-select"
            >
              {CORTES_DISPONIBLES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <span className="rn-kpi-pill">
              <strong>{totales.colaboradores}</strong> colaboradores
            </span>
            <span className="rn-kpi-pill">
              <strong>{totales.diasEvaluados.toLocaleString('es-EC')}</strong> días evaluados
            </span>
            <span className="rn-kpi-pill">
              <strong>{totales.minutosAtraso} min</strong> atraso
            </span>
            <span className="rn-kpi-pill">
              <strong>{totales.horasExtras} h</strong> extras
            </span>
          </div>

          {/* Botones de formato y exportación */}
          <div className="rn-actions-group">
            <button
              type="button"
              onClick={() => onCambiarModalColumnas && onCambiarModalColumnas(true)}
              className="rn-btn-outline"
            >
              <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
              <span>Ajustar columnas</span>
            </button>

            <button
              type="button"
              onClick={exportarPDF}
              disabled={!hayDatos || exportando}
              className="rn-btn-outline"
            >
              <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>{exportando ? 'Exportando...' : 'Exportar PDF'}</span>
            </button>

            <button
              type="button"
              onClick={exportarExcel}
              disabled={!hayDatos || exportando}
              className="rn-btn-excel"
            >
              <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>{exportando ? 'Exportando...' : 'Exportar Excel'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* TARJETA 2: TABLA CONSOLIDADA Y FILA TOTAL */}
      <section className="bento-card">
        <div className="rn-table-toolbar">
          <div className="rn-toolbar-filters">
            <input
              type="text"
              placeholder="Buscar por nombre o cédula..."
              value={busquedaLocal}
              onChange={(e) => {
                setBusquedaLocal(e.target.value);
                setPaginaActual(1);
              }}
              className="rn-search-input"
            />
            {areasDisponibles.length > 0 && (
              <select
                aria-label="Filtrar por área"
                value={areaId}
                onChange={(e) => {
                  setAreaId(e.target.value);
                  setPaginaActual(1);
                }}
                className="rn-corte-select"
              >
                <option value="">Todas las áreas</option>
                {areasDisponibles.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="rn-toolbar-filters">
            <label htmlFor="rn-page-size" style={{ fontSize: '0.76rem', fontWeight: 600, color: '#6B7280' }}>
              Filas por página
            </label>
            <select
              id="rn-page-size"
              value={filasPorPagina}
              onChange={(e) => {
                setFilasPorPagina(Number(e.target.value));
                setPaginaActual(1);
              }}
              className="rn-corte-select"
            >
              {[10, 15, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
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
          <div className="rn-empty-state">
            <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: '#233A84' }}>
              Cargando consolidado de {corteActual.label}...
            </p>
          </div>
        ) : hayDatos ? (
          <>
          <div className="rn-table-shell" style={{ overflowX: 'auto' }}>
            <table className="rn-table">
              <thead>
                <tr>
                  <th onClick={() => manejarOrden('nombre')} className="rn-th-sort">
                    Colaborador {ordenCol === 'nombre' ? (ordenDir === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  {columnasActivas.map((col) => (
                    <th
                      key={col.id}
                      onClick={() => manejarOrden(col.id)}
                      className="rn-th-sort"
                      title={
                        col.id === 'diasEvaluados'
                          ? 'Días eval.: días calendario dentro del corte 21-20.'
                          : col.id === 'diasTrabajados'
                          ? 'Días trab.: asistencia efectiva (Presente, Atraso, Incompleta o Permiso).'
                          : undefined
                      }
                    >
                      {col.label} {ordenCol === col.id ? (ordenDir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filasPaginadas.map((row) => (
                  <tr key={row.id || row.cedula}>
                    <td style={{ fontWeight: 700, color: '#111827', whiteSpace: 'nowrap' }}>
                      {row.nombre}
                    </td>

                    {columnasActivas.map((col) => {
                      const val = row[col.id] ?? 0;

                      if (col.id === 'cedula' || col.id === 'area') {
                        return (
                          <td key={col.id} style={{ color: '#4B5563', whiteSpace: 'nowrap' }}>
                            {val}
                          </td>
                        );
                      }

                      if (col.id === 'diasEvaluados' || col.id === 'diasTrabajados') {
                        return (
                          <td key={col.id} style={{ fontWeight: 700, color: Number(val) === 0 ? '#9CA3AF' : '#111827' }}>
                            {val}
                          </td>
                        );
                      }

                      const num = Number(val);
                      if (num === 0) {
                        return (
                          <td key={col.id} style={{ color: '#9CA3AF', fontWeight: 500 }}>
                            0
                          </td>
                        );
                      }

                      const badgeStyle =
                        col.id === 'ausencias'
                          ? { background: '#FEE2E2', color: '#B91C1C' }
                          : col.id === 'minutosAtraso'
                          ? { background: '#FEF3C7', color: '#B45309' }
                          : { background: '#DCFCE7', color: '#15803D' };

                      return (
                        <td key={col.id}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '0.2rem 0.6rem',
                              borderRadius: 999,
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              background: badgeStyle.background,
                              color: badgeStyle.color,
                            }}
                          >
                            {col.id === 'horasExtras' ? `${val} h` : col.id === 'minutosAtraso' ? `${val} min` : val}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* FILA TOTAL */}
                <tr className="rn-total-row">
                  <td>TOTAL ({totales.colaboradores})</td>
                  {columnasActivas.map((col) => (
                    <td key={col.id}>
                      {col.id === 'cedula' || col.id === 'area' ? '' : totales[col.id] ?? 0}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <div className="rn-pagination-bar">
            <span style={{ fontSize: '0.78rem', color: '#6B7280', fontWeight: 500 }}>
              Mostrando <strong>{inicioIdx + 1}–{finIdx}</strong> de <strong>{totalFilas}</strong> colaboradores
            </span>

            <div className="rn-page-btns">
              <button
                type="button"
                disabled={paginaSegura <= 1}
                onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                className="rn-page-btn"
              >
                Anterior
              </button>

              {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPaginaActual(num)}
                  className={`rn-page-btn ${paginaSegura === num ? 'active' : ''}`}
                >
                  {num}
                </button>
              ))}

              <button
                type="button"
                disabled={paginaSegura >= totalPaginas}
                onClick={() => setPaginaActual((p) => Math.min(totalPaginas, p + 1))}
                className="rn-page-btn"
              >
                Siguiente
              </button>
            </div>
          </div>
          </>
        ) : (
          <div className="rn-empty-state">
            <p style={{ margin: '0 0 0.35rem 0', fontSize: '0.92rem', fontWeight: 700, color: '#233A84' }}>
              Sin registros consolidados para {corteActual.label}
            </p>
            <p
              style={{
                margin: '0 auto',
                maxWidth: 440,
                fontSize: '0.79rem',
                color: '#6B7280',
                lineHeight: 1.5,
              }}
            >
              Cuando Recursos Humanos cargue los reportes de Z-BioTime correspondientes al ciclo del 21 al 20, aquí se consolidarán las horas trabajadas, extras al 50 % / 100 % y novedades aprobadas.
            </p>
          </div>
        )}

        <div className="rn-footnote">
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: '#73B542',
              flexShrink: 0,
            }}
          />
          <span>
            Solo se incluyen solicitudes aprobadas. Horas extras: se cuenta el menor valor entre lo aprobado y lo marcado.
          </span>
        </div>
      </section>

      {/* MODAL / DRAWER: CONFIGURACIÓN DE COLUMNAS (SOLO FORMATO) */}
      {modalColumnasAbierto && (
        <div
          onClick={() => onCambiarModalColumnas && onCambiarModalColumnas(false)}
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
              maxWidth: 440,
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
                alignItems: 'flex-start',
                gap: '0.75rem',
                marginBottom: '1rem',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#233A84' }}>
                  Configuración de plantilla
                </h3>
                <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.77rem', color: '#6B7280' }}>
                  Activa o desactiva las columnas visibles en pantalla y exportación.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onCambiarModalColumnas && onCambiarModalColumnas(false)}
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
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '0.55rem',
                marginBottom: '1.25rem',
              }}
            >
              {COLUMNAS_PLANTILLA.map((col) => {
                const activa = Boolean(borradorColumnas[col.id]);
                return (
                  <label
                    key={col.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.6rem 0.8rem',
                      borderRadius: 12,
                      border: activa ? '1.5px solid #233A84' : '1px solid #E5E7EB',
                      background: activa ? '#EFF6FF' : '#F9FAFB',
                      cursor: col.obligatorio ? 'not-allowed' : 'pointer',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: activa ? '#233A84' : '#4B5563',
                    }}
                  >
                    <span>{col.label}</span>
                    <input
                      type="checkbox"
                      checked={activa}
                      disabled={col.obligatorio}
                      onChange={() => toggleBorradorColumna(col)}
                      style={{ accentColor: '#233A84', width: 15, height: 15 }}
                    />
                  </label>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem' }}>
              <button
                type="button"
                onClick={restablecerColumnas}
                style={{
                  padding: '0.55rem 1rem',
                  borderRadius: 999,
                  border: '1px solid #D1D5DB',
                  background: '#FFFFFF',
                  color: '#4B5563',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Restablecer formato
              </button>

              <button
                type="button"
                onClick={aplicarFormato}
                style={{
                  padding: '0.55rem 1.25rem',
                  borderRadius: 999,
                  border: 'none',
                  background: '#233A84',
                  color: '#FFFFFF',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Aplicar formato
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}