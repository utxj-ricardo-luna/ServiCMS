import DOMPurify from 'dompurify';
import { Link } from 'react-router-dom';
import { isInternalHref, safeHref } from '../lib/format.js';
import PublicForm from './PublicForm.jsx';

function clampWidthPercent(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(100, Math.max(30, Math.round(parsed)));
}

export function PageShell({ settings = {}, children, className = '' }) {
  const background = settings.background ?? {};
  const type = background.type === 'image' ? 'image' : 'color';
  const maxWidth = Number(settings.maxWidth) || 1180;
  const paddingY = Number(settings.paddingY);
  const widthPercent =
    settings.widthPercent === undefined || settings.widthPercent === null || settings.widthPercent === ''
      ? null
      : clampWidthPercent(settings.widthPercent);
  const htmlStyle = {
    backgroundColor: background.color || '#ffffff',
    paddingTop: Number.isFinite(paddingY) ? `${paddingY}px` : undefined,
    paddingBottom: Number.isFinite(paddingY) ? `${paddingY}px` : undefined,
  };
  const contentStyle =
    widthPercent === null
      ? { maxWidth }
      : { maxWidth: widthPercent >= 100 ? 'none' : `${widthPercent}%` };
  const shellClassName = `page-shell ${widthPercent === 100 ? 'page-shell--full-width' : ''} ${className}`;

  return (
    <div className={shellClassName} style={htmlStyle}>
      {type === 'image' && background.imageUrl && (
        <div
          className="page-shell__bg"
          style={{
            backgroundImage: `url("${background.imageUrl}")`,
            opacity: Number.isFinite(Number(background.opacity)) ? Number(background.opacity) : 0.6,
            backgroundAttachment: background.fixed ? 'fixed' : 'scroll',
          }}
          aria-hidden="true"
        />
      )}
      <div className="page-shell__content" style={contentStyle}>
        {children}
      </div>
    </div>
  );
}

function TextBlock({ props = {} }) {
  const html = DOMPurify.sanitize(props.html || '', { USE_PROFILES: { html: true } });
  return (
    <div
      className={`block-text block-text--${props.align || 'left'} block-text--${props.size || 'md'}`}
      style={props.color ? { color: props.color } : undefined}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function ImageBlock({ props = {} }) {
  if (!props.url) return null;
  const image = (
    <figure className="block-image">
      <img src={props.url} alt={props.alt || ''} loading="lazy" />
      {props.caption && <figcaption>{props.caption}</figcaption>}
    </figure>
  );

  if (!props.href) return image;
  if (isInternalHref(props.href)) {
    return <Link to={props.href}>{image}</Link>;
  }
  return (
    <a
      href={safeHref(props.href)}
      target={props.target === '_blank' ? '_blank' : undefined}
      rel={props.target === '_blank' ? 'noopener noreferrer' : undefined}
    >
      {image}
    </a>
  );
}

function ColumnsBlock({ props = {} }) {
  const columns = Array.isArray(props.columns) ? props.columns : [];
  if (columns.length === 0) return null;

  return (
    <div
      className="block-columns"
      style={{
        gridTemplateColumns: columns.map((column) => `${Math.max(1, Number(column.span) || 6)}fr`).join(' '),
        gap: `${Number(props.gap) || 24}px`,
      }}
    >
      {columns.map((column) => (
        <div className="block-columns__col" key={column.id}>
          <RenderEngine blocks={column.blocks ?? []} />
        </div>
      ))}
    </div>
  );
}

function ButtonBlock({ props = {} }) {
  if (!props.label) return null;
  const className = `btn btn--${props.variant || 'primary'}`;
  const wrapper = `block-button block-button--${props.align || 'left'}`;

  if (isInternalHref(props.href)) {
    return (
      <div className={wrapper}>
        <Link className={className} to={props.href || '/'}>
          {props.label}
        </Link>
      </div>
    );
  }

  return (
    <div className={wrapper}>
      <a
        className={className}
        href={safeHref(props.href)}
        target={props.target === '_blank' ? '_blank' : undefined}
        rel={props.target === '_blank' ? 'noopener noreferrer' : undefined}
      >
        {props.label}
      </a>
    </div>
  );
}

import { useEffect, useState } from 'react';

function SliderBlock({ props = {} }) {
  const items = Array.isArray(props.items) ? props.items : [];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const interval = Math.max(1200, Number(props.interval) || 5000);
  const transition = Math.max(100, Number(props.transition) || 600);
  const height = Math.max(160, Number(props.height) || 460);
  const effect = props.effect === 'fade' ? 'fade' : 'slide';

  useEffect(() => {
    if (index > items.length - 1) setIndex(0);
  }, [items.length, index]);

  useEffect(() => {
    if (!props.autoplay || paused || items.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % items.length);
    }, interval);
    return () => window.clearInterval(timer);
  }, [props.autoplay, paused, items.length, interval]);

  if (items.length === 0) {
    return <div className="block-placeholder">Carrusel sin imágenes</div>;
  }

  const go = (direction) => {
    setIndex((current) => (current + direction + items.length) % items.length);
  };

  return (
    <section
      className={`block-slider block-slider--${effect}`}
      style={{ height }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carrusel"
    >
      {effect === 'slide' ? (
        <div
          className="block-slider__track"
          style={{
            transform: `translateX(-${index * 100}%)`,
            transitionDuration: `${transition}ms`,
          }}
        >
          {items.map((item, itemIndex) => (
            <div className="block-slider__slide" key={item.id || item.url}>
              <img src={item.url} alt={item.alt || ''} loading={itemIndex === 0 ? 'eager' : 'lazy'} />
              {item.caption && <p className="block-slider__caption">{item.caption}</p>}
            </div>
          ))}
        </div>
      ) : (
        items.map((item, itemIndex) => (
          <div
            className={`block-slider__slide block-slider__slide--fade ${itemIndex === index ? 'is-active' : ''}`}
            style={{ transitionDuration: `${transition}ms` }}
            key={item.id || item.url}
          >
            <img src={item.url} alt={item.alt || ''} loading={itemIndex === 0 ? 'eager' : 'lazy'} />
            {item.caption && <p className="block-slider__caption">{item.caption}</p>}
          </div>
        ))
      )}

      {props.showArrows !== false && items.length > 1 && (
        <>
          <button type="button" className="block-slider__arrow block-slider__arrow--prev" onClick={() => go(-1)} aria-label="Anterior">
            ‹
          </button>
          <button type="button" className="block-slider__arrow block-slider__arrow--next" onClick={() => go(1)} aria-label="Siguiente">
            ›
          </button>
        </>
      )}

      {props.showDots !== false && items.length > 1 && (
        <div className="block-slider__dots">
          {items.map((item, itemIndex) => (
            <button
              key={item.id || item.url}
              type="button"
              className={itemIndex === index ? 'is-active' : ''}
              onClick={() => setIndex(itemIndex)}
              aria-label={`Ir a la imagen ${itemIndex + 1}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function GalleryBlock({ props = {} }) {
  const items = Array.isArray(props.items) ? props.items : [];
  const [lightbox, setLightbox] = useState(null);
  const columns = Math.min(6, Math.max(1, Number(props.columns) || 3));
  const gap = Math.max(0, Number(props.gap) || 12);
  const mosaic = props.layout === 'mosaic' && columns > 1;

  useEffect(() => {
    if (lightbox === null) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setLightbox(null);
      if (event.key === 'ArrowRight') setLightbox((current) => (current + 1) % items.length);
      if (event.key === 'ArrowLeft') setLightbox((current) => (current - 1 + items.length) % items.length);
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [lightbox, items.length]);

  if (items.length === 0) return <div className="block-placeholder">Galería sin imágenes</div>;

  return (
    <>
      <div
        className={`block-gallery ${mosaic ? 'block-gallery--mosaic' : ''}`}
        style={{ gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: `${gap}px` }}
      >
        {items.map((item, itemIndex) => (
          <button
            key={item.id || item.url}
            type="button"
            className={`block-gallery__item ${mosaic && itemIndex === 0 ? 'is-featured' : ''}`}
            onClick={() => props.lightbox !== false && setLightbox(itemIndex)}
            aria-label={item.alt || `Abrir imagen ${itemIndex + 1}`}
          >
            <img src={item.url} alt={item.alt || ''} loading="lazy" />
          </button>
        ))}
      </div>

      {lightbox !== null && items[lightbox] && (
        <div className="lightbox" onClick={() => setLightbox(null)} role="dialog" aria-modal="true">
          <button type="button" className="lightbox__close" aria-label="Cerrar">✕</button>
          <button
            type="button"
            className="lightbox__nav lightbox__nav--prev"
            onClick={(event) => {
              event.stopPropagation();
              setLightbox((current) => (current - 1 + items.length) % items.length);
            }}
            aria-label="Anterior"
          >
            ‹
          </button>
          <img
            src={items[lightbox].url}
            alt={items[lightbox].alt || ''}
            onClick={(event) => event.stopPropagation()}
          />
          <button
            type="button"
            className="lightbox__nav lightbox__nav--next"
            onClick={(event) => {
              event.stopPropagation();
              setLightbox((current) => (current + 1) % items.length);
            }}
            aria-label="Siguiente"
          >
            ›
          </button>
        </div>
      )}
    </>
  );
}

function BlockRenderer({ block }) {
  switch (block.type) {
    case 'text':
      return <TextBlock props={block.props} />;
    case 'image':
      return <ImageBlock props={block.props} />;
    case 'columns':
      return <ColumnsBlock props={block.props} />;
    case 'button':
      return <ButtonBlock props={block.props} />;
    case 'slider':
      return <SliderBlock props={block.props} />;
    case 'gallery':
      return <GalleryBlock props={block.props} />;
    case 'form':
      return <PublicForm formId={block.props?.formId} />;
    default:
      return null;
  }
}

export default function RenderEngine({ blocks = [] }) {
  return (
    <div className="render-engine">
      {blocks.map((block) => (
        <BlockRenderer key={block.id} block={block} />
      ))}
    </div>
  );
}
