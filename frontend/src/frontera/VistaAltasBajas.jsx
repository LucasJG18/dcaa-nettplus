import { useState, useRef } from 'react';

const AREAS_OPCIONES = ['Instalaciones', 'Soporte', 'Operaciones', 'Ventas', 'Administración'];
const MOTIVOS_BAJA = ['Renuncia voluntaria', 'Fin de contrato', 'Despido intempestivo', 'Abandono de cargo'];
const MOTIVOS_ALTA = ['Nuevo ingreso', 'Reemplazo', 'Ampliación de cobertura', 'Reingreso'];
const STORAGE_KEY_MOVS = 'dcaa_movimientos_personal';

export default function VistaAltasBajas({ onMovimientosActualizados }) {
  const inputFileRef = useRef(null);

  const [movimientos, setMovimientos] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY_MOVS);
      return guardado ? JSON.parse(guardado) : [];
    } catch {
      return [];
    }
  });

  const [cedula, setCedula] = useState('');
  const [tipo, setTipo] = useState('Alta');
  const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [area, setArea] = useState('Soporte');
  const [motivo, setMotivo] = useState(MOTIVOS_ALTA[0]);
  const [mensajeFeedback, setMensajeFeedback] = useState(null);

  const persistirMovimientos = (listaNueva) => {
    setMovimientos(listaNueva);
    localStorage.setItem(STORAGE_KEY_MOVS, JSON.stringify(listaNueva));
    if (onMovimientosActualizados) onMovimientosActualizados(listaNueva);
  };

  const cambiarTipo = (nuevoTipo) => {
    setTipo(nuevoTipo);
    setMotivo(nuevoTipo === 'Alta' ? MOTIVOS_ALTA[0] : MOTIVOS_BAJA[0]);
  };

  const guardarMovimiento = (e) => {
    e.preventDefault();
    if (!cedula.trim() || cedula.trim().length < 10) {
      setMensajeFeedback({ tipo: 'error', texto: 'Ingresa una cédula válida de 10 dígitos.' });
      return;
    }

    const [yyyy, mm, dd] = fecha.split('-');
    const nuevo = {
      id: Date.now(),
      cedula: cedula.trim(),
      fechaCorta: `${dd}/${mm}`,
      fechaCompleta: `${dd}/${mm}/${yyyy}`,
      tipo,
      area,
      motivo,
    };

    const actualizados = [nuevo, ...movimientos];
    persistirMovimientos(actualizados);
    setCedula('');
    setMensajeFeedback({
      tipo: 'ok',
      texto: `Movimiento de ${tipo.toLowerCase()} registrado correctamente para cédula ${nuevo.cedula}.`,
    });
  };

  const limpiarFormulario = () => {
    setCedula('');
    setTipo('Alta');
    setArea('Soporte');
    setMotivo(MOTIVOS_ALTA[0]);
    setMensajeFeedback(null);
  };

  const manejarArchivoHistorico = async (file) => {
    if (!file) return;

    if (file.name.toLowerCase().endsWith('.csv')) {
      const texto = await file.text();
      const lineas = texto
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      const parseados = [];
      for (let i = 1; i < lineas.length; i++) {
        const cols = lineas[i].split(/[,;]/).map((c) => c.replace(/^"|"$/g, '').trim());
        if (cols.length >= 4) {
          const [fRaw, aRaw, tRaw, mRaw] = cols;
          const tipoNorm = tRaw.toLowerCase().includes('baja') ? 'Baja' : 'Alta';
          parseados.push({
            id: Date.now() + i,
            cedula: 'Histórico CSV',
            fechaCorta: fRaw.slice(0, 5),
            fechaCompleta: fRaw,
            tipo: tipoNorm,
            area: aRaw || 'Operaciones',
            motivo: mRaw || (tipoNorm === 'Alta' ? 'Nuevo ingreso' : 'Renuncia'),
          });
        }
      }

      if (parseados.length > 0) {
        persistirMovimientos([...parseados, ...movimientos]);
        setMensajeFeedback({
          tipo: 'ok',
          texto: `Se importaron ${parseados.length} movimientos históricos desde ${file.name}.`,
        });
        return;
      }
    }

    setMensajeFeedback({
      tipo: 'ok',
      texto: `Archivo "${file.name}" recibido en cola para sincronización con backend.`,
    });
  };

  const motivosLista = tipo === 'Alta' ? MOTIVOS_ALTA : MOTIVOS_BAJA;

  return (
    <div className="bento-ab-grid">
      <style>{`
        .bento-ab-grid,
        .bento-ab-grid * {
          box-sizing: border-box;
        }
        .bento-ab-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
          gap: 1.25rem;
          width: 100%;
          align-items: start;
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
        .ab-label {
          display: block;
          font-size: 0.77rem;
          font-weight: 700;
          color: #1F2937;
          margin-bottom: 0.4rem;
        }
        .ab-input {
          width: 100%;
          padding: 0.62rem 0.9rem;
          border-radius: 12px;
          border: 1px solid #D1D5DB;
          background: #FFFFFF;
          font-size: 0.82rem;
          color: #111827;
          outline: none;
        }
        .ab-input:focus {
          border-color: #233A84;
          box-shadow: 0 0 0 3px rgba(35, 58, 132, 0.1);
        }
        .ab-toggle-box {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.35rem;
          padding: 0.25rem;
          border-radius: 12px;
          border: 1px solid #E5E7EB;
          background: #F9FAFB;
        }
        .ab-toggle-btn {
          padding: 0.46rem 0.75rem;
          border-radius: 9px;
          border: 1px solid transparent;
          background: transparent;
          font-size: 0.8rem;
          font-weight: 700;
          color: #6B7280;
          cursor: pointer;
          transition: all 0.14s;
        }
        .ab-toggle-btn.alta-active {
          background: #DCFCE7;
          border-color: #86EFAC;
          color: #15803D;
        }
        .ab-toggle-btn.baja-active {
          background: #FEE2E2;
          border-color: #FCA5A5;
          color: #B91C1C;
        }
        .ab-dropzone {
          border: 1.5px dashed #93C5FD;
          background: #F8FAFC;
          border-radius: 16px;
          padding: 1.4rem 1rem;
          text-align: center;
          cursor: pointer;
          transition: all 0.15s;
        }
        .ab-dropzone:hover {
          background: #EFF6FF;
          border-color: #233A84;
        }
        .ab-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 0.8rem;
        }
        .ab-table thead {
          background: #F3F5F8;
        }
        .ab-table th {
          padding: 0.68rem 0.85rem;
          font-size: 0.68rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.045em;
          color: #6B7280;
        }
        .ab-table td {
          padding: 0.8rem 0.85rem;
          border-bottom: 1px solid #F3F4F6;
          color: #1F2937;
        }
        .ab-table tbody tr:last-child td {
          border-bottom: none;
        }
        @media (max-width: 960px) {
          .bento-ab-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* TARJETA IZQUIERDA: NUEVO MOVIMIENTO */}
      <section className="bento-card bento-card-brand">
        <div style={{ marginBottom: '1.15rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#233A84' }}>
            Nuevo movimiento
          </h2>
          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.78rem', color: '#6B7280' }}>
            Registra un ingreso o una salida de personal
          </p>
        </div>

        <form onSubmit={guardarMovimiento} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <div>
            <label className="ab-label" htmlFor="ab-cedula">
              Colaborador (cédula)
            </label>
            <input
              id="ab-cedula"
              type="text"
              maxLength={10}
              placeholder="Ej. 1108901236"
              value={cedula}
              onChange={(e) => setCedula(e.target.value.replace(/\D/g, ''))}
              className="ab-input"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
            <div>
              <span className="ab-label">Tipo de movimiento</span>
              <div className="ab-toggle-box">
                <button
                  type="button"
                  onClick={() => cambiarTipo('Alta')}
                  className={`ab-toggle-btn ${tipo === 'Alta' ? 'alta-active' : ''}`}
                >
                  Alta
                </button>
                <button
                  type="button"
                  onClick={() => cambiarTipo('Baja')}
                  className={`ab-toggle-btn ${tipo === 'Baja' ? 'baja-active' : ''}`}
                >
                  Baja
                </button>
              </div>
            </div>

            <div>
              <label className="ab-label" htmlFor="ab-fecha">
                Fecha
              </label>
              <input
                id="ab-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="ab-input"
              />
            </div>
          </div>

          <div>
            <label className="ab-label" htmlFor="ab-area">
              Área
            </label>
            <select
              id="ab-area"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="ab-input"
            >
              {AREAS_OPCIONES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="ab-label" htmlFor="ab-motivo">
              Motivo
            </label>
            <select
              id="ab-motivo"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="ab-input"
            >
              {motivosLista.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {mensajeFeedback && (
            <div
              style={{
                padding: '0.6rem 0.85rem',
                borderRadius: 12,
                fontSize: '0.77rem',
                fontWeight: 600,
                background: mensajeFeedback.tipo === 'error' ? '#FEE2E2' : '#DCFCE7',
                color: mensajeFeedback.tipo === 'error' ? '#B91C1C' : '#15803D',
              }}
            >
              {mensajeFeedback.texto}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginTop: '0.35rem' }}>
            <button
              type="submit"
              style={{
                padding: '0.62rem 1.25rem',
                borderRadius: 12,
                border: 'none',
                background: '#233A84',
                color: '#FFFFFF',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              ✓ Guardar movimiento
            </button>
            <button
              type="button"
              onClick={limpiarFormulario}
              style={{
                padding: '0.62rem 1.1rem',
                borderRadius: 12,
                border: '1px solid #D1D5DB',
                background: '#FFFFFF',
                color: '#374151',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      </section>

      {/* TARJETA DERECHA: CARGAR EXCEL HISTÓRICO + ÚLTIMOS MOVIMIENTOS */}
      <section className="bento-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
        <div>
          <h3 style={{ margin: '0 0 0.75rem 0', fontSize: '1.02rem', fontWeight: 800, color: '#233A84' }}>
            Cargar Excel histórico
          </h3>

          <div
            onClick={() => inputFileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              manejarArchivoHistorico(e.dataTransfer.files?.[0]);
            }}
            className="ab-dropzone"
          >
            <input
              ref={inputFileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              style={{ display: 'none' }}
              onChange={(e) => manejarArchivoHistorico(e.target.files?.[0])}
            />
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: '#DBEAFE',
                color: '#233A84',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '0.45rem',
                fontWeight: 800,
              }}
            >
              ↑
            </div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#111827' }}>
              Arrastra el archivo aquí o examina
            </div>
            <div style={{ fontSize: '0.73rem', color: '#6B7280', marginTop: '0.2rem' }}>
              Columnas: fecha, área, tipo, motivo
            </div>
          </div>
        </div>

        <div>
          <h3 style={{ margin: '0 0 0.65rem 0', fontSize: '0.96rem', fontWeight: 800, color: '#111827' }}>
            Últimos movimientos
          </h3>

          {movimientos.length > 0 ? (
            <div style={{ borderRadius: 14, border: '1px solid #EEF2F6', overflowX: 'auto' }}>
              <table className="ab-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo</th>
                    <th>Área</th>
                    <th>Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientos.slice(0, 6).map((mov) => {
                    const esAlta = mov.tipo === 'Alta';
                    return (
                      <tr key={mov.id}>
                        <td style={{ fontWeight: 700 }}>{mov.fechaCorta}</td>
                        <td>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              padding: '0.2rem 0.6rem',
                              borderRadius: 999,
                              fontSize: '0.71rem',
                              fontWeight: 700,
                              background: esAlta ? '#DCFCE7' : '#FEE2E2',
                              color: esAlta ? '#15803D' : '#B91C1C',
                            }}
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: '50%',
                                background: esAlta ? '#16A34A' : '#DC2626',
                              }}
                            />
                            {mov.tipo}
                          </span>
                        </td>
                        <td>{mov.area}</td>
                        <td style={{ color: '#4B5563' }}>{mov.motivo}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div
              style={{
                background: '#F7F8FA',
                borderRadius: 14,
                padding: '1.5rem 1rem',
                textAlign: 'center',
                fontSize: '0.78rem',
                color: '#6B7280',
              }}
            >
              Aún no se han registrado altas ni bajas en esta sesión.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}