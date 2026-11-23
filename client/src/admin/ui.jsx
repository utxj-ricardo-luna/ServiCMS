import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { fileKind } from '../lib/format.js';

export function Modal({ open, title, subtitle, onClose, children, footer, size = 'normal' }) {
  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className={`modal modal--${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal__header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}

export function PageHeader({ title, description, children }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="page-header__actions">{children}</div>}
    </div>
  );
}

export function Field({ label, help, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className="field__label">{label}</span>}
      {children}
      {help && <span className="field__help">{help}</span>}
    </label>
  );
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function Notice({ tone = 'info', children, onClose }) {
  if (!children) return null;
  return (
    <div className={`notice notice--${tone}`}>
      <span>{children}</span>
      {onClose && (
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar aviso">
          ✕
        </button>
      )}
    </div>
  );
}

export function Loading({ label = 'Cargando…' }) {
  return (
    <div className="loading-inline">
      <span className="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon = '📄', title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon">{icon}</div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function Switch({ checked, onChange, label, name }) {
  return (
    <label className="switch">
      <input
        type="checkbox"
        name={name}
        checked={Boolean(checked)}
        onChange={(event) => onChange?.(event.target.checked)}
      />
      <span className="switch__track" aria-hidden="true">
        <span className="switch__thumb" />
      </span>
      {label && <span className="switch__label">{label}</span>}
    </label>
  );
}

export function Thumb({ media, size = 44 }) {
  const source = media?.thumbnail_url || media?.public_url;
  const kind = fileKind(media?.mime_type || '');
  const style = { width: size, height: size };

  if (source && kind === 'image') {
    return <img className="media-thumb" style={style} src={source} alt={media.alt_text || ''} loading="lazy" />;
  }

  const icons = { image: '🖼️', video: '🎬', audio: '🎵', document: '📄' };
  return (
    <span className="media-thumb media-thumb--icon" style={style} aria-hidden="true">
      {icons[kind]}
    </span>
  );
}
