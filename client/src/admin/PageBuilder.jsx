import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import BlockEditor from '../builder/BlockEditor.jsx';
import BackgroundSettings from '../builder/BackgroundSettings.jsx';
import MediaPicker from '../components/MediaPicker.jsx';
import { Badge, Field, Loading, Notice } from './ui.jsx';

function PageSettings({ page, categories, onUpdate, onPickCover }) {
  const settings = page.settings ?? {};
  const background = settings.background ?? {};

  const toggleCategory = (categoryId) => {
    const current = page.categories ?? [];
    const exists = current.some((category) => category.id === categoryId);
    onUpdate({
      categories: exists
        ? current.filter((category) => category.id !== categoryId)
        : [...current, categories.find((category) => category.id === categoryId)].filter(Boolean),
    });
  };

  return (
    <div className="inspector inspector--page">
      <div className="inspector__head">
        <div>
          <span className="inspector__type">Ajustes de página</span>
          <code>página</code>
        </div>
      </div>

      <div className="inspector__body">
        <Field label="Título">
          <input className="input" value={page.title} onChange={(event) => onUpdate({ title: event.target.value })} />
        </Field>
        <Field label="Slug" help={`URL pública: /${page.slug || 'slug'}`}>
          <input className="input" value={page.slug} onChange={(event) => onUpdate({ slug: event.target.value })} />
        </Field>
        <Field label="Extracto">
          <textarea
            className="input"
            rows={2}
            value={page.excerpt ?? ''}
            onChange={(event) => onUpdate({ excerpt: event.target.value })}
          />
        </Field>
        <Field label="Imagen para listados" help="Se mostrará en las tarjetas de categoría. Si no eliges una, se usará la imagen de la categoría.">
          {page.cover_media?.public_url ? (
            <div className="media-field__preview">
              <img
                src={page.cover_media.thumbnail_url || page.cover_media.public_url}
                alt={page.cover_media.alt_text || ''}
              />
              <button type="button" className="btn btn--outline btn--sm" onClick={onPickCover}>
                Cambiar
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => onUpdate({ cover_media_id: null, cover_media: null })}
              >
                Quitar
              </button>
            </div>
          ) : (
            <button type="button" className="media-field__empty" onClick={onPickCover}>
              <span>🖼️</span>
              Seleccionar imagen de portada
            </button>
          )}
        </Field>
        <Field label="Estado">
          <select className="input" value={page.status} onChange={(event) => onUpdate({ status: event.target.value })}>
            <option value="draft">Borrador</option>
            <option value="published">Publicada</option>
          </select>
        </Field>

        <Field label="Categorías">
          <div className="checkbox-grid">
            {categories.map((category) => (
              <label key={category.id} className="checkbox-row">
                <input
                  type="checkbox"
                  checked={(page.categories ?? []).some((item) => item.id === category.id)}
                  onChange={() => toggleCategory(category.id)}
                />
                <span>{category.title}</span>
              </label>
            ))}
          </div>
        </Field>

        <hr className="separator" />
        <h4 className="inspector__section-title">Fondo del contenedor</h4>
        <BackgroundSettings
          settings={settings}
          onChange={(nextSettings) => onUpdate({ settings: nextSettings })}
        />

        <hr className="separator" />
        <h4 className="inspector__section-title">SEO</h4>
        <Field label="Título SEO">
          <input
            className="input"
            value={page.seo?.title ?? ''}
            onChange={(event) => onUpdate({ seo: { ...(page.seo ?? {}), title: event.target.value } })}
          />
        </Field>
        <Field label="Descripción SEO">
          <textarea
            className="input"
            rows={3}
            value={page.seo?.description ?? ''}
            onChange={(event) => onUpdate({ seo: { ...(page.seo ?? {}), description: event.target.value } })}
          />
        </Field>
      </div>
    </div>
  );
}

export default function PageBuilder() {
  const { id } = useParams();
  const [page, setPage] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([api.get(`/pages/${id}`), api.get('/categories')])
      .then(([pageResponse, categoriesResponse]) => {
        if (!alive) return;
        setPage(pageResponse.data);
        setBlocks(pageResponse.data.blocks ?? []);
        setCategories(categoriesResponse.data);
      })
      .catch((err) => {
        if (alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const updatePage = (patch) => {
    setPage((previous) => ({ ...previous, ...patch }));
    setDirty(true);
  };

  const changeBlocks = (next) => {
    setBlocks(next);
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await api.put(`/pages/${page.id}`, {
        title: page.title,
        slug: page.slug,
        excerpt: page.excerpt ?? '',
        status: page.status,
        template: page.template ?? 'default',
        blocks,
        settings: page.settings ?? {},
        seo: page.seo ?? {},
        category_ids: (page.categories ?? []).map((category) => category.id),
        cover_media_id: page.cover_media_id ?? null,
      });
      setPage(response.data);
      setBlocks(response.data.blocks ?? []);
      setDirty(false);
      setNotice('Página guardada correctamente.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading label="Cargando constructor…" />;

  if (!page) {
    return (
      <Notice tone="error">
        {error || 'No se pudo cargar la página.'} <Link to="/admin/pages">Volver a páginas</Link>
      </Notice>
    );
  }

  return (
    <div className="builder-page">
      <div className="builder-topbar">
        <Link to="/admin/pages" className="btn btn--ghost btn--sm">
          ← Páginas
        </Link>
        <div className="builder-topbar__title">
          <strong>{page.title || 'Sin título'}</strong>
          <span>/{page.slug}</span>
          <Badge tone={page.status === 'published' ? 'success' : 'warning'}>
            {page.status === 'published' ? 'Publicada' : 'Borrador'}
          </Badge>
        </div>
        <div className="builder-topbar__actions">
          {dirty && <span className="unsaved">● Sin guardar</span>}
          {page.status === 'published' && (
            <a className="btn btn--outline btn--sm" href={`/${page.slug}`} target="_blank" rel="noopener noreferrer">
              Ver página
            </a>
          )}
          <button type="button" className="btn btn--primary btn--sm" onClick={save} disabled={saving || !dirty}>
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </div>

      {(error || notice) && (
        <div className="builder-alerts">
          <Notice tone="error" onClose={() => setError('')}>{error}</Notice>
          <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>
        </div>
      )}

      <BlockEditor
        value={blocks}
        onChange={changeBlocks}
        pagePanel={
          <PageSettings
            page={page}
            categories={categories}
            onUpdate={updatePage}
            onPickCover={() => setCoverPickerOpen(true)}
          />
        }
      />
      <MediaPicker
        open={coverPickerOpen}
        onClose={() => setCoverPickerOpen(false)}
        onSelect={(media) =>
          updatePage({
            cover_media_id: media.id,
            cover_media: {
              id: media.id,
              public_url: media.public_url,
              thumbnail_url: media.thumbnail_url,
              alt_text: media.alt_text,
            },
          })
        }
      />
    </div>
  );
}
