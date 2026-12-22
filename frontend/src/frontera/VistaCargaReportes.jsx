import { useState, useRef } from 'react';
import { peticionApi, descargarBlobApi } from '../api';

const SLOTS_REPORTE = [
  {
    id: 'marcaciones',
    titulo: 'Marcaciones',
    ejemplo: 'marcaciones_oct.xlsx',
    obligatorio: true,
  },
  {
    id: 'permisos',
    titulo: 'Permisos y ausencias',
    ejemplo: 'permisos_oct.xlsx',
    obligatorio: false,
  },
  {
    id: 'horas_extras',
    titulo: 'Horas extras',
    ejemplo: 'extras_oct.xlsx',
    obligatorio: false,
  },
  {
    id: 'vacaciones',
    titulo: 'Vacaciones',
    ejemplo: 'vacaciones_oct.xlsx',
    obligatorio: false,
  },
  {
    id: 'turnos',
    titulo: 'Turnos y horarios',
    ejemplo: 'turnos_oct.xlsx',
    obligatorio: true,
  },
];

function formatearTamano(bytes) {
  if (!bytes) return '0 KB';
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb} KB`;
}
async function llamarImportacion(ruta, file) {
  const fd = new FormData();
  fd.append('archivo', file);
  try {
    return await peticionApi(ruta, { method: 'POST', body: fd });
  } catch (err) {
    const msg = err.message || 'No se pudo procesar el archivo.';
    throw new Error(err.status === 401 ? `${msg}. Vuelve a iniciar sesión.` : msg);
  }
}


export default function VistaCargaReportes({ onCargaCompletada, onIrADashboard }) {
  const [archivos, setArchivos] = useState({});
  const [pasoActual, setPasoActual] = useState(1); // 1: Seleccionar, 2: Validar, 3: Procesar
  const [procesando, setProcesando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [mensajeError, setMensajeError] = useState(null);

  const inputRefs = useRef({});

  const totalSeleccionados = Object.keys(archivos).length;

  const manejarSeleccionArchivo = (slotId, fileList) => {
    const file = fileList?.[0];
    if (!file) return;

    const esExcelValido = /\.(xlsx|xls)$/i.test(file.name);

    setArchivos((prev) => ({
      ...prev,
      [slotId]: {
        file,
        nombre: file.name,
        tamano: formatearTamano(file.size),
        valido: esExcelValido,
      },
    }));

    setMensajeError(null);
    setResultado(null);
    setPasoActual(1);
  };

  const manejarDrop = (e, slotId) => {
    e.preventDefault();
    if (procesando) return;
    manejarSeleccionArchivo(slotId, e.dataTransfer.files);
  };

  const quitarArchivo = (e, slotId) => {
    e.stopPropagation();
    setArchivos((prev) => {
      const copia = { ...prev };
      delete copia[slotId];
      return copia;
    });
    if (inputRefs.current[slotId]) {
      inputRefs.current[slotId].value = '';
    }
    setResultado(null);
    setPasoActual(1);
  };

  const limpiarTodo = () => {
    setArchivos({});
    Object.values(inputRefs.current).forEach((input) => {
      if (input) input.value = '';
    });
    setResultado(null);
    setMensajeError(null);
    setPasoActual(1);
  };

  const ejecutarValidacionYCarga = async () => {
    if (totalSeleccionados === 0) {
      setMensajeError('Selecciona al menos un reporte Excel de Z-BioTime antes de validar.');
      return;
    }

    setMensajeError(null);
    setProcesando(true);
    setPasoActual(2); // Paso 2: Validar estructura

    const formatoFecha = () =>
      new Date().toLocaleString('es-EC', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      });

    const lista = Object.values(archivos);
    const invalidos = lista.filter((a) => !a.valido);

    if (invalidos.length > 0) {
      setProcesando(false);
      setResultado({
        fechaHora: formatoFecha(),
        registrosProcesados: 0,
        erroresEstructura: invalidos.length,
        idsDesconocidos: 0,
        estado: 'Rechazado',
        detalleError: `Formato inválido en: ${invalidos.map((i) => i.nombre).join(', ')}. Solo se admiten archivos .xlsx.`,
      });
      return;
    }

    const fallos = [];
    const aceptados = [];
    let erroresFilas = 0;
    let idsDesconocidos = 0;

    // Paso 2: vista previa real en el backend (no guarda nada)
    for (const a of lista) {
      try {
        const prev = await llamarImportacion('/api/v1/imports/preview', a.file);
        const errsPrev = Array.isArray(prev?.errores)
          ? prev.errores.length
          : Number(prev?.resumen?.errores || 0);
        erroresFilas += errsPrev;
        idsDesconocidos += Number(prev?.resumen?.ids_desconocidos || 0);
        aceptados.push(a);
      } catch (e) {
        fallos.push(`${a.nombre}: ${e.message}`);
      }
    }

    // Paso 3: confirmar y guardar
    setPasoActual(3);
    let registrosProcesados = 0;
    for (const a of aceptados) {
      try {
        const conf = await llamarImportacion('/api/v1/imports/confirm', a.file);
        registrosProcesados += Number(conf?.registrosProcesados ?? conf?.procesados ?? 0);
      } catch (e) {
        fallos.push(`${a.nombre}: ${e.message}`);
      }
    }

    if (aceptados.length > 0 && idsDesconocidos === 0) {
      try {
        const empleados = await peticionApi('/api/v1/employees');
        if (Array.isArray(empleados)) {
          idsDesconocidos = empleados.filter((e) => e.estado === 'PendienteAlta').length;
        }
      } catch {
        // Ignorar si no se pudo consultar pendientes
      }
    }

    const nuevoResultado = {
      id: Date.now(),
      fechaHora: formatoFecha(),
      archivosCargados: aceptados.map((a) => a.nombre),
      cantidadArchivos: aceptados.length,
      registrosProcesados,
      erroresEstructura: fallos.length + erroresFilas,
      idsDesconocidos,
      estado: registrosProcesados > 0 ? 'Procesado' : 'Rechazado',
      detalleError: fallos.length ? fallos.join(' | ') : undefined,
    };

    setProcesando(false);
    setResultado(nuevoResultado);

    if (onCargaCompletada) {
      onCargaCompletada(nuevoResultado);
    }
  };

  return (
    <div className="bento-cr-wrap">
      <style>{`
        .bento-cr-wrap,
        .bento-cr-wrap * {
          box-sizing: border-box;
        }
        .bento-cr-wrap {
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
        /* STEPPER DE 3 PASOS */
        .cr-stepper {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.75rem;
          margin-bottom: 1.35rem;
          padding-bottom: 1.15rem;
          border-bottom: 1px solid #F3F4F6;
        }
        .cr-step {
          display: inline-flex;
          align-items: center;
          gap: 0.55rem;
          font-size: 0.82rem;
          font-weight: 600;
          color: #9CA3AF;
        }
        .cr-step.active {
          color: #233A84;
          font-weight: 700;
        }
        .cr-step.done {
          color: #111827;
          font-weight: 700;
        }
        .cr-step-circle {
          width: 26px;
          height: 26px;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 0.75rem;
          font-weight: 800;
          border: 1.5px solid #D1D5DB;
          color: #6B7280;
          background: #FFFFFF;
        }
        .cr-step.active .cr-step-circle {
          background: #233A84;
          border-color: #233A84;
          color: #FFFFFF;
        }
        .cr-step.done .cr-step-circle {
          background: #73B542;
          border-color: #73B542;
          color: #FFFFFF;
        }
        .cr-step-line {
          width: 42px;
          height: 2px;
          background: #E5E7EB;
          border-radius: 999px;
        }
        .cr-step-line.filled {
          background: #73B542;
        }
        /* GRID DE 5 REPORTES Z-BIOTIME */
        .cr-slots-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 0.85rem;
          margin-bottom: 1.35rem;
        }
        .cr-slot-card {
          background: #F8FAFC;
          border: 1.5px dashed #CBD5E1;
          border-radius: 16px;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-height: 148px;
          cursor: pointer;
          transition: all 0.16s ease;
          position: relative;
        }
        .cr-slot-card:hover {
          border-color: #233A84;
          background: #FFFFFF;
          box-shadow: 0 4px 14px rgba(35, 58, 132, 0.06);
        }
        .cr-slot-card.loaded {
          background: #FFFFFF;
          border-style: solid;
          border-color: rgba(115, 181, 66, 0.45);
          box-shadow: 0 3px 10px rgba(15, 23, 42, 0.03);
        }
        .cr-slot-card.invalid {
          background: #FFF1F2;
          border-style: solid;
          border-color: #FDA4AF;
        }
        .cr-slot-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.4rem;
          margin-bottom: 0.75rem;
        }
        .cr-file-icon {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          background: #EFF6FF;
          color: #233A84;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .cr-slot-card.loaded .cr-file-icon {
          background: #DCFCE7;
          color: #15803D;
        }
        .cr-badge-ok {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.2rem 0.55rem;
          border-radius: 999px;
          background: #DCFCE7;
          color: #15803D;
          font-size: 0.69rem;
          font-weight: 700;
        }
        .cr-badge-pending {
          padding: 0.2rem 0.55rem;
          border-radius: 999px;
          background: #EEF2F6;
          color: #6B7280;
          font-size: 0.68rem;
          font-weight: 600;
        }
        .cr-progress-bar {
          width: 100%;
          height: 5px;
          border-radius: 999px;
          background: #E5E7EB;
          overflow: hidden;
          margin: 0.55rem 0 0.4rem 0;
        }
        .cr-progress-bar > div {
          height: 100%;
          background: #73B542;
          border-radius: 999px;
        }
        /* BARRA DE ACCIONES */
        .cr-actions-bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
        }
        .cr-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.65rem 1.3rem;
          border-radius: 999px;
          border: none;
          background: #233A84;
          color: #FFFFFF;
          font-size: 0.83rem;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 3px 10px rgba(35, 58, 132, 0.2);
          transition: background-color 0.15s;
        }
        .cr-btn-primary:hover:not(:disabled) {
          background: #192B63;
        }
        .cr-btn-primary:disabled {
          background: #94A3B8;
          box-shadow: none;
          cursor: not-allowed;
        }
        .cr-btn-secondary {
          padding: 0.62rem 1.15rem;
          border-radius: 999px;
          border: 1px solid #D1D5DB;
          background: #FFFFFF;
          color: #374151;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s;
        }
        .cr-btn-secondary:hover:not(:disabled) {
          border-color: #233A84;
          color: #233A84;
        }
        .cr-btn-secondary:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        /* TARJETAS DE RESULTADO CON BORDE IZQUIERDO DE COLOR */
        .cr-results-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1rem;
          margin-bottom: 1rem;
        }
        .cr-res-tile {
          background: #F8FAFC;
          border: 1px solid #E5E7EB;
          border-radius: 16px;
          padding: 1.1rem 1.2rem;
          display: flex;
          align-items: center;
          gap: 1rem;
          position: relative;
          overflow: hidden;
        }
        .cr-res-tile::before {
          content: '';
          position: absolute;
          left: 0;
          top: 12%;
          bottom: 12%;
          width: 4px;
          border-radius: 0 4px 4px 0;
        }
        .cr-res-blue::before {
          background: #233A84;
        }
        .cr-res-green::before {
          background: #73B542;
        }
        .cr-res-yellow::before {
          background: #FDEA18;
        }
        .cr-res-icon {
          width: 40px;
          height: 40px;
          border-radius: 11px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .cr-info-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 0.75rem;
          padding: 0.8rem 1rem;
          border-radius: 12px;
          background: #EFF6FF;
          border: 1px solid #DBEAFE;
          color: #1E3A8A;
          font-size: 0.79rem;
          font-weight: 500;
        }
        @media (max-width: 1220px) {
          .cr-slots-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
        @media (max-width: 780px) {
          .cr-slots-grid,
          .cr-results-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* TARJETA 1: SELECCIÓN Y VALIDACIÓN DE REPORTES */}
      <section className="bento-card bento-card-brand">
        <div style={{ marginBottom: '1.15rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700, color: '#233A84' }}>
            Lote de reportes Z-BioTime
          </h2>
          <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: '#6B7280' }}>
            Sube los reportes Excel exportados del biométrico. El sistema valida las columnas antes de procesar.
          </p>
        </div>

        {/* STEPPER REACTIVO DE 3 PASOS */}
        <div className="cr-stepper" aria-label="Progreso de carga">
          <div className={`cr-step ${totalSeleccionados > 0 ? 'done' : 'active'}`}>
            <span className="cr-step-circle">
              {totalSeleccionados > 0 ? '✓' : '1'}
            </span>
            <span>Seleccionar archivos ({totalSeleccionados}/5)</span>
          </div>

          <div className={`cr-step-line ${pasoActual >= 2 ? 'filled' : ''}`} />

          <div
            className={`cr-step ${pasoActual === 2 ? 'active' : pasoActual > 2 ? 'done' : ''
              }`}
          >
            <span className="cr-step-circle">{pasoActual > 2 ? '✓' : '2'}</span>
            <span>Validar estructura</span>
          </div>

          <div className={`cr-step-line ${resultado?.estado === 'Procesado' ? 'filled' : ''}`} />

          <div
            className={`cr-step ${resultado?.estado === 'Procesado'
              ? 'done'
              : pasoActual === 3
                ? 'active'
                : ''
              }`}
          >
            <span className="cr-step-circle">
              {resultado?.estado === 'Procesado' ? '✓' : '3'}
            </span>
            <span>Procesar y guardar</span>
          </div>
        </div>

        {/* 5 TARJETAS DE CARGA */}
        <div className="cr-slots-grid">
          {SLOTS_REPORTE.map((slot) => {
            const item = archivos[slot.id];
            const cargado = Boolean(item);
            const invalido = cargado && !item.valido;

            return (
              <div
                key={slot.id}
                role="button"
                tabIndex={0}
                onClick={() => inputRefs.current[slot.id]?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    inputRefs.current[slot.id]?.click();
                  }
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => manejarDrop(e, slot.id)}
                className={`cr-slot-card ${cargado ? (invalido ? 'invalid' : 'loaded') : ''}`}
              >
                <input
                  ref={(el) => {
                    inputRefs.current[slot.id] = el;
                  }}
                  type="file"
                  accept=".xlsx,.xls"
                  style={{ display: 'none' }}
                  onChange={(e) => manejarSeleccionArchivo(slot.id, e.target.files)}
                />

                <div>
                  <div className="cr-slot-top">
                    <span className="cr-file-icon">
                      <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.1" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </span>

                    {cargado ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <span
                          className="cr-badge-ok"
                          style={
                            invalido
                              ? { background: '#FEE2E2', color: '#B91C1C' }
                              : undefined
                          }
                        >
                          ● {invalido ? 'Inválido' : 'Cargado'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => quitarArchivo(e, slot.id)}
                          title="Quitar archivo"
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: '#6B7280',
                            cursor: 'pointer',
                            fontSize: '0.95rem',
                            lineHeight: 1,
                            padding: '0 2px',
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ) : (
                      <span className="cr-badge-pending">
                        {slot.obligatorio ? 'Requerido' : 'Opcional'}
                      </span>
                    )}
                  </div>

                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#111827' }}>
                    {slot.titulo}
                  </div>
                  <div
                    style={{
                      fontSize: '0.73rem',
                      color: cargado ? '#374151' : '#9CA3AF',
                      marginTop: '0.2rem',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={cargado ? item.nombre : `Ej. ${slot.ejemplo}`}
                  >
                    {cargado ? item.nombre : 'Haz clic o arrastra .xlsx'}
                  </div>
                </div>

                {cargado ? (
                  <div>
                    <div className="cr-progress-bar">
                      <div style={{ width: '100%', background: invalido ? '#E11D48' : '#73B542' }} />
                    </div>
                    <div style={{ fontSize: '0.69rem', fontWeight: 600, color: '#6B7280' }}>
                      {item.tamano} · 100 %
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.69rem', color: '#9CA3AF', marginTop: '0.75rem' }}>
                    Ej. {slot.ejemplo}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* ALERTA DE VALIDACIÓN SI FALTA ALGO */}
        {mensajeError && (
          <div
            role="alert"
            style={{
              marginBottom: '1rem',
              padding: '0.72rem 1rem',
              borderRadius: 12,
              background: '#FEFCE8',
              border: '1px solid #FDE047',
              borderLeft: '4px solid #FDEA18',
              fontSize: '0.79rem',
              fontWeight: 600,
              color: '#713F12',
            }}
          >
            {mensajeError}
          </div>
        )}

        {/* BOTONES DE ACCIÓN */}
        <div className="cr-actions-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={ejecutarValidacionYCarga}
              disabled={procesando || totalSeleccionados === 0}
              className="cr-btn-primary"
            >
              <span>{procesando ? 'Validando lote...' : '✓ Validar y cargar'}</span>
            </button>

            <button
              type="button"
              onClick={limpiarTodo}
              disabled={procesando || totalSeleccionados === 0}
              className="cr-btn-secondary"
            >
              Limpiar
            </button>
          </div>

          <span style={{ fontSize: '0.75rem', color: '#6B7280', fontWeight: 500 }}>
            Formatos permitidos: <strong>.xlsx</strong>, <strong>.xls</strong>
          </span>
        </div>

        {/* PLANTILLAS DESCARGABLES Y AYUDA */}
        <div
          style={{
            marginTop: '1rem',
            paddingTop: '0.9rem',
            borderTop: '1px solid #F3F4F6',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.65rem',
          }}
        >
          <div style={{ fontSize: '0.73rem', color: '#6B7280', lineHeight: 1.45 }}>
            <strong>Turnos:</strong> ID del Empleado, Nombres, Fecha, CodigoTurno, HoraEntrada, HoraSalida, CruzaMedianoche, EsCambioAprobado.{' '}
            <strong>Vacaciones:</strong> ID del Empleado, Nombres, Departamento, Hora Entrada, Hora Salida, Motivo de Aprobación, Código de pago, Estado de aprobación.
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() =>
                descargarBlobApi('/api/v1/templates/turnos', 'plantilla_turnos.xlsx').catch((err) =>
                  setMensajeError(err.message || 'No se pudo descargar la plantilla de Turnos.')
                )
              }
              className="cr-btn-secondary"
              style={{ padding: '0.45rem 0.9rem', fontSize: '0.75rem' }}
            >
              ↓ Descargar plantilla de Turnos
            </button>
            <button
              type="button"
              onClick={() =>
                descargarBlobApi('/api/v1/templates/vacaciones', 'plantilla_vacaciones.xlsx').catch((err) =>
                  setMensajeError(err.message || 'No se pudo descargar la plantilla de Vacaciones.')
                )
              }
              className="cr-btn-secondary"
              style={{ padding: '0.45rem 0.9rem', fontSize: '0.75rem' }}
            >
              ↓ Descargar plantilla de Vacaciones
            </button>
          </div>
        </div>
      </section>

      {/* TARJETA 2: RESULTADO DE LA CARGA */}
      <section className="bento-card">
        <div style={{ marginBottom: '1.1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#233A84' }}>
            Resultado de la carga
          </h2>
          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.79rem', color: '#6B7280' }}>
            {resultado
              ? `Validación completada el ${resultado.fechaHora}`
              : 'Selecciona los archivos y pulsa "Validar y cargar" para ver el resumen del procesamiento.'}
          </p>
        </div>

        {resultado?.detalleError && (
          <div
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
            {resultado.detalleError}
          </div>
        )}

        <div className="cr-results-grid">
          {/* 1. Registros procesados */}
          <div className="cr-res-tile cr-res-blue">
            <span className="cr-res-icon" style={{ background: '#EFF6FF', color: '#233A84' }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </span>
            <div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#111827', lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>
                {resultado ? resultado.registrosProcesados.toLocaleString('es-EC') : '0'}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#6B7280', marginTop: '0.25rem', fontWeight: 500 }}>
                Registros procesados
              </div>
            </div>
          </div>

          {/* 2. Errores de estructura */}
          <div className="cr-res-tile cr-res-green">
            <span className="cr-res-icon" style={{ background: '#DCFCE7', color: '#15803D' }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </span>
            <div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#111827', lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>
                {resultado ? resultado.erroresEstructura : '0'}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#6B7280', marginTop: '0.25rem', fontWeight: 500 }}>
                Errores de estructura
              </div>
            </div>
          </div>

          {/* 3. IDs desconocidos (Pendientes de alta en DO) */}
          <div className="cr-res-tile cr-res-yellow">
            <span className="cr-res-icon" style={{ background: '#FEF9C3', color: '#A16207' }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
              </svg>
            </span>
            <div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#111827', lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>
                {resultado ? resultado.idsDesconocidos : '0'}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#6B7280', marginTop: '0.25rem', fontWeight: 500 }}>
                IDs desconocidos (pendientes de alta)
              </div>
            </div>
          </div>
        </div>

        {/* BANNER DE IDEMPOTENCIA */}
        <div className="cr-info-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 100 20 10 10 0 000-20z" />
            </svg>
            <span>
              Si cargas fechas ya procesadas, el sistema reemplaza los datos previos sin duplicar.
            </span>
          </div>

          {resultado?.estado === 'Procesado' && onIrADashboard && (
            <button
              type="button"
              onClick={onIrADashboard}
              style={{
                padding: '0.4rem 0.9rem',
                borderRadius: 999,
                border: 'none',
                background: '#73B542',
                color: '#FFFFFF',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Ver en Dashboard diario →
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
