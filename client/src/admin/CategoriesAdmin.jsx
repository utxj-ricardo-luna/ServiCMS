import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import MediaPicker from '../components/MediaPicker.jsx';
import { Badge, EmptyState, Field, Loading, Modal, Notice, PageHeader } from './ui.jsx';

const blankForm = {
  id: null,
  title: '',
  slug: '',
  description: '',
  featured_media_id: null,
  featured_media: null,
  is_default: false,
  sort_order: 0,
};

export default function CategoriesAdmin() {
  const { isAdmin } = useAuth();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const load = () => {
    setLoading(true);
    return api
      .get('/categories')
      .then((response) => setCategories(response.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setForm(blankForm);
    setModalOpen(true);
  };

  const openEdit = (category) => {
    setForm({
      id: category.id,
      title: category.title,
      slug: category.slug,
      description: category.description || '',
      featured_media_id: category.featured_media_id,
      featured_media: category.featured_media,
      is_default: category.is_default,
      sort_order: category.sort_order ?? 0,
    });
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: form.title,
        description: form.description,
        sort_order: Number(form.sort_order) || 0,
        featured_media_id: form.featured_media_id || null,
        ...(isAdmin ? { is_default: form.is_default } : {}),
      };
      if (form.slug.trim()) payload.slug = form.slug.trim();

      if (form.id) await api.put(`/categories/${form.id}`, payload);
      else await api.post('/categories', payload);

      setModalOpen(false);
      setNotice(form.id ? 'Categoría actualizada.' : 'Categoría creada.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async (category) => {
    try {
      await api.put(`/categories/${category.id}`, { is_default: true });
      setNotice(`"${category.title}" es ahora la categoría por defecto.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (category) => {
    if (!window.confirm(`¿Eliminar la categoría "${category.title}"? Las páginas no se eliminan.`)) return;
    try {
      await api.del(`/categories/${category.id}`);
      setNotice('Categoría eliminada.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <PageHeader
        title="Categorías"
        description="Organiza las páginas. La categoría por defecto se asigna automáticamente cuando no se elige otra."
      >
        {isAdmin && (
          <button type="button" className="btn btn--primary" onClick={openCreate}>
            + Nueva categoría
          </button>
        )}
      </PageHeader>

      <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>
      {error && <Notice tone="error" onClose={() => setError('')}>{error}</Notice>}

      {loading ? (
        <Loading label="Cargando categorías…" />
      ) : categories.length === 0 ? (
        <EmptyState icon="◫" title="Sin categorías" description="Crea la primera categoría para organizar el contenido." />
      ) : (
        <div className="category-grid">
          {categories.map((category) => (
            <article className="category-card" key={category.id}>
              <div className="category-card__media">
                {category.featured_media?.thumbnail_url || category.featured_media?.public_url ? (
                  <img
                    src={category.featured_media.thumbnail_url || category.featured_media.public_url}
                    alt={category.featured_media.alt_text || category.title}
                    loading="lazy"
                  />
                ) : (
                  <span>◫</span>
                )}
              </div>
              <div className="category-card__body">
                <div className="category-card__title">
                  <h3>{category.title}</h3>
                  {category.is_default && <Badge tone="info">Por defecto</Badge>}
                </div>
                <code>/{category.slug}</code>
                <p>{category.description || 'Sin descripción.'}</p>
                <small>{category.page_count} página(s)</small>
              </div>
              <div className="category-card__actions">
                <button type="button" className="btn btn--outline btn--sm" onClick={() => openEdit(category)}>
                  Editar
                </button>
                {isAdmin && !category.is_default && (
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => makeDefault(category)}>
                    Predeterminar
                  </button>
                )}
                {isAdmin && !category.is_default && (
                  <button type="button" className="btn btn--danger btn--sm" onClick={() => remove(category)}>
                    Eliminar
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={form.id ? 'Editar categoría' : 'Nueva categoría'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </button>
            <button type="button" className="btn btn--primary" onClick={save} disabled={saving || !form.title.trim()}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </>
        }
      >
        <Field label="Título">
          <input className="input" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} autoFocus />
        </Field>
        <Field label="Slug" help="Déjalo vacío para generarlo desde el título.">
          <input className="input" value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} placeholder="mi-categoria" />
        </Field>
        <Field label="Descripción">
          <textarea className="input" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </Field>

        <Field label="Imagen destacada">
          <div className="media-field">
            {form.featured_media?.public_url ? (
              <div className="media-field__preview">
                <img src={form.featured_media.thumbnail_url || form.featured_media.public_url} alt="" />
                <button type="button" className="btn btn--outline btn--sm" onClick={() => setPickerOpen(true)}>
                  Cambiar
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setForm({ ...form, featured_media_id: null, featured_media: null })}
                >
                  Quitar
                </button>
              </div>
            ) : (
              <button type="button" className="media-field__empty" onClick={() => setPickerOpen(true)}>
                🖼️ Seleccionar imagen destacada
              </button>
            )}
          </div>
        </Field>

        <div className="grid-2">
          <Field label="Orden">
            <input
              type="number"
              className="input"
              value={form.sort_order}
              onChange={(event) => setForm({ ...form, sort_order: event.target.value })}
            />
          </Field>
          {isAdmin && (
            <Field label="Categoría por defecto">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.is_default}
                  onChange={(event) => setForm({ ...form, is_default: event.target.checked })}
                  disabled={form.is_default && form.id && categories.find((item) => item.id === form.id)?.is_default}
                />
                <span>Asignar a páginas sin categoría</span>
              </label>
            </Field>
          )}
        </div>
      </Modal>

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(media) =>
          setForm({
            ...form,
            featured_media_id: media.id,
            featured_media: {
              id: media.id,
              public_url: media.public_url,
              thumbnail_url: media.thumbnail_url,
              alt_text: media.alt_text,
              original_name: media.original_name,
            },
          })
        }
      />
    </>
  );
}
