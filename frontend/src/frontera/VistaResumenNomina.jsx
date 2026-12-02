import { useState, useMemo } from 'react';

const CORTES_DISPONIBLES = [
  { id: '2026-11', label: 'Noviembre 2026 (21 oct – 20 nov)', inicio: '2026-10-21', fin: '2026-11-20' },
  { id: '2026-10', label: 'Octubre 2026 (21 sep – 20 oct)', inicio: '2026-09-21', fin: '2026-10-20' },
  { id: '2026-09', label: 'Septiembre 2026 (21 ago – 20 sep)', inicio: '2026-08-21', fin: '2026-09-20' },
];

const COLUMNAS_PLANTILLA = [
  { id: 'cedula', label: 'Cédula', obligatorio: false },
  { id: 'horasTrabajadas', label: 'Horas Trab.', obligatorio: true },
  { id: 'he50', label: 'H.E. 50 %', obligatorio: false },
  { id: 'he100', label: 'H.E. 100 %', obligatorio: false },
  { id: 'atrasos', label: 'Atrasos', obligatorio: false },
  { id: 'ausencias', label: 'Ausencias', obligatorio: false },
  { id: 'vacaciones', label: 'Vacac.', obligatorio: false },
  { id: 'permisos', label: 'Permisos', obligatorio: false },
];

const STORAGE_KEY_COLS = 'dcaa_nomina_columnas_visibles';

export default function VistaResumenNomina({
  datos = null,
  busquedaGlobal = '',
  modalColumnasAbierto = false,
  onCambiarModalColumnas,
}) {
  const [corteId, setCorteId] = useState(CORTES_DISPONIBLES[0].id);
  const [columnasVisibles, setColumnasVisibles] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY_COLS);
      if (guardado) return JSON.parse(guardado);
    } catch {
      // Ignorar errores de almacenamiento
    }
    return COLUMNAS_PLANTILLA.reduce((acc, col) => ({ ...acc, [col.id]: true }), {});
  });

  const corteActual =
    CORTES_DISPONIBLES.find((c) => c.id === corteId) || CORTES_DISPONIBLES[0];

  const filasBase = datos?.colaboradores ?? [];

  const filasFiltradas = useMemo(() => {
    if (!busquedaGlobal.trim()) return filasBase;
    const q = busquedaGlobal.toLowerCase();
    return filasBase.filter(
      (f) =>
        f.nombre?.toLowerCase().includes(q) ||
        f.cedula?.toLowerCase().includes(q) ||
        f.area?.toLowerCase().includes(q)
    );
  }, [filasBase, busquedaGlobal]);

  const totales = useMemo(() => {
    return filasFiltradas.reduce(
      (acc, f) => ({
        colaboradores: acc.colaboradores + 1,
        horasTrabajadas: acc.horasTrabajadas + Number(f.horasTrabajadas || 0),
        he50: acc.he50 + Number(f.he50 || 0),
        he100: acc.he100 + Number(f.he100 || 0),
        atrasos: acc.atrasos + Number(f.atrasos || 0),
        ausencias: acc.ausencias + Number(f.ausencias || 0),
        vacaciones: acc.vacaciones + Number(f.vacaciones || 0),
        permisos: acc.permisos + Number(f.permisos || 0),
      }),
      {
        colaboradores: 0,
        horasTrabajadas: 0,
        he50: 0,
        he100: 0,
        atrasos: 0,
        ausencias: 0,
        vacaciones: 0,
        permisos: 0,
      }
    );
  }, [filasFiltradas]);

  const columnasActivas = useMemo(
    () => COLUMNAS_PLANTILLA.filter((c) => columnasVisibles[c.id]),
    [columnasVisibles]
  );

  const toggleColumna = (col) => {
    if (col.obligatorio) return;
    setColumnasVisibles((prev) => {
      const siguiente = { ...prev, [col.id]: !prev[col.id] };
      localStorage.setItem(STORAGE_KEY_COLS, JSON.stringify(siguiente));
      return siguiente;
    });
  };

  const restablecerColumnas = () => {
    const porDefecto = COLUMNAS_PLANTILLA.reduce(
      (acc, col) => ({ ...acc, [col.id]: true }),
      {}
    );
    setColumnasVisibles(porDefecto);
    localStorage.setItem(STORAGE_KEY_COLS, JSON.stringify(porDefecto));
  };

  const exportarExcel = () => {
    if (filasFiltradas.length === 0) return;

    const headers = ['Colaborador', ...columnasActivas.map((c) => c.label)];
    const rows = filasFiltradas.map((f) => [
      `"${f.nombre}"`,
      ...columnasActivas.map((c) => (c.id === 'cedula' ? `"${f[c.id]}"` : f[c.id] ?? 0)),
    ]);
    const totalRow = [
      'TOTAL',
      ...columnasActivas.map((c) => (c.id === 'cedula' ? '' : totales[c.id] ?? 0)),
    ];

    const csv = [headers.join(','), ...rows.map((r) => r.join(',')), totalRow.join(',')].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resumen_nomina_nettplus_${corteActual.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportarPDF = () => {
    if (filasFiltradas.length === 0) return;
    window.print();
  };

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
              <strong>{totales.horasTrabajadas.toLocaleString('es-EC')} h</strong> trabajadas
            </span>
            <span className="rn-kpi-pill">
              <strong>{totales.he50} h</strong> extras al 50 %
            </span>
            <span className="rn-kpi-pill">
              <strong>{totales.he100} h</strong> extras al 100 %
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
              disabled={!hayDatos}
              className="rn-btn-outline"
            >
              <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Exportar PDF</span>
            </button>

            <button
              type="button"
              onClick={exportarExcel}
              disabled={!hayDatos}
              className="rn-btn-excel"
            >
              <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Exportar Excel</span>
            </button>
          </div>
        </div>
      </section>

      {/* TARJETA 2: TABLA CONSOLIDADA Y FILA TOTAL */}
      <section className="bento-card">
        {hayDatos ? (
          <div className="rn-table-shell" style={{ overflowX: 'auto' }}>
            <table className="rn-table">
              <thead>
                <tr>
                  <th>Colaborador</th>
                  {columnasActivas.map((col) => (
                    <th key={col.id}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filasFiltradas.map((row) => (
                  <tr key={row.id || row.cedula}>
                    <td style={{ fontWeight: 700, color: '#111827', whiteSpace: 'nowrap' }}>
                      {row.nombre}
                    </td>

                    {columnasActivas.map((col) => {
                      const val = row[col.id] ?? 0;

                      if (col.id === 'cedula') {
                        return (
                          <td key={col.id} style={{ color: '#4B5563' }}>
                            {val}
                          </td>
                        );
                      }

                      if (col.id === 'horasTrabajadas') {
                        return (
                          <td key={col.id} style={{ fontWeight: 700, color: '#111827' }}>
                            {val}
                          </td>
                        );
                      }

                      const esAlerta =
                        (col.id === 'atrasos' || col.id === 'ausencias') && Number(val) > 0;

                      return (
                        <td
                          key={col.id}
                          style={{
                            fontWeight: esAlerta ? 700 : 500,
                            color: esAlerta ? '#DC2626' : '#374151',
                          }}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* FILA TOTAL */}
                <tr className="rn-total-row">
                  <td>TOTAL</td>
                  {columnasActivas.map((col) => (
                    <td key={col.id}>
                      {col.id === 'cedula' ? '' : totales[col.id] ?? 0}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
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
                const activa = Boolean(columnasVisibles[col.id]);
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
                      onChange={() => toggleColumna(col)}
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
                onClick={() => onCambiarModalColumnas && onCambiarModalColumnas(false)}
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