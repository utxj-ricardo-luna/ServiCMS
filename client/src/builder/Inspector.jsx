import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { Field, Switch, Thumb } from '../admin/ui.jsx';
import { BLOCK_DEFS } from './blockRegistry.js';
import RichText from './RichText.jsx';
import { fontFamilyCss } from '../lib/siteTheme.js';

const FLOATING_ACTION_TYPES = [
  ['whatsapp', 'WhatsApp'],
  ['email', 'Correo'],
  ['phone', 'Teléfono'],
  ['facebook', 'Facebook'],
  ['x', 'X'],
  ['instagram', 'Instagram'],
];

const SLIDER_ANIMATIONS = [
  ['none', 'Sin animación'],
  ['fade', 'Aparecer'],
  ['fade-up', 'Aparecer desde abajo'],
  ['slide-left', 'Deslizar desde la izquierda'],
  ['zoom', 'Acercar'],
];

function FontFamilySelect({ value, onChange, customFonts = [], fontError = '' }) {
  return (
    <>
      <select className="input" value={value || 'site'} onChange={(event) => onChange(event.target.value)}>
        <option value="site">Heredar del sitio</option>
        <option value="system">Inter / sistema</option>
        <option value="arial">Arial</option>
        <option value="verdana">Verdana</option>
        <option value="georgia">Georgia</option>
        <option value="times">Times New Roman</option>
        <option value="trebuchet">Trebuchet MS</option>
        {customFonts.map((font) => (
          <option value={`custom:${font.id}`} key={font.id}>{font.name}</option>
        ))}
      </select>
      {fontError && <p className="form-error" role="alert">{fontError}</p>}
    </>
  );
}

function MediaField({ value, onSelect, onClear, onPickMedia }) {
  const pick = () => {
    onPickMedia?.((media) => {
      onSelect?.({
        mediaId: media.id,
        url: media.public_url,
        alt: value?.alt || media.alt_text || '',
      });
    });
  };

  return (
    <div className="media-field">
      {value?.url ? (
        <div className="media-field__preview">
          <img src={value.url} alt={value.alt || ''} />
          <button type="button" className="btn btn--outline btn--sm" onClick={pick}>
            Cambiar
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClear}>
            Quitar
          </button>
        </div>
      ) : (
        <button type="button" className="media-field__empty" onClick={pick}>
          <span>🖼️</span>
          Seleccionar desde la biblioteca
        </button>
      )}
    </div>
  );
}

function MediaAssetField({ value, onSelect, onClear, onPickMedia, type }) {
  const label = type === 'video' ? 'vídeo' : 'audio';
  return (
    <div className="media-field">
      {value?.url ? (
        <div className="media-field__preview">
          <span className="media-field__filename">{value.mediaName || value.url}</span>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => onPickMedia?.((media) => onSelect({
              mediaId: media.id,
              url: media.public_url,
              mimeType: media.mime_type,
              mediaName: media.original_name,
            }), type)}
          >
            Cambiar
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClear}>
            Quitar
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="media-field__empty"
          onClick={() => onPickMedia?.((media) => onSelect({
            mediaId: media.id,
            url: media.public_url,
            mimeType: media.mime_type,
            mediaName: media.original_name,
          }), type)}
        >
          <span>{type === 'video' ? '▶' : '♫'}</span>
          Seleccionar {label} desde la biblioteca
        </button>
      )}
    </div>
  );
}

function ColorControl({ value, onChange, defaultColor = '#ffffff' }) {
  const pickerValue = /^#[\da-f]{6}$/i.test(value || '') ? value : defaultColor;
  return (
    <div className="color-row">
      <input type="color" value={pickerValue} onChange={(event) => onChange(event.target.value)} />
      <input
        className="input"
        value={value || ''}
        placeholder="Automático"
        onChange={(event) => onChange(event.target.value)}
      />
      <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange('')}>
        Auto
      </button>
    </div>
  );
}

function ItemsEditor({
  items = [],
  onChange,
  onPickMedia,
  label = 'Imágenes',
  includeSlideText = false,
  blockId,
}) {
  const [previewWidth, setPreviewWidth] = useState(0);

  useEffect(() => {
    if (!includeSlideText || !blockId || typeof ResizeObserver === 'undefined') return undefined;
    const preview = [...document.querySelectorAll('[data-slider-id]')].find(
      (element) => element.getAttribute('data-slider-id') === blockId
    );
    if (!preview) return undefined;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) setPreviewWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(preview);
    return () => observer.disconnect();
  }, [blockId, includeSlideText]);

  const add = () => {
    onPickMedia?.((media) => {
      onChange([
        ...items,
        {
          id: crypto.randomUUID(),
          mediaId: media.id,
          url: media.public_url,
          alt: media.alt_text || '',
          caption: '',
          ...(includeSlideText ? { blocks: [] } : {}),
        },
      ]);
    });
  };

  const update = (index, patch) => {
    onChange(items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  };

  const remove = (index) => onChange(items.filter((_, itemIndex) => itemIndex !== index));

  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange(copy);
  };

  return (
    <div className="items-editor">
      <div className="items-editor__head">
        <span>{label}</span>
        <span className="badge badge--neutral">{items.length}</span>
      </div>
      {includeSlideText && (
        <p className="items-editor__hint">
          {previewWidth
            ? `Ancho actual del carrusel en el lienzo: ${previewWidth}px. Para una imagen nítida, se recomienda al menos ${previewWidth * 2}px de ancho (2×).`
            : 'Para una imagen nítida, se recomienda un ancho de al menos el doble del ancho del carrusel.'}
        </p>
      )}

      {items.map((item, index) => (
        <div className="items-editor__row" key={item.id || item.url}>
          <Thumb
            media={{ public_url: item.url, thumbnail_url: item.url, mime_type: 'image/jpeg', alt_text: item.alt }}
            size={44}
          />
          <div className="items-editor__fields">
            <input
              className="input input--sm"
              placeholder="Texto alternativo"
              value={item.alt || ''}
              onChange={(event) => update(index, { alt: event.target.value })}
            />
            {includeSlideText && (
              <>
                <input
                  className="input input--sm"
                  placeholder="Título superpuesto"
                  value={item.heading || ''}
                  onChange={(event) => update(index, { heading: event.target.value })}
                />
                <textarea
                  className="input input--sm"
                  rows={2}
                  placeholder="Texto superpuesto"
                  value={item.text || ''}
                  onChange={(event) => update(index, { text: event.target.value })}
                />
                <input
                  className="input input--sm"
                  placeholder="Etiqueta (opcional)"
                  value={item.buttonLabel || ''}
                  onChange={(event) => update(index, { buttonLabel: event.target.value })}
                />
                <Field label="Posición de la imagen">
                  <select
                    className="input input--sm"
                    value={item.imagePosition || 'center center'}
                    onChange={(event) => update(index, { imagePosition: event.target.value })}
                  >
                    <option value="center center">Centro</option>
                    <option value="center top">Centro superior</option>
                    <option value="center bottom">Centro inferior</option>
                  </select>
                </Field>
              </>
            )}
            <input
              className="input input--sm"
              placeholder="Pie de foto / leyenda"
              value={item.caption || ''}
              onChange={(event) => update(index, { caption: event.target.value })}
            />
          </div>
          <div className="items-editor__actions">
            <button type="button" className="icon-btn" onClick={() => move(index, -1)} title="Subir">
              ↑
            </button>
            <button type="button" className="icon-btn" onClick={() => move(index, 1)} title="Bajar">
              ↓
            </button>
            <button type="button" className="icon-btn icon-btn--danger" onClick={() => remove(index)} title="Quitar">
              ✕
            </button>
          </div>
        </div>
      ))}

      <button type="button" className="btn btn--outline btn--sm" onClick={add}>
        + Añadir imagen
      </button>
    </div>
  );
}

function FormPicker({ value, onChange }) {
  const [forms, setForms] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/forms')
      .then((response) => setForms(response.data))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="form-error">{error}</p>;

  return (
    <select className="input" value={value || ''} onChange={(event) => onChange(event.target.value || null)}>
      <option value="">— Selecciona un formulario —</option>
      {forms.map((form) => (
        <option key={form.id} value={form.id}>
          {form.name} {form.is_active ? '' : '(inactivo)'}
        </option>
      ))}
    </select>
  );
}

function CategoryPicker({ value, onChange }) {
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/categories')
      .then((response) => setCategories(response.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (error) return <p className="form-error">{error}</p>;

  return (
    <select
      className="input"
      value={value || ''}
      disabled={loading}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{loading ? 'Cargando categorías…' : '— Selecciona una categoría —'}</option>
      {categories.map((category) => (
        <option key={category.id} value={category.id}>
          {category.title} ({category.page_count ?? 0} páginas)
        </option>
      ))}
    </select>
  );
}

export default function Inspector({
  block,
  onChange,
  onDelete,
  onDuplicate,
  onPickMedia,
  customFonts = [],
  fontError = '',
  onClose,
}) {
  if (!block) return null;

  const definition = BLOCK_DEFS[block.type];
  const props = block.props ?? {};
  const style = block.style ?? {};
  const setProps = (patch) => onChange({ ...block, props: { ...props, ...patch } });
  const setStyle = (patch) => onChange({ ...block, style: { ...style, ...patch } });

  const setColumnCount = (count) => {
    const nextCount = Math.min(4, Math.max(1, Number(count) || 1));
    const current = props.columns ?? [];
    if (nextCount === current.length) return;

    const span = Math.max(1, Math.round(12 / nextCount));
    const next = current.slice(0, nextCount).map((column) => ({ ...column, span }));
    const removedBlocks = current.slice(nextCount).flatMap((column) => column.blocks ?? []);

    if (next.length > 0 && removedBlocks.length > 0) {
      next[next.length - 1].blocks = [...(next[next.length - 1].blocks ?? []), ...removedBlocks];
    }
    while (next.length < nextCount) {
      next.push({ id: crypto.randomUUID(), span, blocks: [] });
    }
    setProps({ columns: next });
  };

  const updateColumnSpan = (columnId, span) => {
    setProps({
      columns: (props.columns ?? []).map((column) =>
        column.id === columnId
          ? { ...column, span: Math.min(12, Math.max(1, Number(span) || 1)) }
          : column
      ),
    });
  };

  const headers = props.headers ?? [];
  const rows = props.rows ?? [];
  const updateTableCell = (rowIndex, cellIndex, patch) => {
    setProps({
      rows: rows.map((row, currentRow) =>
        currentRow === rowIndex
          ? row.map((cell, currentCell) =>
              currentCell === cellIndex ? { ...cell, ...patch } : cell
            )
          : row
      ),
    });
  };
  const addTableColumn = () => {
    if (headers.length >= 12) return;
    setProps({
      headers: [...headers, `Columna ${headers.length + 1}`],
      rows: rows.map((row) => [...row, { id: crypto.randomUUID(), text: '' }]),
    });
  };
  const removeTableColumn = (columnIndex) => {
    if (headers.length <= 1) return;
    setProps({
      headers: headers.filter((_, index) => index !== columnIndex),
      rows: rows.map((row) => row.filter((_, index) => index !== columnIndex)),
    });
  };
  const addTableRow = () => {
    if (rows.length >= 100) return;
    setProps({
      rows: [...rows, headers.map(() => ({ id: crypto.randomUUID(), text: '' }))],
    });
  };
  const floatingItems = Array.isArray(props.items) ? props.items : [];
  const addFloatingAction = (type) => {
    const label = FLOATING_ACTION_TYPES.find(([value]) => value === type)?.[1] ?? '';
    setProps({
      items: [...floatingItems, { id: crypto.randomUUID(), type, label, value: '', enabled: true }],
    });
  };
  const updateFloatingAction = (id, patch) => {
    setProps({
      items: floatingItems.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  };

  return (
    <div className="inspector">
      <div className="inspector__head">
        <div>
          <span className="inspector__type">{definition?.label || block.type}</span>
          <code>{block.id.slice(0, 8)}</code>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} title="Deseleccionar bloque">
          ✕
        </button>
      </div>

      <div className="inspector__body">
        {block.type === 'text' && (
          <>
            <Field label="Contenido">
              <RichText
                value={props.html || ''}
                onChange={(html) => setProps({ html })}
                style={{ fontFamily: fontFamilyCss(props.fontFamily || 'site', customFonts) }}
              />
            </Field>
            <Field label="Tipografía del bloque">
              <FontFamilySelect
                value={props.fontFamily || 'site'}
                onChange={(fontFamily) => setProps({ fontFamily })}
                customFonts={customFonts}
                fontError={fontError}
              />
            </Field>
            <Field label="Animación de entrada">
              <select
                className="input"
                value={props.animation || 'none'}
                onChange={(event) => setProps({ animation: event.target.value })}
              >
                {SLIDER_ANIMATIONS.map(([value, label]) => (
                  <option value={value} key={value}>{label}</option>
                ))}
              </select>
            </Field>
            <div className="grid-2">
              <Field label="Alineación">
                <select className="input" value={props.align || 'left'} onChange={(event) => setProps({ align: event.target.value })}>
                  <option value="left">Izquierda</option>
                  <option value="center">Centrado</option>
                  <option value="right">Derecha</option>
                  <option value="justify">Justificado</option>
                </select>
              </Field>
              <Field label="Tamaño">
                <select className="input" value={props.size || 'md'} onChange={(event) => setProps({ size: event.target.value })}>
                  <option value="sm">Pequeño</option>
                  <option value="md">Normal</option>
                  <option value="lg">Grande</option>
                  <option value="xl">Destacado</option>
                </select>
              </Field>
            </div>
          </>
        )}

        {block.type === 'image' && (
          <>
            <Field label="Imagen">
              <MediaField
                value={props}
                onSelect={(patch) => setProps(patch)}
                onClear={() => setProps({ mediaId: null, url: '' })}
                onPickMedia={onPickMedia}
              />
            </Field>
            <Field label="Texto alternativo (accesibilidad)">
              <input className="input" value={props.alt || ''} onChange={(event) => setProps({ alt: event.target.value })} />
            </Field>
            <Field label="Pie de foto">
              <input className="input" value={props.caption || ''} onChange={(event) => setProps({ caption: event.target.value })} />
            </Field>
            <div className="grid-2">
              <Field label="Ancho">
                <select
                  className="input"
                  value={props.widthMode || 'auto'}
                  onChange={(event) => setProps({ widthMode: event.target.value })}
                >
                  <option value="auto">Automático según contenedor</option>
                  <option value="container">Todo el contenedor</option>
                  <option value="percent">Por porcentaje</option>
                  <option value="pixels">Por píxeles</option>
                </select>
              </Field>
              <Field
                label={`Ancho en píxeles: ${Math.min(3000, Math.max(1, Number(props.widthPx) || 800))} px`}
                help="Al cambiar este valor, el ancho se configura en píxeles."
              >
                <input
                  className="input"
                  type="number"
                  min="1"
                  max="3000"
                  step="1"
                  value={Math.min(3000, Math.max(1, Number(props.widthPx) || 800))}
                  onChange={(event) =>
                    setProps({ widthMode: 'pixels', widthPx: Number(event.target.value) || 1 })
                  }
                />
              </Field>
            </div>
            {props.widthMode === 'percent' && (
              <Field label={`Ancho: ${Math.min(100, Math.max(10, Number(props.widthPercent) || 100))}%`}>
                <input
                  type="range"
                  min="10"
                  max="100"
                  step="1"
                  value={Math.min(100, Math.max(10, Number(props.widthPercent) || 100))}
                  onChange={(event) => setProps({ widthPercent: Number(event.target.value) })}
                />
              </Field>
            )}
            {props.widthMode === 'pixels' && (
              <p className="field__help">La imagen conserva su proporción y se ajusta si la pantalla es más estrecha.</p>
            )}
            <div className="grid-2">
              <Field label="Enlace">
                <input className="input" value={props.href || ''} placeholder="/pagina o https://…" onChange={(event) => setProps({ href: event.target.value })} />
              </Field>
              <Field label="Abrir en">
                <select className="input" value={props.target || '_self'} onChange={(event) => setProps({ target: event.target.value })}>
                  <option value="_self">Misma pestaña</option>
                  <option value="_blank">Nueva pestaña</option>
                </select>
              </Field>
            </div>
          </>
        )}

        {block.type === 'video' && (
          <>
            <Field label="Origen del vídeo">
              <select
                className="input"
                value={props.source || 'media'}
                onChange={(event) => setProps({ source: event.target.value })}
              >
                <option value="media">Biblioteca de medios</option>
                <option value="youtube">YouTube</option>
              </select>
            </Field>
            {props.source === 'youtube' ? (
              <Field label="URL de YouTube">
                <input
                  type="url"
                  className="input"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={props.youtubeUrl || ''}
                  onChange={(event) => setProps({ youtubeUrl: event.target.value })}
                />
              </Field>
            ) : (
              <Field label="Archivo de vídeo">
                <MediaAssetField
                  value={props}
                  type="video"
                  onSelect={(patch) => setProps(patch)}
                  onClear={() => setProps({ mediaId: null, url: '', mimeType: '', mediaName: '' })}
                  onPickMedia={onPickMedia}
                />
              </Field>
            )}
            <Field label="Título accesible (opcional)">
              <input
                className="input"
                value={props.title || ''}
                onChange={(event) => setProps({ title: event.target.value })}
              />
            </Field>
          </>
        )}

        {block.type === 'audio' && (
          <>
            <Field label="Archivo de audio">
              <MediaAssetField
                value={props}
                type="audio"
                onSelect={(patch) => setProps(patch)}
                onClear={() => setProps({ mediaId: null, url: '', mimeType: '', mediaName: '' })}
                onPickMedia={onPickMedia}
              />
            </Field>
            <Field label="Título accesible (opcional)">
              <input
                className="input"
                value={props.title || ''}
                onChange={(event) => setProps({ title: event.target.value })}
              />
            </Field>
          </>
        )}

        {block.type === 'button' && (
          <>
            <Field label="Texto del botón">
              <input className="input" value={props.label || ''} onChange={(event) => setProps({ label: event.target.value })} />
            </Field>
            <Field label="Enlace" help="Interno (/contacto) o externo (https://…)">
              <input className="input" value={props.href || ''} onChange={(event) => setProps({ href: event.target.value })} />
            </Field>
            <div className="grid-2">
              <Field label="Estilo">
                <select className="input" value={props.variant || 'primary'} onChange={(event) => setProps({ variant: event.target.value })}>
                  <option value="primary">Primario</option>
                  <option value="secondary">Secundario</option>
                  <option value="outline">Contorno</option>
                  <option value="dark">Oscuro</option>
                </select>
              </Field>
              <Field label="Alineación">
                <select className="input" value={props.align || 'left'} onChange={(event) => setProps({ align: event.target.value })}>
                  <option value="left">Izquierda</option>
                  <option value="center">Centrado</option>
                  <option value="right">Derecha</option>
                </select>
              </Field>
              <Field label="Alineación vertical">
                <select
                  className="input"
                  value={props.verticalAlign || 'top'}
                  onChange={(event) => setProps({ verticalAlign: event.target.value })}
                >
                  <option value="top">Arriba</option>
                  <option value="center">Centro</option>
                  <option value="bottom">Abajo</option>
                </select>
              </Field>
              <Field label={`Grosor del borde: ${Math.min(8, Math.max(0, Number(props.borderWidth ?? 1)))} px`}>
                <input
                  type="range"
                  min="0"
                  max="8"
                  step="1"
                  value={Math.min(8, Math.max(0, Number(props.borderWidth ?? 1)))}
                  onChange={(event) => setProps({ borderWidth: Number(event.target.value) })}
                />
              </Field>
            </div>
            <Field label="Color del borde">
              <ColorControl
                value={props.borderColor || ''}
                onChange={(borderColor) => setProps({ borderColor })}
              />
            </Field>
            <Field label="Icono o imagen del botón">
              <input
                className="input"
                value={props.iconName || ''}
                placeholder="Icono Material, por ejemplo: star"
                onChange={(event) => setProps({ iconName: event.target.value, iconUrl: '', iconAlt: '' })}
              />
              <div className="media-field">
                {props.iconUrl ? (
                  <div className="media-field__preview">
                    <img src={props.iconUrl} alt={props.iconAlt || ''} />
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      onClick={() =>
                        onPickMedia?.((media) =>
                          setProps({ iconUrl: media.public_url, iconAlt: media.alt_text || '' })
                        )
                      }
                    >
                      Cambiar imagen
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => setProps({ iconUrl: '', iconAlt: '' })}
                    >
                      Quitar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="media-field__empty"
                    onClick={() =>
                      onPickMedia?.((media) =>
                        setProps({ iconUrl: media.public_url, iconAlt: media.alt_text || '', iconName: '' })
                      )
                    }
                  >
                    🖼️ Añadir imagen
                  </button>
                )}
              </div>
            </Field>
            <Field label="Color de fondo">
              <ColorControl
                value={props.backgroundColor}
                onChange={(backgroundColor) => setProps({ backgroundColor })}
              />
            </Field>
            <Field label="Color del texto">
              <ColorControl
                value={props.textColor}
                onChange={(textColor) => setProps({ textColor })}
                defaultColor="#ffffff"
              />
            </Field>
            <div className="grid-2">
              <Field label="Fondo al pasar el cursor">
                <ColorControl
                  value={props.hoverBackgroundColor || ''}
                  onChange={(hoverBackgroundColor) => setProps({ hoverBackgroundColor })}
                />
              </Field>
              <Field label="Texto al pasar el cursor">
                <ColorControl
                  value={props.hoverTextColor || ''}
                  onChange={(hoverTextColor) => setProps({ hoverTextColor })}
                />
              </Field>
            </div>
            <Field label="Abrir en">
              <select className="input" value={props.target || '_self'} onChange={(event) => setProps({ target: event.target.value })}>
                <option value="_self">Misma pestaña</option>
                <option value="_blank">Nueva pestaña</option>
              </select>
            </Field>
          </>
        )}

        {block.type === 'slider' && (
          <>
            <ItemsEditor
              items={props.items ?? []}
              onChange={(items) => setProps({ items })}
              onPickMedia={onPickMedia}
              label="Diapositivas"
              includeSlideText
              blockId={block.id}
            />
            <div className="grid-2">
              <Field label="Efecto">
                <select className="input" value={props.effect || 'slide'} onChange={(event) => setProps({ effect: event.target.value })}>
                  <option value="slide">Deslizar</option>
                  <option value="fade">Fundido</option>
                </select>
              </Field>
              <Field label="Altura (px)">
                <input type="number" min="160" max="900" className="input" value={props.height ?? 460} onChange={(event) => setProps({ height: Number(event.target.value) })} />
              </Field>
              <Field label="Intervalo (ms)">
                <input type="number" min="1200" step="100" className="input" value={props.interval ?? 5000} onChange={(event) => setProps({ interval: Number(event.target.value) })} />
              </Field>
              <Field label="Transición (ms)">
                <input type="number" min="100" step="50" className="input" value={props.transition ?? 600} onChange={(event) => setProps({ transition: Number(event.target.value) })} />
              </Field>
              <Field label="Color de la capa">
                <ColorControl
                  value={props.overlayColor ?? '#000000'}
                  onChange={(overlayColor) => setProps({ overlayColor })}
                  defaultColor="#000000"
                />
              </Field>
            </div>
            <Field label={`Opacidad de la capa: ${Math.min(100, Math.max(0, Number(props.overlayAlpha ?? 0)))}%`}>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={Math.min(100, Math.max(0, Number(props.overlayAlpha ?? 0)))}
                onChange={(event) => setProps({ overlayAlpha: Number(event.target.value) })}
              />
            </Field>
            <div className="grid-2">
              <Field label="Alineación del texto">
                <select
                  className="input"
                  value={props.overlayTextAlign || 'left'}
                  onChange={(event) => setProps({ overlayTextAlign: event.target.value })}
                >
                  <option value="left">Izquierda</option>
                  <option value="center">Centrado</option>
                  <option value="right">Derecha</option>
                </select>
              </Field>
              <Field label="Posición del texto">
                <select
                  className="input"
                  value={props.overlayTextPosition || 'bottom'}
                  onChange={(event) => setProps({ overlayTextPosition: event.target.value })}
                >
                  <option value="top">Arriba</option>
                  <option value="center">Centro</option>
                  <option value="bottom">Abajo</option>
                </select>
              </Field>
              <Field label="Tamaño del texto">
                <select
                  className="input"
                  value={props.overlayTextSize || 'md'}
                  onChange={(event) => setProps({ overlayTextSize: event.target.value })}
                >
                  <option value="sm">Pequeño</option>
                  <option value="md">Normal</option>
                  <option value="lg">Grande</option>
                  <option value="xl">Extra grande</option>
                </select>
              </Field>
              <Field label="Tipografía">
                <FontFamilySelect
                  value={props.overlayFontFamily || 'system'}
                  onChange={(overlayFontFamily) => setProps({ overlayFontFamily })}
                  customFonts={customFonts}
                  fontError={fontError}
                />
              </Field>
            </div>
            <div className="grid-2">
              <Field label={`Tamaño del título (${props.overlayHeadingSize ?? 36}px)`}>
                <input
                  type="range"
                  min="14"
                  max="64"
                  value={Math.min(64, Math.max(14, Number(props.overlayHeadingSize) || 36))}
                  onChange={(event) => setProps({ overlayHeadingSize: Number(event.target.value) })}
                />
              </Field>
              <Field label={`Tamaño del texto (${props.overlayBodySize ?? 18}px)`}>
                <input
                  type="range"
                  min="10"
                  max="40"
                  value={Math.min(40, Math.max(10, Number(props.overlayBodySize) || 18))}
                  onChange={(event) => setProps({ overlayBodySize: Number(event.target.value) })}
                />
              </Field>
              <Field label="Animación del título">
                <select
                  className="input"
                  value={props.overlayHeadingAnimation || 'none'}
                  onChange={(event) => setProps({ overlayHeadingAnimation: event.target.value })}
                >
                  {SLIDER_ANIMATIONS.map(([value, label]) => (
                    <option value={value} key={value}>{label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Animación del texto">
                <select
                  className="input"
                  value={props.overlayBodyAnimation || 'none'}
                  onChange={(event) => setProps({ overlayBodyAnimation: event.target.value })}
                >
                  {SLIDER_ANIMATIONS.map(([value, label]) => (
                    <option value={value} key={value}>{label}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="switch-stack">
              <Switch checked={props.autoplay !== false} onChange={(value) => setProps({ autoplay: value })} label="Reproducción automática" />
              <Switch checked={props.showArrows !== false} onChange={(value) => setProps({ showArrows: value })} label="Mostrar flechas" />
              <Switch checked={props.showDots !== false} onChange={(value) => setProps({ showDots: value })} label="Mostrar indicadores" />
            </div>
          </>
        )}

        {block.type === 'gallery' && (
          <>
            <ItemsEditor
              items={props.items ?? []}
              onChange={(items) => setProps({ items })}
              onPickMedia={onPickMedia}
            />
            <div className="grid-2">
              <Field label="Columnas">
                <input type="number" min="1" max="6" className="input" value={props.columns ?? 3} onChange={(event) => setProps({ columns: Number(event.target.value) })} />
              </Field>
              <Field label="Separación (px)">
                <input type="number" min="0" max="80" className="input" value={props.gap ?? 12} onChange={(event) => setProps({ gap: Number(event.target.value) })} />
              </Field>
            </div>
            <Field label="Disposición">
              <select className="input" value={props.layout || 'grid'} onChange={(event) => setProps({ layout: event.target.value })}>
                <option value="grid">Cuadrícula uniforme</option>
                <option value="mosaic">Mosaico (primera destacada)</option>
              </select>
            </Field>
            <Switch checked={props.lightbox !== false} onChange={(value) => setProps({ lightbox: value })} label="Abrir imágenes en lightbox" />
          </>
        )}

        {block.type === 'category' && (
          <>
            <Field label="Categoría">
              <CategoryPicker
                value={props.categoryId}
                onChange={(categoryId) => setProps({ categoryId })}
              />
            </Field>
            <div className="grid-2">
              <Field label="Columnas">
                <input
                  type="number"
                  min="1"
                  max="6"
                  className="input"
                  value={Math.min(6, Math.max(1, Number(props.columns) || 3))}
                  onChange={(event) =>
                    setProps({ columns: Math.min(6, Math.max(1, Number(event.target.value) || 1)) })
                  }
                />
              </Field>
              <Field label="Tamaño de tarjeta">
                <select
                  className="input"
                  value={props.cardSize || 'medium'}
                  onChange={(event) => setProps({ cardSize: event.target.value })}
                >
                  <option value="compact">Compacta</option>
                  <option value="medium">Mediana</option>
                  <option value="large">Grande</option>
                </select>
              </Field>
              <Field label="Diseño">
                <select
                  className="input"
                  value={props.cardStyle || 'elevated'}
                  onChange={(event) => setProps({ cardStyle: event.target.value })}
                >
                  <option value="elevated">Con sombra</option>
                  <option value="outlined">Con borde</option>
                  <option value="soft">Suave</option>
                </select>
              </Field>
              <Field label="Radio de borde (px)">
                <input
                  type="number"
                  min="0"
                  max="40"
                  className="input"
                  value={Math.min(40, Math.max(0, Number(props.cardRadius ?? 12)))}
                  onChange={(event) =>
                    setProps({ cardRadius: Math.min(40, Math.max(0, Number(event.target.value) || 0)) })
                  }
                />
              </Field>
            </div>
            <div className="switch-stack">
              <Switch
                checked={props.showImage !== false}
                onChange={(showImage) => setProps({ showImage })}
                label="Mostrar imagen de la página"
              />
              {props.showImage !== false && (
                <Field label={`Altura de imagen: ${Math.min(360, Math.max(80, Number(props.imageHeight) || 180))} px`}>
                  <input
                    type="range"
                    min="80"
                    max="360"
                    step="10"
                    value={Math.min(360, Math.max(80, Number(props.imageHeight) || 180))}
                    onChange={(event) => setProps({ imageHeight: Number(event.target.value) })}
                  />
                </Field>
              )}
              <Switch
                checked={props.showExcerpt !== false}
                onChange={(showExcerpt) => setProps({ showExcerpt })}
                label="Mostrar descripción de la página"
              />
              <Switch
                checked={props.showCategoryIntro !== false}
                onChange={(showCategoryIntro) => setProps({ showCategoryIntro })}
                label="Mostrar título y descripción de categoría"
              />
            </div>
          </>
        )}

        {block.type === 'form' && (
          <>
            <Field label="Formulario" help="Se gestiona en Formularios">
              <FormPicker value={props.formId} onChange={(formId) => setProps({ formId })} />
            </Field>
            <Field label="Alineación">
              <select className="input" value={props.align || 'left'} onChange={(event) => setProps({ align: event.target.value })}>
                <option value="left">Izquierda</option>
                <option value="center">Centrado</option>
              </select>
            </Field>
          </>
        )}

        {block.type === 'columns' && (
          <>
            <Field label="Número de columnas">
              <select className="input" value={(props.columns ?? []).length} onChange={(event) => setColumnCount(event.target.value)}>
                {[1, 2, 3, 4].map((count) => (
                  <option key={count} value={count}>
                    {count} columna{count > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Separación (px)">
              <input type="number" min="0" max="120" className="input" value={props.gap ?? 24} onChange={(event) => setProps({ gap: Number(event.target.value) })} />
            </Field>
            <div className="column-spans">
              {(props.columns ?? []).map((column, index) => (
                <div className="column-spans__row" key={column.id}>
                  <span>Columna {index + 1}</span>
                  <input
                    type="range"
                    min="1"
                    max="12"
                    value={column.span || 6}
                    onChange={(event) => updateColumnSpan(column.id, event.target.value)}
                  />
                  <code>{column.span || 6}/12</code>
                </div>
              ))}
            </div>
          </>
        )}

        {block.type === 'table' && (
          <>
            <Field label="Título de la tabla">
              <input
                className="input"
                value={props.caption || ''}
                onChange={(event) => setProps({ caption: event.target.value })}
              />
            </Field>
            <Switch
              checked={props.showHeader !== false}
              onChange={(showHeader) => setProps({ showHeader })}
              label="Mostrar encabezados"
            />
            <div className="table-editor">
              <div className="table-editor__heading">
                <strong>Columnas y encabezados</strong>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={addTableColumn}
                  disabled={headers.length >= 12}
                >
                  + Columna
                </button>
              </div>
              {headers.map((header, columnIndex) => (
                <div className="table-editor__header" key={`header-${columnIndex}`}>
                  <input
                    className="input input--sm"
                    aria-label={`Encabezado de columna ${columnIndex + 1}`}
                    value={header}
                    onChange={(event) =>
                      setProps({
                        headers: headers.map((item, index) =>
                          index === columnIndex ? event.target.value : item
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    title="Quitar columna"
                    aria-label={`Quitar columna ${columnIndex + 1}`}
                    disabled={headers.length <= 1}
                    onClick={() => removeTableColumn(columnIndex)}
                  >
                    ✕
                  </button>
                </div>
              ))}

              <strong className="table-editor__rows-title">Contenido de las celdas</strong>
              {rows.map((row, rowIndex) => (
                <div className="table-editor__row" key={`row-${rowIndex}`}>
                  <div className="table-editor__row-title">
                    <span>Fila {rowIndex + 1}</span>
                    <button
                      type="button"
                      className="icon-btn icon-btn--danger"
                      title="Quitar fila"
                      aria-label={`Quitar fila ${rowIndex + 1}`}
                      onClick={() => setProps({ rows: rows.filter((_, index) => index !== rowIndex) })}
                    >
                      ✕
                    </button>
                  </div>
                  {headers.map((_, cellIndex) => {
                    const cell = row[cellIndex] ?? {};
                    return (
                      <div className="table-editor__cell" key={cell.id || cellIndex}>
                        <label>Fila {rowIndex + 1} · {headers[cellIndex] || `Columna ${cellIndex + 1}`}</label>
                        <textarea
                          className="input"
                          rows={2}
                          value={cell.text || ''}
                          onChange={(event) =>
                            updateTableCell(rowIndex, cellIndex, { text: event.target.value })
                          }
                        />
                        {cell.imageUrl && (
                          <div className="table-editor__image">
                            <img src={cell.imageUrl} alt={cell.imageAlt || ''} />
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              onClick={() =>
                                updateTableCell(rowIndex, cellIndex, { imageUrl: '', imageAlt: '' })
                              }
                            >
                              Quitar imagen
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          className="btn btn--outline btn--sm"
                          onClick={() =>
                            onPickMedia?.((media) =>
                              updateTableCell(rowIndex, cellIndex, {
                                imageUrl: media.public_url,
                                imageAlt: media.alt_text || '',
                              })
                            )
                          }
                        >
                          {cell.imageUrl ? 'Cambiar imagen' : '+ Añadir imagen'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={addTableRow}
                disabled={rows.length >= 100}
              >
                + Añadir fila
              </button>
              <p className="table-editor__hint">
                También puedes arrastrar bloques desde la paleta directamente a una celda.
              </p>
            </div>

            <div className="grid-2">
              <Field label="Grosor del borde (px)">
                <input
                  type="number"
                  min="0"
                  max="8"
                  className="input"
                  value={props.borderWidth ?? 1}
                  onChange={(event) =>
                    setProps({ borderWidth: Math.min(8, Math.max(0, Number(event.target.value) || 0)) })
                  }
                />
              </Field>
              <Field label="Relleno de celda (px)">
                <input
                  type="number"
                  min="0"
                  max="48"
                  className="input"
                  value={props.cellPadding ?? 10}
                  onChange={(event) =>
                    setProps({ cellPadding: Math.min(48, Math.max(0, Number(event.target.value) || 0)) })
                  }
                />
              </Field>
            </div>
            <Field label="Color del borde">
              <ColorControl
                value={props.borderColor || '#d1d5db'}
                onChange={(borderColor) => setProps({ borderColor })}
                defaultColor="#d1d5db"
              />
            </Field>
            <div className="grid-2">
              <Field label="Fondo del encabezado">
                <ColorControl
                  value={props.headerBackground || '#f3f4f6'}
                  onChange={(headerBackground) => setProps({ headerBackground })}
                  defaultColor="#f3f4f6"
                />
              </Field>
              <Field label="Fondo de celdas">
                <ColorControl
                  value={props.cellBackground || '#ffffff'}
                  onChange={(cellBackground) => setProps({ cellBackground })}
                  defaultColor="#ffffff"
                />
              </Field>
            </div>
            <Field label="Alineación del contenido">
              <select
                className="input"
                value={props.align || 'left'}
                onChange={(event) => setProps({ align: event.target.value })}
              >
                <option value="left">Izquierda</option>
                <option value="center">Centrado</option>
                <option value="right">Derecha</option>
              </select>
            </Field>
            <Switch
              checked={props.zebra !== false}
              onChange={(zebra) => setProps({ zebra })}
              label="Alternar color de filas"
            />
          </>
        )}

        {block.type === 'divider' && (
          <>
            <Field label="Diseño del separador">
              <select
                className="input"
                value={props.design || 'line'}
                onChange={(event) => setProps({ design: event.target.value })}
              >
                <option value="line">Línea</option>
                <option value="wave">Onda</option>
                <option value="dots">Puntos</option>
                <option value="zigzag">Zigzag</option>
                <option value="gradient">Degradado</option>
              </select>
            </Field>
            {(!props.design || props.design === 'line') && (
              <Field label="Estilo de línea">
              <select
                className="input"
                value={props.style || 'solid'}
                onChange={(event) => setProps({ style: event.target.value })}
              >
                <option value="solid">Continua</option>
                <option value="dashed">Discontinua</option>
                <option value="dotted">Punteada</option>
                <option value="double">Doble</option>
              </select>
              </Field>
            )}
            <Field label="Color">
              <ColorControl
                value={props.color || '#d1d5db'}
                onChange={(color) => setProps({ color })}
                defaultColor="#d1d5db"
              />
            </Field>
            <div className="grid-2">
              <Field label={`Ancho: ${Math.min(100, Math.max(10, Number(props.width) || 100))}%`}>
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={Math.min(100, Math.max(10, Number(props.width) || 100))}
                  onChange={(event) => setProps({ width: Number(event.target.value) })}
                />
              </Field>
              <Field label="Grosor (px)">
                <input
                  type="number"
                  min="1"
                  max="12"
                  className="input"
                  value={props.thickness ?? 1}
                  onChange={(event) => setProps({ thickness: Number(event.target.value) })}
                />
              </Field>
              <Field label="Separación vertical (px)">
                <input
                  type="number"
                  min="0"
                  max="120"
                  className="input"
                  value={props.spacing ?? 16}
                  onChange={(event) => setProps({ spacing: Number(event.target.value) })}
                />
              </Field>
            </div>
          </>
        )}

        {block.type === 'floatingActions' && (
          <>
            <Field label="Posición en pantalla">
              <select
                className="input"
                value={props.position || 'right-bottom'}
                onChange={(event) => setProps({ position: event.target.value })}
              >
                <option value="left-top">Arriba a la izquierda</option>
                <option value="center-top">Arriba al centro</option>
                <option value="right-top">Arriba a la derecha</option>
                <option value="left-center">Centro a la izquierda</option>
                <option value="right-center">Centro a la derecha</option>
                <option value="left-bottom">Abajo a la izquierda</option>
                <option value="center-bottom">Abajo al centro</option>
                <option value="right-bottom">Abajo a la derecha</option>
                <option value="custom">Ubicación exacta</option>
              </select>
            </Field>
            {props.position === 'custom' && (
              <div className="grid-2">
                <Field label={`Posición horizontal: ${Math.min(98, Math.max(2, Number(props.customXPercent) || 50))}%`}>
                  <input
                    type="range"
                    min="2"
                    max="98"
                    value={Math.min(98, Math.max(2, Number(props.customXPercent) || 50))}
                    onChange={(event) => setProps({ customXPercent: Number(event.target.value) })}
                  />
                </Field>
                <Field label={`Posición vertical: ${Math.min(98, Math.max(2, Number(props.customYPercent) || 50))}%`}>
                  <input
                    type="range"
                    min="2"
                    max="98"
                    value={Math.min(98, Math.max(2, Number(props.customYPercent) || 50))}
                    onChange={(event) => setProps({ customYPercent: Number(event.target.value) })}
                  />
                </Field>
              </div>
            )}
            <Field label="Disposición">
              <select
                className="input"
                value={props.direction || 'vertical'}
                onChange={(event) => setProps({ direction: event.target.value })}
              >
                <option value="vertical">Vertical</option>
                <option value="horizontal">Horizontal</option>
              </select>
            </Field>
            <div className="floating-actions-editor">
              {floatingItems.map((item) => {
                const isSocial = ['facebook', 'x', 'instagram'].includes(item.type);
                const inputType = item.type === 'email' ? 'email' : isSocial ? 'url' : 'tel';
                return (
                  <div className="floating-actions-editor__item" key={item.id}>
                    <div className="floating-actions-editor__head">
                      <strong>{item.label || item.type}</strong>
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        title="Quitar acción"
                        onClick={() =>
                          setProps({ items: floatingItems.filter((action) => action.id !== item.id) })
                        }
                      >
                        ✕
                      </button>
                    </div>
                    <Field label="Tipo">
                      <select
                        className="input"
                        value={item.type}
                        onChange={(event) => {
                          const type = event.target.value;
                          const label = FLOATING_ACTION_TYPES.find(([value]) => value === type)?.[1] ?? '';
                          updateFloatingAction(item.id, { type, label, value: '' });
                        }}
                      >
                        {FLOATING_ACTION_TYPES.map(([value, label]) => (
                          <option value={value} key={value}>{label}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Texto del botón">
                      <input
                        className="input"
                        value={item.label || ''}
                        maxLength={80}
                        onChange={(event) => updateFloatingAction(item.id, { label: event.target.value })}
                      />
                    </Field>
                    <Field label="Icono" help="Usa un emoji, símbolo o nombre de Material Symbols, por ejemplo: home.">
                      <input
                        className="input"
                        value={item.icon ?? ''}
                        maxLength={40}
                        placeholder="Automático"
                        onChange={(event) => updateFloatingAction(item.id, { icon: event.target.value })}
                      />
                    </Field>
                    <Field label="Color de fondo del botón">
                      <ColorControl
                        value={item.backgroundColor ?? ''}
                        defaultColor="#4f46e5"
                        onChange={(backgroundColor) =>
                          updateFloatingAction(item.id, { backgroundColor })
                        }
                      />
                    </Field>
                    <Field label={isSocial ? 'URL del perfil' : item.type === 'email' ? 'Correo' : 'Teléfono'}>
                      <input
                        type={inputType}
                        className="input"
                        placeholder={
                          item.type === 'whatsapp' || item.type === 'phone'
                            ? '+521234567890'
                            : item.type === 'email'
                              ? 'hola@ejemplo.com'
                              : 'https://…'
                        }
                        value={item.value || ''}
                        onChange={(event) => updateFloatingAction(item.id, { value: event.target.value })}
                      />
                    </Field>
                    <Switch
                      checked={item.enabled !== false}
                      onChange={(enabled) => updateFloatingAction(item.id, { enabled })}
                      label="Mostrar botón"
                    />
                  </div>
                );
              })}
            </div>
            <div className="floating-actions-editor__add">
              {FLOATING_ACTION_TYPES.map(([type, label]) => (
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  key={type}
                  onClick={() => addFloatingAction(type)}
                  disabled={floatingItems.length >= 12}
                >
                  + {label}
                </button>
              ))}
            </div>
          </>
        )}

        <hr className="separator" />
        <h4 className="inspector__section-title">Estilo del bloque</h4>
        <Field label="Color de fondo">
          <ColorControl value={style.background} onChange={(background) => setStyle({ background })} />
        </Field>
        <Field label="Imagen de fondo">
          <MediaField
            value={{ url: style.backgroundImageUrl, alt: '' }}
            onSelect={(media) =>
              setStyle({ backgroundImageUrl: media.url, backgroundMediaId: media.mediaId })
            }
            onClear={() => setStyle({ backgroundImageUrl: '', backgroundMediaId: null })}
            onPickMedia={onPickMedia}
          />
        </Field>
        <div className="grid-2">
          <Field label="Bordes redondeados (px)">
            <input
              type="number"
              min="0"
              max="120"
              className="input"
              value={style.radius ?? ''}
              placeholder="Predeterminado"
              onChange={(event) =>
                setStyle({ radius: event.target.value === '' ? null : Number(event.target.value) })
              }
            />
          </Field>
          <Field label="Relleno interno (px)">
            <input
              type="number"
              min="0"
              max="160"
              className="input"
              value={style.padding ?? ''}
              placeholder="Predeterminado"
              onChange={(event) =>
                setStyle({ padding: event.target.value === '' ? null : Number(event.target.value) })
              }
            />
          </Field>
        </div>
        <Field label="Separación inferior (px)" help="Usa 0 para juntar este bloque con el siguiente.">
          <input
            type="number"
            min="0"
            max="160"
            className="input"
            value={style.spacing ?? ''}
            placeholder="Predeterminada"
            onChange={(event) =>
              setStyle({ spacing: event.target.value === '' ? null : Number(event.target.value) })
            }
          />
        </Field>
      </div>

      <div className="inspector__footer">
        <button type="button" className="btn btn--outline btn--sm" onClick={() => onDuplicate(block.id)}>
          ⧉ Duplicar
        </button>
        <button type="button" className="btn btn--danger btn--sm" onClick={() => onDelete(block.id)}>
          🗑 Eliminar
        </button>
      </div>
    </div>
  );
}
