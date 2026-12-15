import { useState, useMemo, useEffect } from 'react';
import { peticionApi } from '../api';

function obtenerIniciales(nombre = 'US') {
  return nombre
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export default function VistaUsuariosDO() {
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [busqueda, setBusqueda] = useState('');
  const [rolFiltro, setRolFiltro] = useState('Todos');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [usuarioEditando, setUsuarioEditando] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState(null);

  const [formUsername, setFormUsername] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRol, setFormRol] = useState('RRHH');

  const cargarUsuarios = async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await peticionApi('/api/v1/do/usuarios');
      setUsuarios(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err.message || 'No se pudo cargar la lista de usuarios.');
      setUsuarios([]);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const usuariosFiltrados = useMemo(() => {
    return usuarios.filter((u) => {
      if (rolFiltro !== 'Todos' && u.rol !== rolFiltro) return false;
      if (busqueda.trim() !== '') {
        const q = busqueda.toLowerCase();
        if (!String(u.username || '').toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [usuarios, rolFiltro, busqueda]);

  const abrirModalNuevo = () => {
    setUsuarioEditando(null);
    setFormUsername('');
    setFormPassword('');
    setFormRol('RRHH');
    setErrorModal(null);
    setModalAbierto(true);
  };

  const abrirModalEditar = (u) => {
    setUsuarioEditando(u);
    setFormUsername(u.username);
    setFormPassword('');
    setFormRol(u.rol);
    setErrorModal(null);
    setModalAbierto(true);
  };

  const guardarUsuario = async (e) => {
    e.preventDefault();
    if (!formUsername.trim()) return;
    if (!usuarioEditando && !formPassword.trim()) {
      setErrorModal('Ingresa una contraseña para el nuevo usuario.');
      return;
    }

    setGuardando(true);
    setErrorModal(null);
    try {
      if (usuarioEditando) {
        await peticionApi(`/api/v1/do/usuarios/${usuarioEditando.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            username: formUsername.trim(),
            password: formPassword,
            rol: formRol,
          }),
        });
      } else {
        await peticionApi('/api/v1/do/usuarios', {
          method: 'POST',
          body: JSON.stringify({
            username: formUsername.trim(),
            password: formPassword,
            rol: formRol,
          }),
        });
      }
      setModalAbierto(false);
      await cargarUsuarios();
    } catch (err) {
      setErrorModal(err.message || 'No se pudo guardar el usuario.');
    } finally {
      setGuardando(false);
    }
  };

  const badgeRol = (rol) => {
    if (rol === 'Contabilidad') return { bg: '#FFEDD5', color: '#C2410C' };
    if (rol === 'DO') return { bg: '#DCFCE7', color: '#15803D' };
    return { bg: '#DBEAFE', color: '#1D4ED8' };
  };

  return (
    <div className="bento-us-wrap">
      <style>{`
        .bento-us-wrap,
        .bento-us-wrap * {
          box-sizing: border-box;
        }
        .bento-us-wrap {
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
        .us-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.85rem;
        }
        .us-filter-left {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.55rem;
        }
        .us-search {
          padding: 0.52rem 0.95rem;
          border-radius: 999px;
          border: 1px solid #E5E7EB;
          background: #F9FAFB;
          font-size: 0.8rem;
          color: #111827;
          min-width: 240px;
          outline: none;
        }
        .us-search:focus {
          background: #FFFFFF;
          border-color: #233A84;
        }
        .us-role-pill {
          padding: 0.45rem 0.95rem;
          border-radius: 999px;
          border: 1px solid #E5E7EB;
          background: #FFFFFF;
          font-size: 0.78rem;
          font-weight: 700;
          color: #4B5563;
          cursor: pointer;
          transition: all 0.14s;
        }
        .us-role-pill.active {
          background: #1E293B;
          border-color: #1E293B;
          color: #FFFFFF;
        }
        .us-new-btn {
          padding: 0.56rem 1.15rem;
          border-radius: 12px;
          border: none;
          background: #233A84;
          color: #FFFFFF;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
        }
        .us-new-btn:hover {
          background: #192B63;
        }
        .us-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 0.82rem;
        }
        .us-table thead {
          background: #F3F5F8;
        }
        .us-table th {
          padding: 0.75rem 1rem;
          font-size: 0.69rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.045em;
          color: #6B7280;
        }
        .us-table td {
          padding: 0.9rem 1rem;
          border-bottom: 1px solid #F3F4F6;
          color: #1F2937;
        }
        .us-table tbody tr:last-child td {
          border-bottom: none;
        }
        .us-action-link {
          background: none;
          border: none;
          padding: 0;
          color: #233A84;
          font-size: 0.79rem;
          font-weight: 700;
          cursor: pointer;
        }
        .us-action-link:hover {
          text-decoration: underline;
        }
      `}</style>

      {/* BARRA SUPERIOR DE FILTROS Y NUEVO USUARIO */}
      <section className="bento-card bento-card-brand">
        <div className="us-toolbar">
          <div className="us-filter-left">
            <input
              type="text"
              placeholder="Buscar por usuario..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="us-search"
            />

            {['Todos', 'RRHH', 'Contabilidad', 'DO'].map((rol) => (
              <button
                key={rol}
                type="button"
                onClick={() => setRolFiltro(rol)}
                className={`us-role-pill ${rolFiltro === rol ? 'active' : ''}`}
              >
                {rol}
              </button>
            ))}
          </div>

          <button type="button" onClick={abrirModalNuevo} className="us-new-btn">
            + Nuevo usuario
          </button>
        </div>
      </section>

      {/* TABLA DE USUARIOS DEL SISTEMA */}
      <section className="bento-card">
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
          <div style={{ background: '#F7F8FA', borderRadius: 16, padding: '2.25rem 1rem', textAlign: 'center', fontSize: '0.84rem', color: '#233A84', fontWeight: 700 }}>
            Cargando usuarios...
          </div>
        ) : usuariosFiltrados.length > 0 ? (
          <div style={{ borderRadius: 16, border: '1px solid #EEF2F6', overflowX: 'auto' }}>
            <table className="us-table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>ID</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuariosFiltrados.map((u) => {
                  const rb = badgeRol(u.rol);
                  const activo = (u.estado || 'Activo') === 'Activo';
                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                          <span
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: '50%',
                              background: '#EFF6FF',
                              color: '#233A84',
                              fontSize: '0.74rem',
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {obtenerIniciales(u.username)}
                          </span>
                          <div>
                            <div style={{ fontWeight: 700, color: '#111827' }}>{u.username}</div>
                            <div style={{ fontSize: '0.73rem', color: '#6B7280' }}>Cuenta del sistema</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          style={{
                            padding: '0.24rem 0.68rem',
                            borderRadius: 999,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: rb.bg,
                            color: rb.color,
                          }}
                        >
                          {u.rol}
                        </span>
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.32rem',
                            padding: '0.24rem 0.68rem',
                            borderRadius: 999,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: activo ? '#DCFCE7' : '#F3F4F6',
                            color: activo ? '#15803D' : '#6B7280',
                          }}
                        >
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: activo ? '#16A34A' : '#9CA3AF',
                            }}
                          />
                          {u.estado || 'Activo'}
                        </span>
                      </td>
                      <td style={{ color: '#6B7280', fontSize: '0.79rem' }}>#{u.id}</td>
                      <td>
                        <button
                          type="button"
                          onClick={() => abrirModalEditar(u)}
                          className="us-action-link"
                        >
                          Editar
                        </button>
                      </td>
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
              borderRadius: 16,
              padding: '2.25rem 1rem',
              textAlign: 'center',
              fontSize: '0.8rem',
              color: '#6B7280',
            }}
          >
            No hay usuarios que coincidan con el filtro actual. Usa <strong>+ Nuevo usuario</strong> para registrar credenciales.
          </div>
        )}
      </section>

      {/* NOTA INFERIOR DE SEGURIDAD DE ROLES */}
      <div
        style={{
          padding: '0.85rem 1.15rem',
          borderRadius: 14,
          background: '#EFF6FF',
          border: '1px solid #DBEAFE',
          color: '#1E40AF',
          fontSize: '0.79rem',
          fontWeight: 600,
        }}
      >
        ⚠ Roles disponibles: RRHH, Contabilidad y DO. No existe un cuarto rol administrador.
      </div>

      {/* MODAL CREAR / EDITAR USUARIO */}
      {modalAbierto && (
        <div
          onClick={() => setModalAbierto(false)}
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
              maxWidth: 420,
              background: '#FFFFFF',
              borderRadius: 22,
              padding: '1.5rem',
              boxShadow: '0 20px 35px rgba(15, 23, 42, 0.18)',
            }}
          >
            <h3 style={{ margin: '0 0 1rem 0', fontSize: '1.05rem', fontWeight: 800, color: '#233A84' }}>
              {usuarioEditando ? 'Editar usuario' : 'Nuevo usuario'}
            </h3>

            <form onSubmit={guardarUsuario} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {errorModal && (
                <div style={{ padding: '0.6rem 0.8rem', borderRadius: 10, background: '#FFF1F2', color: '#9F1239', fontSize: '0.77rem', fontWeight: 600 }}>
                  {errorModal}
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, marginBottom: 4 }}>
                  Nombre de usuario (username)
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(usuarioEditando)}
                  value={formUsername}
                  onChange={(e) => setFormUsername(e.target.value)}
                  placeholder="Ej. ana_rrhh"
                  style={{ width: '100%', padding: '0.58rem 0.85rem', borderRadius: 11, border: '1px solid #D1D5DB', fontSize: '0.81rem', background: usuarioEditando ? '#F3F4F6' : '#FFFFFF' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, marginBottom: 4 }}>
                  {usuarioEditando ? 'Nueva contraseña (opcional)' : 'Contraseña'}
                </label>
                <input
                  type="password"
                  required={!usuarioEditando}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder={usuarioEditando ? 'Dejar vacío para mantener la actual' : 'Ingresa una contraseña segura'}
                  style={{ width: '100%', padding: '0.58rem 0.85rem', borderRadius: 11, border: '1px solid #D1D5DB', fontSize: '0.81rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, marginBottom: 4 }}>
                  Rol asignado
                </label>
                <select
                  value={formRol}
                  onChange={(e) => setFormRol(e.target.value)}
                  style={{ width: '100%', padding: '0.58rem 0.85rem', borderRadius: 11, border: '1px solid #D1D5DB', fontSize: '0.81rem' }}
                >
                  <option value="RRHH">RRHH</option>
                  <option value="Contabilidad">Contabilidad</option>
                  <option value="DO">DO</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.55rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  style={{
                    padding: '0.52rem 1rem',
                    borderRadius: 999,
                    border: '1px solid #D1D5DB',
                    background: '#FFFFFF',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  style={{
                    padding: '0.52rem 1.2rem',
                    borderRadius: 999,
                    border: 'none',
                    background: guardando ? '#94A3B8' : '#233A84',
                    color: '#FFFFFF',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: guardando ? 'not-allowed' : 'pointer',
                  }}
                >
                  {guardando ? 'Guardando...' : 'Guardar usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}