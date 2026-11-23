import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useDebouncedValue } from '../lib/hooks.js';
import { formatBytes } from '../lib/format.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Badge, EmptyState, Field, Loading, Modal, Notice, PageHeader, Thumb } from './ui.jsx';

const PAGE_SIZE = 24;

export default function MediaLibrary() {
  const { user, isAdmin } = useAuth();
  const canUpload = isAdmin || user?.access?.can_upload_media === true;
  const canDelete = isAdmin;
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ total: 0 });
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [type, setType] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ alt_text: '', title: '', folder: '' });
  const inputRef = useRef(null);

  useEffect(() => {
    setItems([]);
    setOffset(0);
  }, [debouncedSearch, type]);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    setLoading(true);
    setError('');

    const query = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
    if (debouncedSearch.trim()) query.set('search', debouncedSearch.trim());
    if (type) query.set('type', type);

    api
      .get(`/media?${query.toString()}`, { signal: controller.signal })
      .then((response) => {
        if (!alive) return;
        setItems((previous) => (offset === 0 ? response.data : [...previous, ...response.data]));
        setMeta(response.meta);
      })
      .catch((err) => {
        if (err.name !== 'AbortError' && alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
      controller.abort();
    };
  }, [debouncedSearch, type, offset]);

  const uploadFiles = async (fileList) => {
    if (!canUpload) {
      setError('No tienes permiso para subir medios.');
      return;
    }
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;
    setUploading(true);
    setError('');
    setNotice('');

    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));

    try {
      const response = await api.upload('/media', formData);
      setItems((previous) => (offset === 0 ? [...response.data, ...previous] : previous));
      setMeta((previous) => ({ ...previous, total: previous.total + response.data.length }));
      setNotice(`${response.data.length} archivo(s) subido(s) correctamente.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const copyUrl = async (media) => {
    const absolute = `${window.location.origin}${media.public_url}`;
    try {
      await navigator.clipboard.writeText(absolute);
      setNotice('URL copiada al portapapeles.');
    } catch {
      window.prompt('Copia la URL:', absolute);
    }
  };

  const openEdit = (media) => {
    setEditing(media);
    setEditForm({
      alt_text: media.alt_text || '',
      title: media.title || '',
      folder: media.folder || '',
    });
  };

  const saveEdit = async () => {
    try {
      const response = await api.patch(`/media/${editing.id}`, editForm);
      setItems((previous) => previous.map((item) => (item.id === response.data.id ? response.data : item)));
      setEditing(null);
      setNotice('Metadatos actualizados.');
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (media) => {
    if (!canDelete) {
      setError('No tienes permiso para eliminar este medio.');
      return;
    }
    if (!window.confirm(`¿Eliminar "${media.original_name}" del disco y la base de datos?`)) return;
    try {
      await api.del(`/media/${media.id}`);
      setItems((previous) => previous.filter((item) => item.id !== media.id));
      setMeta((previous) => ({ ...previous, total: Math.max(0, previous.total - 1) }));
      setNotice('Medio eliminado.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <PageHeader
        title="Biblioteca de medios"
        description="Los archivos se guardan en disco local y se sirven como estáticos. Arrastra varios a la vez."
      >
        <button type="button" className="btn btn--primary" onClick={() => inputRef.current?.click()} disabled={!canUpload}>
          {canUpload ? '+ Subir archivos' : 'Subida no permitida'}
        </button>
      </PageHeader>

      <input
        ref={inputRef}
        type="file"
        multiple
        className="sr-only"
        disabled={!canUpload}
        onChange={(event) => {
          uploadFiles(event.target.files);
          event.target.value = '';
        }}
      />

      <Notice tone="success" onClose={() => setNotice('')}>
        {notice}
      </Notice>
      {error && <Notice tone="error" onClose={() => setError('')}>{error}</Notice>}

      <div
        className={`dropzone ${dragging ? 'is-dragging' : ''} ${uploading ? 'is-uploading' : ''}`}
        onDragOver={(event) => {
          if (!canUpload) return;
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (event.target === event.currentTarget) setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (canUpload) uploadFiles(event.dataTransfer.files);
        }}
        onClick={() => canUpload && !uploading && inputRef.current?.click()}
        role={canUpload ? 'button' : undefined}
        tabIndex={canUpload ? 0 : -1}
        onKeyDown={(event) => {
          if (canUpload && (event.key === 'Enter' || event.key === ' ')) inputRef.current?.click();
        }}
      >
        <span className="dropzone__icon">⇪</span>
        <strong>
          {uploading
            ? 'Subiendo archivos…'
            : canUpload
              ? 'Arrastra archivos aquí o haz clic para seleccionar'
              : 'No tienes permiso para subir medios'}
        </strong>
        <p>Imágenes, PDF, audio y vídeo. Los archivos se guardan con nombre único y miniatura automática.</p>
        {uploading && <span className="spinner" />}
      </div>

      <div className="toolbar">
        <input
          type="search"
          className="input"
          placeholder="Buscar medios…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select className="input" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">Todos los tipos</option>
          <option value="image">Imágenes</option>
          <option value="video">Vídeos</option>
          <option value="audio">Audios</option>
          <option value="document">Documentos</option>
        </select>
        <Badge tone="neutral">{meta.total ?? 0} archivos</Badge>
      </div>

      {loading && items.length === 0 ? (
        <Loading label="Cargando biblioteca…" />
      ) : items.length === 0 ? (
        <EmptyState icon="🖼️" title="No hay medios" description="Sube tu primer archivo con la zona superior." />
      ) : (
        <>
          <div className="media-grid">
            {items.map((media) => (
              <article className="media-card" key={media.id}>
                <div className="media-card__preview" onClick={() => openEdit(media)}>
                  {media.mime_type?.startsWith('image/') ? (
                    <img src={media.thumbnail_url || media.public_url} alt={media.alt_text || ''} loading="lazy" />
                  ) : (
                    <span className="media-card__file">{media.extension?.replace('.', '').toUpperCase() || 'FILE'}</span>
                  )}
                </div>
                <div className="media-card__body">
                  <p title={media.original_name}>{media.original_name}</p>
                  <small>
                    {formatBytes(media.size_bytes)}
                    {media.width ? ` · ${media.width}×${media.height}` : ''}
                  </small>
                </div>
                <div className="media-card__actions">
                  <button type="button" title="Copiar URL pública" onClick={() => copyUrl(media)}>
                    🔗
                  </button>
                  <button type="button" title="Editar metadatos" onClick={() => openEdit(media)}>
                    ✎
                  </button>
                  {canDelete && (
                    <button type="button" title="Eliminar" className="is-danger" onClick={() => remove(media)}>
                      🗑
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>

          {items.length < (meta.total ?? 0) && (
            <div className="load-more">
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => setOffset((current) => current + PAGE_SIZE)}
                disabled={loading}
              >
                {loading ? 'Cargando…' : 'Cargar más'}
              </button>
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(editing)}
        title="Editar medio"
        onClose={() => setEditing(null)}
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn--primary" onClick={saveEdit}>
              Guardar
            </button>
          </>
        }
      >
        {editing && (
          <>
            <div className="media-edit-preview">
              <Thumb media={editing} size={120} />
              <div>
                <strong>{editing.original_name}</strong>
                <p>{editing.public_url}</p>
              </div>
            </div>
            <Field label="Texto alternativo">
              <input
                className="input"
                value={editForm.alt_text}
                onChange={(event) => setEditForm({ ...editForm, alt_text: event.target.value })}
              />
            </Field>
            <Field label="Título interno">
              <input
                className="input"
                value={editForm.title}
                onChange={(event) => setEditForm({ ...editForm, title: event.target.value })}
              />
            </Field>
            <Field label="Carpeta lógica" help="Opcional: agrupa medios por proyecto o sección.">
              <input
                className="input"
                value={editForm.folder}
                onChange={(event) => setEditForm({ ...editForm, folder: event.target.value })}
              />
            </Field>
          </>
        )}
      </Modal>
    </>
  );
}
