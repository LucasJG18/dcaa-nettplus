import { useState, useEffect } from 'react';
import { peticionApi } from '../api';

const COLUMNAS_DISPONIBLES = [
  { id: 'cedula', label: 'Cédula' },
  { id: 'nombres', label: 'Nombres' },
  { id: 'area', label: 'Área' },
  { id: 'dias_trabajados', label: 'Días trabajados' },
  { id: 'minutos_atraso', label: 'Minutos de atraso' },
  { id: 'ausencias', label: 'Ausencias' },
  { id: 'horas_extras', label: 'Horas extras' },
  { id: 'id', label: 'ID colaborador' },
];

function parsearColumnasBackend(cadena = '') {
  const activasIds = cadena
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const mapa = Object.fromEntries(COLUMNAS_DISPONIBLES.map((c) => [c.id, c]));
  const resultado = [];
  const usadas = new Set();

  for (const id of activasIds) {
    usadas.add(id);
    resultado.push({
      id,
      label: mapa[id]?.label || id,
      activa: true,
    });
  }
  for (const col of COLUMNAS_DISPONIBLES) {
    if (!usadas.has(col.id)) {
      resultado.push({ ...col, activa: false });
    }
  }
  return resultado;
}

export default function VistaConfiguracionDO() {
  const [config, setConfig] = useState({
    diaDesde: 21,
    diaHasta: 20,
    minutosGracia: 5,
    reglaHorasExtras: 'Solo solicitudes Aprobado',
    recargoSuplementaria: 50,
    recargoExtraordinaria: 100,
    columnas: COLUMNAS_DISPONIBLES.map((c) => ({ ...c, activa: c.id !== 'id' })),
  });

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);
  const [guardadoOk, setGuardadoOk] = useState(false);

  const [feriados, setFeriados] = useState([]);
  const [nuevoFeriadoFecha, setNuevoFeriadoFecha] = useState('');
  const [nuevoFeriadoDesc, setNuevoFeriadoDesc] = useState('');
  const [feriadosError, setFeriadosError] = useState(null);
  const [guardandoFeriado, setGuardandoFeriado] = useState(false);

  const cargarFeriados = async () => {
    setFeriadosError(null);
    try {
      const res = await peticionApi('/api/v1/do/feriados');
      setFeriados(Array.isArray(res) ? res : []);
    } catch (err) {
      setFeriadosError(err.message || 'No se pudieron cargar los feriados.');
    }
  };

  useEffect(() => {
    let activo = true;
    peticionApi('/api/v1/do/feriados')
      .then((res) => {
        if (activo) setFeriados(Array.isArray(res) ? res : []);
      })
      .catch((err) => {
        if (activo) setFeriadosError(err.message || 'No se pudieron cargar los feriados.');
      });
    return () => {
      activo = false;
    };
  }, []);

  const agregarFeriado = async (e) => {
    e.preventDefault();
    if (!nuevoFeriadoFecha || !nuevoFeriadoDesc.trim()) {
      setFeriadosError('Ingresa la fecha y descripción del feriado.');
      return;
    }
    setGuardandoFeriado(true);
    setFeriadosError(null);
    try {
      await peticionApi('/api/v1/do/feriados', {
        method: 'POST',
        body: JSON.stringify({
          fecha: nuevoFeriadoFecha,
          descripcion: nuevoFeriadoDesc.trim(),
        }),
      });
      setNuevoFeriadoFecha('');
      setNuevoFeriadoDesc('');
      await cargarFeriados();
    } catch (err) {
      setFeriadosError(err.message || 'No se pudo agregar el feriado.');
    } finally {
      setGuardandoFeriado(false);
    }
  };

  const eliminarFeriado = async (fecha) => {
    setFeriadosError(null);
    try {
      await peticionApi(`/api/v1/do/feriados/${fecha}`, { method: 'DELETE' });
      await cargarFeriados();
    } catch (err) {
      setFeriadosError(err.message || 'No se pudo eliminar el feriado.');
    }
  };

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);
    peticionApi('/api/v1/do/configuracion')
      .then((res) => {
        if (!activo || !res) return;
        setConfig((prev) => ({
          ...prev,
          minutosGracia: Number(res.toleranciaAtrasoMin ?? prev.minutosGracia),
          reglaHorasExtras: res.reglaHorasExtras ?? prev.reglaHorasExtras,
          columnas: parsearColumnasBackend(res.columnasPlantillaNomina || ''),
        }));
      })
      .catch((err) => {
        if (activo) setError(err.message || 'No se pudo cargar la configuración.');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, []);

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

  const guardarCambios = async () => {
    setGuardando(true);
    setError(null);
    setGuardadoOk(false);
    const columnasActivas = config.columnas
      .filter((c) => c.activa)
      .map((c) => c.id)
      .join(',');

    try {
      await peticionApi('/api/v1/do/configuracion', {
        method: 'PUT',
        body: JSON.stringify({
          toleranciaAtrasoMin: Number(config.minutosGracia),
          reglaHorasExtras: config.reglaHorasExtras,
          columnasPlantillaNomina: columnasActivas,
        }),
      });
      setGuardadoOk(true);
      setTimeout(() => setGuardadoOk(false), 3000);
    } catch (err) {
      setError(err.message || 'No se pudo guardar la configuración.');
    } finally {
      setGuardando(false);
    }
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
              disabled={guardando || cargando}
              style={{
                padding: '0.58rem 1.25rem',
                borderRadius: 12,
                border: 'none',
                background: guardando || cargando ? '#94A3B8' : '#233A84',
                color: '#FFFFFF',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: guardando || cargando ? 'not-allowed' : 'pointer',
              }}
            >
              {guardando ? 'Guardando...' : '✓ Guardar cambios'}
            </button>
          </div>
        </div>
        {error && (
          <div
            role="alert"
            style={{
              marginTop: '0.85rem',
              padding: '0.65rem 0.9rem',
              borderRadius: 12,
              background: '#FFF1F2',
              border: '1px solid #FECDD3',
              color: '#9F1239',
              fontSize: '0.78rem',
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}
      </section>

      {cargando ? (
        <section className="bento-card" style={{ textAlign: 'center', color: '#233A84', fontWeight: 700 }}>
          Cargando configuración...
        </section>
      ) : (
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

          {/* Recargos y regla de horas extras */}
          <div>
            <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1rem', fontWeight: 800, color: '#111827' }}>
              Recargos y regla de horas extras
            </h3>

            <div style={{ marginBottom: '0.85rem' }}>
              <label className="cfg-label" htmlFor="cfg-regla-he">
                Regla de contabilización
              </label>
              <input
                id="cfg-regla-he"
                type="text"
                value={config.reglaHorasExtras}
                onChange={(e) => {
                  setConfig({ ...config, reglaHorasExtras: e.target.value });
                  setGuardadoOk(false);
                }}
                className="cfg-input"
              />
            </div>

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
      )}

      {/* TARJETA DE FERIADOS */}
      <section className="bento-card">
        <div style={{ marginBottom: '1rem' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#243385' }}>
            Feriados
          </h3>
          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.77rem', color: '#6B7280' }}>
            Los días registrados como feriado se evalúan con estado <strong>Feriado</strong> cuando no hay marcación.
          </p>
        </div>

        {feriadosError && (
          <div
            role="alert"
            style={{
              marginBottom: '0.85rem',
              padding: '0.65rem 0.9rem',
              borderRadius: 12,
              background: '#FFF1F2',
              border: '1px solid #FECDD3',
              color: '#9F1239',
              fontSize: '0.78rem',
              fontWeight: 600,
            }}
          >
            {feriadosError}
          </div>
        )}

        <form
          onSubmit={agregarFeriado}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginBottom: '1rem', alignItems: 'flex-end' }}
        >
          <div style={{ minWidth: 160 }}>
            <label className="cfg-label" htmlFor="fer-fecha">Fecha</label>
            <input
              id="fer-fecha"
              type="date"
              required
              value={nuevoFeriadoFecha}
              onChange={(e) => setNuevoFeriadoFecha(e.target.value)}
              className="cfg-input"
            />
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label className="cfg-label" htmlFor="fer-desc">Descripción</label>
            <input
              id="fer-desc"
              type="text"
              required
              placeholder="Ej. Independencia de Loja"
              value={nuevoFeriadoDesc}
              onChange={(e) => setNuevoFeriadoDesc(e.target.value)}
              className="cfg-input"
            />
          </div>
          <button
            type="submit"
            disabled={guardandoFeriado}
            style={{
              padding: '0.6rem 1.15rem',
              borderRadius: 12,
              border: 'none',
              background: guardandoFeriado ? '#94A3B8' : '#73BE42',
              color: '#FFFFFF',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: guardandoFeriado ? 'not-allowed' : 'pointer',
            }}
          >
            {guardandoFeriado ? 'Agregando...' : '+ Agregar'}
          </button>
        </form>

        {feriados.length > 0 ? (
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            {feriados.map((f) => (
              <div
                key={f.fecha}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.62rem 0.9rem',
                  borderRadius: 12,
                  border: '1px solid #E5E7EB',
                  background: '#F8FAFC',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#243385' }}>
                    {f.fecha}
                  </span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#1F2937' }}>
                    {f.descripcion}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => eliminarFeriado(f.fecha)}
                  style={{
                    border: '1px solid #FECDD3',
                    background: '#FFF1F2',
                    color: '#B91C1C',
                    borderRadius: 8,
                    padding: '0.3rem 0.65rem',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Eliminar
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#6B7280' }}>
            No hay feriados registrados.
          </p>
        )}
      </section>
    </div>
  );
}