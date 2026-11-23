import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { Field, Switch, Thumb } from '../admin/ui.jsx';
import { BLOCK_DEFS } from './blockRegistry.js';
import RichText from './RichText.jsx';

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

function ItemsEditor({ items = [], onChange, onPickMedia, label = 'Imágenes' }) {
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

export default function Inspector({
  block,
  onChange,
  onDelete,
  onDuplicate,
  onPickMedia,
  onClose,
}) {
  if (!block) return null;

  const definition = BLOCK_DEFS[block.type];
  const props = block.props ?? {};
  const setProps = (patch) => onChange({ ...block, props: { ...props, ...patch } });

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
              <RichText value={props.html || ''} onChange={(html) => setProps({ html })} />
            </Field>
            <div className="grid-2">
              <Field label="Alineación">
                <select className="input" value={props.align || 'left'} onChange={(event) => setProps({ align: event.target.value })}>
                  <option value="left">Izquierda</option>
                  <option value="center">Centrado</option>
                  <option value="right">Derecha</option>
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
            <Field label="Color del texto">
              <div className="color-row">
                <input
                  type="color"
                  value={props.color || '#111827'}
                  onChange={(event) => setProps({ color: event.target.value })}
                />
                <input
                  className="input"
                  value={props.color || ''}
                  placeholder="Heredar"
                  onChange={(event) => setProps({ color: event.target.value })}
                />
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setProps({ color: '' })}>
                  Auto
                </button>
              </div>
            </Field>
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
