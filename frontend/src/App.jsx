import { useEffect, useState } from 'react';
import { peticionApi } from './api';
import './estilos/tokens.css';
import VistaLogin from './frontera/VistaLogin';
import VistaDashboardDiario from './frontera/VistaDashboardDiario';
import VistaCargaReportes from './frontera/VistaCargaReportes';
import VistaHistorialCargas from './frontera/VistaHistorialCargas';
import VistaResumenNomina from './frontera/VistaResumenNomina';
import VistaIndicadoresDO from './frontera/VistaIndicadoresDO';
import VistaDetalleColaborador from './frontera/VistaDetalleColaborador';
import VistaAltasBajas from './frontera/VistaAltasBajas';
import VistaUsuariosDO from './frontera/VistaUsuariosDO';
import VistaConfiguracionDO from './frontera/VistaConfiguracionDO';

const MENU_POR_ROL = {
  RRHH: [
    { id: 'dashboard_diario', label: 'Dashboard diario', seccion: 'Recursos Humanos' },
    { id: 'carga_reportes', label: 'Carga de reportes', seccion: 'Recursos Humanos' },
    { id: 'historial_cargas', label: 'Historial de cargas', seccion: 'Recursos Humanos' },
    { id: 'detalle_colaborador', label: 'Detalle de colaborador', seccion: 'Recursos Humanos' },
  ],
  Contabilidad: [
    { id: 'resumen_nomina', label: 'Resumen de nómina', seccion: 'Contabilidad' },
    { id: 'configuracion_formato', label: 'Configuración · formato', seccion: 'Contabilidad', esAccion: true },
  ],
  DO: [
    { id: 'indicadores_do', label: 'Indicadores', seccion: 'Desarrollo Organizacional', grupo: 'MENÚ' },
    { id: 'altas_bajas', label: 'Altas y bajas', seccion: 'Desarrollo Organizacional', grupo: 'MENÚ' },
    { id: 'usuarios_do', label: 'Usuarios', seccion: 'Desarrollo Organizacional', grupo: 'MENÚ' },
    { id: 'configuracion_do', label: 'Configuración', seccion: 'Desarrollo Organizacional', grupo: 'MENÚ' },
  ],
};

const VISTA_INICIAL_POR_ROL = {
  RRHH: 'dashboard_diario',
  Contabilidad: 'resumen_nomina',
  DO: 'indicadores_do',
};

function IconoMenu({ id }) {
  switch (id) {
    case 'dashboard_diario':
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" rx="2" />
          <rect x="14" y="3" width="7" height="7" rx="2" />
          <rect x="3" y="14" width="7" height="7" rx="2" />
          <rect x="14" y="14" width="7" height="7" rx="2" />
        </svg>
      );
    case 'carga_reportes':
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
      );
    case 'historial_cargas':
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case 'corte_nomina':
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      );
    case 'resumen_nomina':
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      );
    case 'configuracion_formato':
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
        </svg>
      );
    case 'altas_bajas':
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
        </svg>
      );
    case 'usuarios_do':
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      );
    case 'configuracion_do':
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
        </svg>
      );
    case 'detalle_colaborador':
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      );
    default:
      return (
        <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      );
  }
}

export default function App() {
  const [sesion, setSesion] = useState(() => {
    const token = localStorage.getItem('dcaa_token');
    if (!token) return null;
    const rol = localStorage.getItem('dcaa_rol') || 'RRHH';
    const username = localStorage.getItem('dcaa_user') || 'rrhh@nettplus.ec';
    return {
      rol,
      username,
      nombre:
        rol === 'RRHH'
          ? 'Asistente de RR. HH.'
          : rol === 'Contabilidad'
          ? 'Analista Contable'
          : 'Thalia Cordova',
    };
  });

  const [vistaActiva, setVistaActiva] = useState(null);
  const [busquedaGlobal, setBusquedaGlobal] = useState('');
  const [ultimaCarga, setUltimaCarga] = useState(null);
  const [errorUltimaCarga, setErrorUltimaCarga] = useState(null);
  const [historialCargas, setHistorialCargas] = useState([]);
  const [modalColumnasNomina, setModalColumnasNomina] = useState(false);

  useEffect(() => {
    let activo = true;

    if (!sesion) {
      return;
    }

    peticionApi('/api/v1/cargas/historial')
      .then((cargas) => {
        if (!Array.isArray(cargas)) {
          throw new TypeError('La respuesta del historial de cargas no es válida.');
        }
        const ultima = cargas[0];
        let fechaFormateada = null;
        if (ultima?.fecha) {
          const fecha = new Date(`${ultima.fecha}-05:00`);
          if (Number.isNaN(fecha.getTime())) {
            throw new TypeError('La fecha de la última carga no es válida.');
          }
          fechaFormateada = fecha.toLocaleString('es-EC', {
            timeZone: 'America/Guayaquil',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
        }
        if (activo) {
          setHistorialCargas(cargas);
          setUltimaCarga(fechaFormateada);
          setErrorUltimaCarga(null);
        }
      })
      .catch((error) => {
        console.error('No se pudo cargar el historial de cargas:', error);
        if (activo) {
          setHistorialCargas([]);
          setUltimaCarga(null);
          setErrorUltimaCarga(error.message || 'Error al cargar el historial.');
        }
      });

    return () => {
      activo = false;
    };
  }, [sesion]);

  const ahora = new Date();
  const corteInicia =
    ahora.getDate() <= 20
      ? new Date(ahora.getFullYear(), ahora.getMonth() - 1, 21)
      : new Date(ahora.getFullYear(), ahora.getMonth(), 21);
  const corteFin =
    ahora.getDate() <= 20
      ? new Date(ahora.getFullYear(), ahora.getMonth(), 20)
      : new Date(ahora.getFullYear(), ahora.getMonth() + 1, 20);
  const diasRestantes = Math.max(
    0,
    Math.ceil((corteFin.setHours(23, 59, 59, 999) - ahora.getTime()) / 86400000)
  );
  const rangoCorte = `${String(corteInicia.getDate()).padStart(2, '0')}/${String(corteInicia.getMonth() + 1).padStart(2, '0')} – ${String(corteFin.getDate()).padStart(2, '0')}/${String(corteFin.getMonth() + 1).padStart(2, '0')}/${corteFin.getFullYear()}`;

  function manejarLoginExitoso(usuario) {
    setSesion(usuario);
    const opciones = MENU_POR_ROL[usuario.rol] || [];
    setVistaActiva(VISTA_INICIAL_POR_ROL[usuario.rol] || opciones[0]?.id || null);
  }

  function manejarCargaCompletada(nuevoLote) {
    setUltimaCarga(nuevoLote.fechaHora);
    setErrorUltimaCarga(null);
    setHistorialCargas((prev) => [
      {
        ...nuevoLote,
        responsable: sesion?.nombre || sesion?.username || 'RRHH',
      },
      ...prev,
    ]);
  }

  function cerrarSesion() {
    localStorage.clear();
    setSesion(null);
    setVistaActiva(null);
    setBusquedaGlobal('');
    setUltimaCarga(null);
    setErrorUltimaCarga(null);
    setHistorialCargas([]);
  }

  if (!sesion) {
    return <VistaLogin onLoginExitoso={manejarLoginExitoso} />;
  }

  const menuActual = MENU_POR_ROL[sesion.rol] || [];
  const idVistaActual = vistaActiva || VISTA_INICIAL_POR_ROL[sesion.rol] || menuActual[0]?.id;
  const itemActivo = menuActual.find((m) => m.id === idVistaActual) || menuActual[0];

  const iniciales = (sesion.nombre || sesion.username || 'NP')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div className="bento-shell">
      <style>{`
        html, body, #root {
          margin: 0;
          padding: 0;
          min-height: 100vh;
          background: #243385;
        }
        .bento-shell,
        .bento-shell * {
          box-sizing: border-box;
        }
        /* MARCO EXTERIOR CONTINUO CON PRESENCIA DE LOS COLORES NETTPLUS */
        .bento-shell {
          display: flex;
          min-height: 100vh;
          width: 100%;
          overflow-x: hidden;
          padding: 12px 12px 12px 0;
          background: #243385;
          color: #0F172A;
          font-family: var(--font-sans, 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
        }
        /* BARRA LATERAL INTEGRADA AL MARCO */
        .bento-sidebar {
          width: 252px;
          flex-shrink: 0;
          padding: 0.65rem 1.05rem 0.45rem 1.15rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          background: #243385;
          color: #FFFFFF;
        }
        /* LOGO CENTRADO DE EXTREMO A EXTREMO DENTRO DE LOS MÁRGENES */
        .bento-brand-card {
          width: 100%;
          background: #FFFFFF;
          border-radius: 16px;
          padding: 0.72rem 1rem;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
          box-shadow: 0 6px 16px rgba(10, 18, 45, 0.2);
        }
        .bento-brand-card::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          height: 3.5px;
          background: linear-gradient(90deg, #233A84 0%, #73B542 65%, #FDEA18 100%);
        }
        .bento-role-pill {
          margin-top: 0.65rem;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          padding: 0.42rem 0.75rem;
          border-radius: 12px;
          background: rgba(15, 23, 42, 0.24);
          border: 1px solid rgba(255, 255, 255, 0.14);
          font-size: 0.73rem;
          font-weight: 600;
          color: rgba(255, 255, 255, 0.94);
        }
        .bento-nav-item {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          padding: 0.76rem 0.95rem;
          border-radius: 13px;
          border: 1px solid transparent;
          background: transparent;
          color: rgba(255, 255, 255, 0.82);
          font-size: 0.85rem;
          font-weight: 500;
          cursor: pointer;
          text-align: left;
          transition: all 0.16s ease;
        }
        .bento-nav-item:hover {
          color: #FFFFFF;
          background: rgba(255, 255, 255, 0.11);
        }
        .bento-nav-item.active {
          background: #FFFFFF;
          color: #243385;
          border-left: 4px solid #73BE42;
          border-radius: 6px;
          font-weight: 700;
          box-shadow: none;
        }
        .bento-nav-item.active svg {
          color: #233A84;
        }
        /* LIENZO INTERNO REDONDEADO */
        .bento-content-wrap {
          flex: 1;
          min-width: 0;
          background: #F5F7FB;
          border-radius: 18px;
          padding: 1.5rem 1.85rem 2rem 1.85rem;
          display: flex;
          flex-direction: column;
          box-shadow: none;
        }
        .bento-header {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          margin-bottom: 1.35rem;
        }
        .bento-page-title {
          font-size: 1.65rem;
          font-weight: 800;
          color: #243385;
          margin: 0;
          letter-spacing: -0.025em;
        }
        .bento-header-actions {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .bento-pill-search {
          position: relative;
          width: 270px;
          max-width: 100%;
        }
        .bento-pill-search input {
          width: 100%;
          padding: 0.58rem 1rem 0.58rem 2.45rem;
          border-radius: 999px;
          border: 1px solid rgba(15, 23, 42, 0.08);
          background: #FFFFFF;
          font-size: 0.81rem;
          color: #111827;
          outline: none;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.02);
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .bento-pill-search input::placeholder {
          color: #9CA3AF;
        }
        .bento-pill-search input:focus {
          border-color: #233A84;
          box-shadow: 0 0 0 3px rgba(35, 58, 132, 0.1);
        }
        .bento-pill-cta {
          padding: 0.58rem 1.15rem;
          border-radius: 999px;
          border: none;
          background: #73B542;
          color: #FFFFFF;
          font-size: 0.81rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          box-shadow: 0 3px 10px rgba(115, 181, 66, 0.3);
          transition: background-color 0.15s;
        }
        .bento-pill-cta:hover {
          background: #5E9A32;
        }
        .bento-status-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.54rem 0.9rem;
          border-radius: 999px;
          background: #FFFFFF;
          border: 1px solid rgba(15, 23, 42, 0.07);
          font-size: 0.76rem;
          font-weight: 600;
          color: #374151;
        }
        .bento-user-pill {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.6rem;
          padding: 0.65rem 0.75rem;
          border-radius: 16px;
          background: rgba(15, 23, 42, 0.28);
          border: 1px solid rgba(255, 255, 255, 0.16);
        }
        @media (max-width: 900px) {
          .bento-shell {
            flex-direction: column;
            padding: 0 10px 10px 10px;
          }
          .bento-sidebar {
            width: 100%;
            padding: 1rem 0.25rem;
          }
          .bento-content-wrap {
            border-radius: 22px;
            padding: 1.25rem;
          }
        }
      `}</style>

      {/* SIDEBAR CORPORATIVO NETTPLUS */}
      <aside className="bento-sidebar">
        <div>
          <div style={{ marginBottom: '1.5rem' }}>
            <div className="bento-brand-card">
              <img
                src="/logo-nettplus.png"
                alt="Nettplus"
                style={{ height: 34, width: 'auto', maxWidth: '100%', objectFit: 'contain', display: 'block' }}
              />
            </div>

            <div className="bento-role-pill">
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#73B542',
                  boxShadow: '0 0 0 2px rgba(115, 181, 66, 0.28)',
                }}
              />
              <span>DCAA · Rol {sesion.rol}</span>
            </div>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
            {menuActual.map((item, idx) => {
              const activo = !item.esAccion && item.id === idVistaActual;
              const mostrarSeparador =
                item.grupo === 'SOLO LECTURA' &&
                (idx === 0 || menuActual[idx - 1]?.grupo !== 'SOLO LECTURA');

              return (
                <div key={item.id}>
                  {mostrarSeparador && (
                    <div
                      style={{
                        margin: '0.85rem 0 0.4rem 0.65rem',
                        paddingTop: '0.7rem',
                        borderTop: '1px solid rgba(255, 255, 255, 0.14)',
                        fontSize: '0.66rem',
                        fontWeight: 700,
                        letterSpacing: '0.07em',
                        color: 'rgba(255, 255, 255, 0.55)',
                      }}
                    >
                      SOLO LECTURA
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (item.esAccion) {
                        setModalColumnasNomina(true);
                      } else {
                        setVistaActiva(item.id);
                      }
                    }}
                    className={`bento-nav-item ${activo ? 'active' : ''}`}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.7rem' }}>
                      <IconoMenu id={item.id} />
                      <span>{item.label}</span>
                    </span>
                    {activo && (
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: '#73B542',
                          flexShrink: 0,
                        }}
                      />
                    )}
                  </button>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Perfil inferior */}
        <div className="bento-user-pill">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: '#73B542',
                color: '#FFFFFF',
                fontSize: '0.76rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {iniciales}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.79rem',
                  fontWeight: 700,
                  color: '#FFFFFF',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {sesion.nombre || sesion.username}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.75)' }}>
                {itemActivo?.seccion}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={cerrarSesion}
            title="Cerrar sesión"
            style={{
              width: 30,
              height: 30,
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(255, 255, 255, 0.16)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </aside>

      {/* LIENZO INTERNO REDONDEADO */}
      <div className="bento-content-wrap">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            marginBottom: '0.8rem',
            padding: '0.45rem 0.75rem',
            border: '1px solid #E2E8F0',
            borderRadius: 8,
            background: '#FFFFFF',
            color: '#0F172A',
            fontSize: '0.74rem',
            fontWeight: 600,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              color: '#243385',
              borderRight: '1px solid #E2E8F0',
              paddingRight: '0.65rem',
              fontWeight: 800,
            }}
          >
            Corte 21-20
          </span>
          <span>{rangoCorte}</span>
          <span style={{ color: diasRestantes <= 3 ? '#B91C1C' : '#64748B' }}>
            Cierre en {diasRestantes} {diasRestantes === 1 ? 'día' : 'días'}
          </span>
          <span style={{ color: '#64748B' }}>
            {errorUltimaCarga
              ? 'Última carga: no disponible'
              : `Última carga: ${ultimaCarga || 'Sin carga registrada'}`}
          </span>
        </div>
        <header className="bento-header">
          <div>
            <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#6B7280', marginBottom: '0.15rem' }}>
              {itemActivo?.seccion}
            </div>
            <h1 className="bento-page-title">{itemActivo?.label}</h1>
          </div>

          <div className="bento-header-actions">
            {(sesion.rol === 'RRHH' || sesion.rol === 'Contabilidad') && (
              <div className="bento-pill-search">
                <span
                  style={{
                    position: 'absolute',
                    left: '0.9rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: '#9CA3AF',
                    display: 'flex',
                    pointerEvents: 'none',
                  }}
                >
                  <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                    <circle cx="11" cy="11" r="8" />
                    <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
                  </svg>
                </span>
                <input
                  type="text"
                  value={busquedaGlobal}
                  onChange={(e) => setBusquedaGlobal(e.target.value)}
                  placeholder="Buscar colaborador o cédula..."
                />
              </div>
            )}

            <div className="bento-status-pill">
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: errorUltimaCarga ? '#DC2626' : ultimaCarga ? '#73B542' : '#FDEA18',
                  boxShadow: errorUltimaCarga
                    ? '0 0 0 2px rgba(220, 38, 38, 0.2)'
                    : ultimaCarga
                    ? 'none'
                    : '0 0 0 2px rgba(234, 179, 8, 0.25)',
                }}
              />
              <span>
                {errorUltimaCarga
                  ? 'Error al consultar cargas'
                  : ultimaCarga
                  ? `Última carga: ${ultimaCarga}`
                  : 'Sin carga activa'}
              </span>
            </div>

            {sesion.rol === 'RRHH' && idVistaActual !== 'carga_reportes' && (
              <button
                type="button"
                onClick={() => setVistaActiva('carga_reportes')}
                className="bento-pill-cta"
              >
                <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                <span>Cargar reportes</span>
              </button>
            )}
          </div>
        </header>

        <main style={{ flex: 1 }}>
          {idVistaActual === 'dashboard_diario' && (
            <VistaDashboardDiario
              datos={null}
              busquedaGlobal={busquedaGlobal}
              onIrACargaReportes={
                sesion.rol === 'RRHH' ? () => setVistaActiva('carga_reportes') : null
              }
            />
          )}

          {idVistaActual === 'carga_reportes' && (
            <VistaCargaReportes
              onCargaCompletada={manejarCargaCompletada}
              onIrADashboard={() => setVistaActiva('dashboard_diario')}
            />
          )}

          {idVistaActual === 'historial_cargas' && (
            <VistaHistorialCargas
              cargas={historialCargas}
              busquedaGlobal={busquedaGlobal}
              onIrACargaReportes={
                sesion.rol === 'RRHH' ? () => setVistaActiva('carga_reportes') : null
              }
            />
          )}

          {idVistaActual === 'detalle_colaborador' && (
            <VistaDetalleColaborador
              colaboradores={[]}
              busquedaGlobal={busquedaGlobal}
              onVolverADashboard={() => setVistaActiva('dashboard_diario')}
              onIrACargaReportes={
                sesion.rol === 'RRHH' ? () => setVistaActiva('carga_reportes') : null
              }
            />
          )}

          {idVistaActual === 'resumen_nomina' && (
            <VistaResumenNomina
              datos={null}
              busquedaGlobal={busquedaGlobal}
              modalColumnasAbierto={modalColumnasNomina}
              onCambiarModalColumnas={setModalColumnasNomina}
            />
          )}

          {idVistaActual === 'indicadores_do' && (
            <VistaIndicadoresDO datos={null} />
          )}

          {idVistaActual === 'altas_bajas' && (
            <VistaAltasBajas />
          )}

          {idVistaActual === 'usuarios_do' && (
            <VistaUsuariosDO usuarioActivo={sesion} />
          )}

          {idVistaActual === 'configuracion_do' && (
            <VistaConfiguracionDO />
          )}
        </main>
      </div>
    </div>
  );
}