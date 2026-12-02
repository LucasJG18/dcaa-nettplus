import { useState } from 'react';

const STORAGE_KEY_CFG = 'dcaa_parametros_calculo';

const COLUMNAS_INICIALES = [
  { id: 'id', label: 'ID', activa: true },
  { id: 'cedula', label: 'Cédula', activa: true },
  { id: 'nombre', label: 'Nombre', activa: true },
  { id: 'area', label: 'Área', activa: true },
  { id: 'horas_trabajadas', label: 'Horas trabajadas', activa: true },
  { id: 'horas_extras', label: 'Horas extras por tipo', activa: true },
  { id: 'atrasos', label: 'Atrasos', activa: false },
  { id: 'ausencias', label: 'Ausencias', activa: false },
];

export default function VistaConfiguracionDO() {
  const [config, setConfig] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY_CFG);
      if (guardado) return JSON.parse(guardado);
    } catch {
      // Ignorar errores de almacenamiento
    }
    return {
      diaDesde: 21,
      diaHasta: 20,
      minutosGracia: 5,
      recargoSuplementaria: 50,
      recargoExtraordinaria: 100,
      columnas: COLUMNAS_INICIALES,
    };
  });

  const [dragIndex, setDragIndex] = useState(null);
  const [guardadoOk, setGuardadoOk] = useState(false);

  const toggleColumna = (idx) => {
    setConfig((prev) => ({
      ...prev,
      columnas: prev.columnas.map((c, i) => (i === idx ? { ...c, activa: !c.activa } : c)),
    }));
    setGuardadoOk(false);
  };

  const moverColumna = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= config.columnas.length || fromIdx === toIdx) return;
    setConfig((prev) => {
      const copia = [...prev.columnas];
      const [item] = copia.splice(fromIdx, 1);
      copia.splice(toIdx, 0, item);
      return { ...prev, columnas: copia };
    });
    setGuardadoOk(false);
  };

  const guardarCambios = () => {
    localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(config));
    setGuardadoOk(true);
    setTimeout(() => setGuardadoOk(false), 3000);
  };

  const gracia = Number(config.minutosGracia);
  const leveInicio = gracia + 1;
  const leveFin = gracia + 10;
  const modInicio = leveFin + 1;
  const modFin = gracia + 25;

  return (
    <div className="bento-cfg-wrap">
      <style>{`
        .bento-cfg-wrap,
        .bento-cfg-wrap * {
          box-sizing: border-box;
        }
        .bento-cfg-wrap {
          display: flex;
          flex-direction: column;
          gap: 1.2rem;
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
        .cfg-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
          gap: 1.25rem;
          align-items: start;
        }
        .cfg-label {
          display: block;
          font-size: 0.76rem;
          font-weight: 700;
          color: #1F2937;
          margin-bottom: 0.38rem;
        }
        .cfg-input {
          width: 100%;
          padding: 0.58rem 0.85rem;
          border-radius: 12px;
          border: 1px solid #D1D5DB;
          background: #FFFFFF;
          font-size: 0.82rem;
          font-weight: 600;
          color: #111827;
          outline: none;
        }
        .cfg-input:focus {
          border-color: #233A84;
        }
        .cfg-severidad-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 0.65rem;
          margin-top: 0.85rem;
        }
        .cfg-sev-box {
          padding: 0.8rem;
          border-radius: 14px;
          background: #F8FAFC;
          border: 1px solid #EEF2F6;
        }
        .cfg-col-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.62rem 0.85rem;
          border-radius: 12px;
          border: 1px solid #E5E7EB;
          background: #FFFFFF;
          cursor: grab;
          transition: all 0.14s;
        }
        .cfg-col-item:hover {
          border-color: #233A84;
          background: #F8FAFC;
        }
        .cfg-switch {
          width: 38px;
          height: 21px;
          border-radius: 999px;
          border: none;
          padding: 2px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          transition: background-color 0.15s;
        }
        .cfg-switch-knob {
          width: 17px;
          height: 17px;
          border-radius: 50%;
          background: #FFFFFF;
          transition: transform 0.15s;
        }
        @media (max-width: 960px) {
          .cfg-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* CABECERA DE ACCIÓN */}
      <section className="bento-card bento-card-brand" style={{ padding: '1.15rem 1.5rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.85rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#233A84' }}>
              Parámetros del cálculo
            </h2>
            <p style={{ margin: '0.18rem 0 0 0', fontSize: '0.78rem', color: '#6B7280' }}>
              Reglas de corte, tolerancia y exportación: cambian sin tocar el código.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {guardadoOk && (
              <span
                style={{
                  padding: '0.35rem 0.8rem',
                  borderRadius: 999,
                  background: '#DCFCE7',
                  color: '#15803D',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                }}
              >
                ✓ Parámetros guardados
              </span>
            )}
            <button
              type="button"
              onClick={guardarCambios}
              style={{
                padding: '0.58rem 1.25rem',
                borderRadius: 12,
                border: 'none',
                background: '#233A84',
                color: '#FFFFFF',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              ✓ Guardar cambios
            </button>
          </div>
        </div>
      </section>

      <div className="cfg-grid">
        {/* COLUMNA IZQUIERDA: CORTE, TOLERANCIA Y RECARGOS */}
        <section className="bento-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
          {/* Corte de nómina */}
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#111827' }}>
              Corte de nómina
            </h3>
            <p style={{ margin: '0.2rem 0 0.85rem 0', fontSize: '0.77rem', color: '#6B7280' }}>
              Periodo que usa el resumen mensual
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div>
                <label className="cfg-label" htmlFor="cfg-desde">
                  Desde el día
                </label>
                <select
                  id="cfg-desde"
                  value={config.diaDesde}
                  onChange={(e) => setConfig({ ...config, diaDesde: Number(e.target.value) })}
                  className="cfg-input"
                >
                  <option value={21}>21 (mes anterior)</option>
                  <option value={1}>1 (mes actual)</option>
                  <option value={16}>16 (quincenal)</option>
                </select>
              </div>

              <div>
                <label className="cfg-label" htmlFor="cfg-hasta">
                  Hasta el día
                </label>
                <select
                  id="cfg-hasta"
                  value={config.diaHasta}
                  onChange={(e) => setConfig({ ...config, diaHasta: Number(e.target.value) })}
                  className="cfg-input"
                >
                  <option value={20}>20</option>
                  <option value={30}>30 / fin de mes</option>
                  <option value={15}>15</option>
                </select>
              </div>
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid #F3F4F6', margin: 0 }} />

          {/* Tolerancia de atraso */}
          <div>
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1rem', fontWeight: 800, color: '#111827' }}>
              Tolerancia de atraso
            </h3>

            <select
              aria-label="Minutos de gracia"
              value={config.minutosGracia}
              onChange={(e) => setConfig({ ...config, minutosGracia: Number(e.target.value) })}
              className="cfg-input"
            >
              <option value={0}>0 minutos de gracia (estricto)</option>
              <option value={5}>5 minutos de gracia</option>
              <option value={10}>10 minutos de gracia</option>
              <option value={15}>15 minutos de gracia</option>
            </select>

            <div className="cfg-severidad-grid">
              <div className="cfg-sev-box">
                <span
                  style={{
                    display: 'inline-block',
                    padding: '0.16rem 0.55rem',
                    borderRadius: 999,
                    background: '#DCFCE7',
                    color: '#15803D',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    marginBottom: '0.45rem',
                  }}
                >
                  Leve
                </span>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#111827' }}>
                  {leveInicio} – {leveFin} min
                </div>
              </div>

              <div className="cfg-sev-box">
                <span
                  style={{
                    display: 'inline-block',
                    padding: '0.16rem 0.55rem',
                    borderRadius: 999,
                    background: '#FEF3C7',
                    color: '#B45309',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    marginBottom: '0.45rem',
                  }}
                >
                  Moderado
                </span>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#111827' }}>
                  {modInicio} – {modFin} min
                </div>
              </div>

              <div className="cfg-sev-box">
                <span
                  style={{
                    display: 'inline-block',
                    padding: '0.16rem 0.55rem',
                    borderRadius: 999,
                    background: '#FEE2E2',
                    color: '#B91C1C',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    marginBottom: '0.45rem',
                  }}
                >
                  Grave
                </span>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#111827' }}>
                  más de {modFin} min
                </div>
              </div>
            </div>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid #F3F4F6', margin: 0 }} />

          {/* Recargos de horas extras */}
          <div>
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1rem', fontWeight: 800, color: '#111827' }}>
              Recargos de horas extras
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
              <div>
                <label className="cfg-label" htmlFor="cfg-sup">
                  Suplementaria
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="cfg-sup"
                    type="number"
                    min={0}
                    max={200}
                    value={config.recargoSuplementaria}
                    onChange={(e) =>
                      setConfig({ ...config, recargoSuplementaria: Number(e.target.value) })
                    }
                    className="cfg-input"
                  />
                  <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', fontSize: '0.78rem', fontWeight: 700, color: '#6B7280' }}>
                    %
                  </span>
                </div>
              </div>

              <div>
                <label className="cfg-label" htmlFor="cfg-ext">
                  Extraordinaria
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="cfg-ext"
                    type="number"
                    min={0}
                    max={200}
                    value={config.recargoExtraordinaria}
                    onChange={(e) =>
                      setConfig({ ...config, recargoExtraordinaria: Number(e.target.value) })
                    }
                    className="cfg-input"
                  />
                  <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', fontSize: '0.78rem', fontWeight: 700, color: '#6B7280' }}>
                    %
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* COLUMNA DERECHA: FORMATO DE EXPORTACIÓN REORDENABLE */}
        <section className="bento-card">
          <div style={{ marginBottom: '1rem' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#111827' }}>
              Formato de exportación
            </h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.77rem', color: '#6B7280' }}>
              Arrastra o usa las flechas para reordenar las columnas del Excel
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            {config.columnas.map((col, idx) => (
              <div
                key={col.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) moverColumna(dragIndex, idx);
                  setDragIndex(null);
                }}
                className="cfg-col-item"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <span style={{ color: '#9CA3AF', fontWeight: 800, letterSpacing: 1 }}>⋮⋮</span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#1F2937' }}>
                    {col.label}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moverColumna(idx, idx - 1)}
                    aria-label="Subir columna"
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: idx === 0 ? '#D1D5DB' : '#6B7280',
                      cursor: idx === 0 ? 'default' : 'pointer',
                      fontSize: '0.75rem',
                    }}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    disabled={idx === config.columnas.length - 1}
                    onClick={() => moverColumna(idx, idx + 1)}
                    aria-label="Bajar columna"
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: idx === config.columnas.length - 1 ? '#D1D5DB' : '#6B7280',
                      cursor: idx === config.columnas.length - 1 ? 'default' : 'pointer',
                      fontSize: '0.75rem',
                    }}
                  >
                    ▼
                  </button>

                  <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#9CA3AF', minWidth: 22 }}>
                    #{idx + 1}
                  </span>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={col.activa}
                    onClick={() => toggleColumna(idx)}
                    className="cfg-switch"
                    style={{ background: col.activa ? '#16A34A' : '#E5E7EB' }}
                  >
                    <span
                      className="cfg-switch-knob"
                      style={{ transform: col.activa ? 'translateX(17px)' : 'translateX(0)' }}
                    />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}