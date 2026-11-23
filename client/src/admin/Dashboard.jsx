import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Badge, Loading, PageHeader } from './ui.jsx';

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      api.get('/pages?limit=6'),
      api.get('/media?limit=1'),
      api.get('/forms'),
      api.get('/categories'),
    ]).then(([pages, media, forms, categories]) => {
      if (!alive) return;
      setData({
        pages: pages.status === 'fulfilled' ? pages.value : { data: [], meta: { total: 0 } },
        media: media.status === 'fulfilled' ? media.value : { meta: { total: 0 } },
        forms: forms.status === 'fulfilled' ? forms.value.data : [],
        categories: categories.status === 'fulfilled' ? categories.value.data : [],
      });
      const failure = [pages, media, forms, categories].find((result) => result.status === 'rejected');
      if (failure) setError(failure.reason?.message ?? 'No se pudieron cargar algunas métricas');
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!data) return <Loading label="Cargando panel…" />;

  const stats = [
    { label: 'Páginas', value: data.pages.meta?.total ?? data.pages.data.length, icon: '▤', to: '/admin/pages' },
    { label: 'Medios', value: data.media.meta?.total ?? 0, icon: '🖼', to: '/admin/media' },
    { label: 'Formularios', value: data.forms.length, icon: '✉', to: '/admin/forms' },
    { label: 'Categorías', value: data.categories.length, icon: '◫', to: '/admin/categories' },
  ];

  return (
    <>
      <PageHeader
        title={`Hola, ${user?.name?.split(' ')[0] || 'admin'} 👋`}
        description="Este es el resumen de tu contenido. Todo se guarda en PostgreSQL y los archivos en disco local."
      >
        <Link className="btn btn--primary" to="/admin/pages">
          + Nueva página
        </Link>
      </PageHeader>

      {error && <p className="form-error">{error}</p>}

      <div className="stat-grid">
        {stats.map((stat) => (
          <Link key={stat.label} to={stat.to} className="stat-card">
            <span className="stat-card__icon">{stat.icon}</span>
            <span className="stat-card__value">{stat.value}</span>
            <span className="stat-card__label">{stat.label}</span>
          </Link>
        ))}
      </div>

      <div className="dashboard-grid">
        <section className="card">
          <div className="card__head">
            <h2>Páginas recientes</h2>
            <Link to="/admin/pages">Ver todas →</Link>
          </div>
          {data.pages.data.length === 0 ? (
            <p className="muted">Todavía no hay páginas. Crea la primera desde Páginas.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Título</th>
                    <th>Estado</th>
                    <th>Actualizada</th>
                  </tr>
                </thead>
                <tbody>
                  {data.pages.data.map((page) => (
                    <tr key={page.id}>
                      <td>
                        <Link to={`/admin/pages/${page.id}/edit`}>{page.title}</Link>
                        <small className="table__sub">/{page.slug}</small>
                      </td>
                      <td>
                        <Badge tone={page.status === 'published' ? 'success' : 'warning'}>
                          {page.status === 'published' ? 'Publicada' : 'Borrador'}
                        </Badge>
                      </td>
                      <td>{formatDate(page.updated_at, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card__head">
            <h2>Accesos rápidos</h2>
          </div>
          <div className="quick-links">
            <Link to="/admin/landing">⌂ Configurar landing</Link>
            <Link to="/admin/media">🖼 Subir medios</Link>
            <Link to="/admin/forms">✉ Crear formulario</Link>
            <Link to="/admin/menus">☰ Editar menús</Link>
            <Link to="/admin/categories">◫ Gestionar categorías</Link>
            {isAdmin && <Link to="/admin/users">👥 Usuarios y permisos</Link>}
          </div>
          <div className="dashboard-note">
            <strong>Rutas:</strong> público en <code>/</code> y <code>/:slug</code>; administración protegida en <code>/admin/*</code>.
          </div>
        </section>
      </div>
    </>
  );
}
