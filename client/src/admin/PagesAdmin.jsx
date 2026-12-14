import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useDebouncedValue } from '../lib/hooks.js';
import { formatDate } from '../lib/format.js';
import MediaPicker from '../components/MediaPicker.jsx';
import { Badge, EmptyState, Field, Loading, Modal, Notice, PageHeader } from './ui.jsx';

export default function PagesAdmin() {
  const navigate = useNavigate();
  const [pages, setPages] = useState([]);
  const [meta, setMeta] = useState({ total: 0 });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [status, setStatus] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    slug: '',
    status: 'draft',
    category_ids: [],
    cover_media_id: null,
    cover_media: null,
  });

  const loadPages = () => {
    setLoading(true);
    const query = new URLSearchParams({ limit: '100' });
    if (debouncedSearch.trim()) query.set('search', debouncedSearch.trim());
    if (status) query.set('status', status);
    if (categoryFilter) query.set('category', categoryFilter);

    return api
      .get(`/pages?${query.toString()}`)
      .then((response) => {
        setPages(response.data);
        setMeta(response.meta);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, status, categoryFilter]);

  useEffect(() => {
    api
      .get('/categories')
      .then((response) => setCategories(response.data))
      .catch(() => {});
  }, []);

  const openCreate = () => {
    setForm({
      title: '',
      slug: '',
      status: 'draft',
      category_ids: [],
      cover_media_id: null,
      cover_media: null,
    });
    setModalOpen(true);
  };

  const createPage = async () => {
    setSaving(true);
    setError('');
    try {
      const response = await api.post('/pages', {
        title: form.title,
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
        status: form.status,
        category_ids: form.category_ids,
        cover_media_id: form.cover_media_id,
      });
      navigate(`/admin/pages/${response.data.id}/edit`);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const toggleStatus = async (page) => {
    const nextStatus = page.status === 'published' ? 'draft' : 'published';
    try {
      const response = await api.put(`/pages/${page.id}`, { status: nextStatus });
      setPages((previous) => previous.map((item) => (item.id === page.id ? { ...item, ...response.data } : item)));
      setNotice(nextStatus === 'published' ? 'Página publicada.' : 'Página despublicada.');
    } catch (err) {
      setError(err.message);
    }
  };

  const duplicate = async (page) => {
    try {
      const response = await api.post(`/pages/${page.id}/duplicate`);
      setPages((previous) => [response.data, ...previous]);
      setMeta((previous) => ({ ...previous, total: previous.total + 1 }));
      setNotice('Página duplicada como borrador.');
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (page) => {
    if (!window.confirm(`¿Eliminar definitivamente "${page.title}"?`)) return;
    try {
      await api.del(`/pages/${page.id}`);
      setPages((previous) => previous.filter((item) => item.id !== page.id));
      setMeta((previous) => ({ ...previous, total: Math.max(0, previous.total - 1) }));
      setNotice('Página eliminada.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <PageHeader
        title="Páginas"
        description="Cada página es un layout JSONB creado con el constructor visual y accesible en /slug."
      >
        <button type="button" className="btn btn--primary" onClick={openCreate}>
          + Nueva página
        </button>
      </PageHeader>

      <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>
      {error && <Notice tone="error" onClose={() => setError('')}>{error}</Notice>}

      <div className="toolbar">
        <input
          type="search"
          className="input"
          placeholder="Buscar por título o slug…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select className="input" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Todos los estados</option>
          <option value="published">Publicadas</option>
          <option value="draft">Borradores</option>
        </select>
        <select className="input" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
          <option value="">Todas las categorías</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.title}
            </option>
          ))}
        </select>
        <Badge tone="neutral">{meta.total ?? pages.length} páginas</Badge>
      </div>

      {loading ? (
        <Loading label="Cargando páginas…" />
      ) : pages.length === 0 ? (
        <EmptyState
          icon="▤"
          title="No hay páginas"
          description="Crea una página y diséñala con bloques arrastrables."
          action={
            <button type="button" className="btn btn--primary" onClick={openCreate}>
              Crear primera página
            </button>
          }
        />
      ) : (
        <div className="table-wrap card">
          <table className="table">
            <thead>
              <tr>
                <th>Página</th>
                <th>Categorías</th>
                <th>Estado</th>
                <th>Actualizada</th>
                <th className="table__actions-col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pages.map((page) => (
                <tr key={page.id}>
                  <td>
                    <Link to={`/admin/pages/${page.id}/edit`} className="table__title">
                      {page.title}
                    </Link>
                    <small className="table__sub">/{page.slug}</small>
                  </td>
                  <td>
                    <div className="badge-row">
                      {(page.categories ?? []).map((category) => (
                        <Badge key={category.id} tone="neutral">{category.title}</Badge>
                      ))}
                      {(page.categories ?? []).length === 0 && <span className="muted">—</span>}
                    </div>
                  </td>
                  <td>
                    <button type="button" className="badge-button" onClick={() => toggleStatus(page)} title="Cambiar estado">
                      <Badge tone={page.status === 'published' ? 'success' : 'warning'}>
                        {page.status === 'published' ? 'Publicada' : 'Borrador'}
                      </Badge>
                    </button>
                  </td>
                  <td>{formatDate(page.updated_at, true)}</td>
                  <td>
                    <div className="row-actions">
                      <Link className="btn btn--outline btn--sm" to={`/admin/pages/${page.id}/edit`}>
                        Diseñar
                      </Link>
                      {page.status === 'published' && (
                        <a
                          className="btn btn--ghost btn--sm"
                          href={`/${page.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Ver
                        </a>
                      )}
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => duplicate(page)}>
                        Duplicar
                      </button>
                      <button type="button" className="btn btn--danger btn--sm" onClick={() => remove(page)}>
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title="Nueva página"
        subtitle="Se creará como borrador (puedes publicarla desde el constructor)."
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </button>
            <button type="button" className="btn btn--primary" onClick={createPage} disabled={saving || !form.title.trim()}>
              {saving ? 'Creando…' : 'Crear y diseñar'}
            </button>
          </>
        }
      >
        <Field label="Título">
          <input
            className="input"
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            autoFocus
          />
        </Field>
        <Field label="Slug" help="Déjalo vacío para generarlo automáticamente.">
          <input
            className="input"
            value={form.slug}
            onChange={(event) => setForm({ ...form, slug: event.target.value })}
            placeholder="mi-pagina"
          />
        </Field>
        <Field label="Imagen para listados" help="Si no seleccionas una, las tarjetas usarán la imagen de la categoría.">
          {form.cover_media?.public_url ? (
            <div className="media-field__preview">
              <img
                src={form.cover_media.thumbnail_url || form.cover_media.public_url}
                alt={form.cover_media.alt_text || ''}
              />
              <button type="button" className="btn btn--outline btn--sm" onClick={() => setCoverPickerOpen(true)}>
                Cambiar
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setForm({ ...form, cover_media_id: null, cover_media: null })}
              >
                Quitar
              </button>
            </div>
          ) : (
            <button type="button" className="media-field__empty" onClick={() => setCoverPickerOpen(true)}>
              <span>🖼️</span>
              Seleccionar imagen de portada
            </button>
          )}
        </Field>
        <div className="grid-2">
          <Field label="Estado">
            <select className="input" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
              <option value="draft">Borrador</option>
              <option value="published">Publicada</option>
            </select>
          </Field>
        </div>
        <Field label="Categorías">
          <div className="checkbox-grid">
            {categories.map((category) => (
              <label key={category.id} className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.category_ids.includes(category.id)}
                  onChange={(event) => {
                    setForm({
                      ...form,
                      category_ids: event.target.checked
                        ? [...form.category_ids, category.id]
                        : form.category_ids.filter((id) => id !== category.id),
                    });
                  }}
                />
                <span>{category.title}</span>
              </label>
            ))}
          </div>
        </Field>
      </Modal>
      <MediaPicker
        open={coverPickerOpen}
        onClose={() => setCoverPickerOpen(false)}
        onSelect={(media) =>
          setForm((previous) => ({
            ...previous,
            cover_media_id: media.id,
            cover_media: {
              id: media.id,
              public_url: media.public_url,
              thumbnail_url: media.thumbnail_url,
              alt_text: media.alt_text,
            },
          }))
        }
      />
    </>
  );
}
