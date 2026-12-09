import { useEffect, useRef, useState } from 'react';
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
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const requestIdRef = useRef(0);
  const loadMoreControllerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    const requestId = ++requestIdRef.current;
    loadMoreControllerRef.current?.abort();
    loadMoreControllerRef.current = null;
    setItems([]);
    setTotal(0);
    setLoading(true);
    setLoadingMore(false);
    setError('');

    const query = new URLSearchParams({ limit: '60', offset: '0', type });
    if (debouncedSearch.trim()) query.set('search', debouncedSearch.trim());

    api
      .get(`/media?${query.toString()}`, { signal: controller.signal })
      .then((response) => {
        if (requestId !== requestIdRef.current) return;
        setItems(response.data);
        setTotal(response.meta?.total ?? response.data.length);
      })
      .catch((err) => {
        if (err.name !== 'AbortError' && requestId === requestIdRef.current) setError(err.message);
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false);
      });

    return () => {
      controller.abort();
      loadMoreControllerRef.current?.abort();
      if (requestId === requestIdRef.current) requestIdRef.current += 1;
    };
  }, [open, debouncedSearch, type]);

  const loadMore = async () => {
    if (loadMoreControllerRef.current || loadingMore || loading || items.length >= total) return;
    const requestId = requestIdRef.current;
    const controller = new AbortController();
    loadMoreControllerRef.current = controller;
    setLoadingMore(true);
    setError('');

    const query = new URLSearchParams({
      limit: '60',
      offset: String(items.length),
      type,
    });
    if (debouncedSearch.trim()) query.set('search', debouncedSearch.trim());

    try {
      const response = await api.get(`/media?${query.toString()}`, { signal: controller.signal });
      if (requestId !== requestIdRef.current) return;
      setItems((previous) => [...previous, ...response.data]);
      setTotal(response.meta?.total ?? total);
    } catch (err) {
      if (err.name !== 'AbortError' && requestId === requestIdRef.current) setError(err.message);
    } finally {
      if (loadMoreControllerRef.current === controller) loadMoreControllerRef.current = null;
      if (requestId === requestIdRef.current) setLoadingMore(false);
    }
  };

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
      {!loading && items.length < total && (
        <div className="media-picker-more">
          <button
            type="button"
            className="btn btn--outline"
            onClick={loadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Cargando…' : 'Ver más'}
          </button>
        </div>
      )}
    </Modal>
  );
}
