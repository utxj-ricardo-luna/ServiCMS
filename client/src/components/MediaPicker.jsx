import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useDebouncedValue } from '../lib/hooks.js';
import { formatBytes } from '../lib/format.js';
import { EmptyState, Loading, Modal, Thumb } from '../admin/ui.jsx';

/**
 * Selector de la biblioteca de medios.
 * Uso: <MediaPicker open={open} onClose={...} onSelect={(media) => ...} />
 */
export default function MediaPicker({
  open,
  onClose,
  onSelect,
  title = 'Seleccionar imagen',
  type = 'image',
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError('');

    const query = new URLSearchParams({ limit: '60', type });
    if (debouncedSearch.trim()) query.set('search', debouncedSearch.trim());

    api
      .get(`/media?${query.toString()}`, { signal: controller.signal })
      .then((response) => setItems(response.data))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [open, debouncedSearch, type]);

  const choose = (media) => {
    onSelect?.(media);
    onClose?.();
  };

  return (
    <Modal open={open} onClose={onClose} title={title} size="wide">
      <div className="media-picker-toolbar">
        <input
          type="search"
          className="input"
          placeholder="Buscar por nombre o texto alternativo…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          autoFocus
        />
      </div>

      {error && <p className="form-error">{error}</p>}
      {loading ? (
        <Loading label="Cargando biblioteca…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={type === 'video' ? '▶' : type === 'audio' ? '♫' : '🖼️'}
          title={`No hay ${type === 'video' ? 'vídeos' : type === 'audio' ? 'audios' : 'imágenes'}`}
          description="Sube archivos desde Biblioteca de medios y vuelve a intentarlo."
        />
      ) : (
        <div className="media-picker-grid">
          {items.map((media) => (
            <button key={media.id} type="button" className="media-picker-item" onClick={() => choose(media)}>
              <div className="media-picker-item__image">
                <Thumb media={media} size={140} />
              </div>
              <span>{media.original_name}</span>
              <small>{formatBytes(media.size_bytes)}</small>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
