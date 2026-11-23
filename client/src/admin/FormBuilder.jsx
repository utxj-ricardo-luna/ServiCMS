import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { api } from '../lib/api.js';
import { Badge, Field, Loading, Notice, Switch } from './ui.jsx';

const FIELD_TYPES = {
  text: { label: 'Texto', icon: 'T', defaultLabel: 'Nombre completo', hint: 'Una línea de texto' },
  email: { label: 'Email', icon: '@', defaultLabel: 'Email', hint: 'Validación de correo' },
  tel: { label: 'Teléfono', icon: '☎', defaultLabel: 'Teléfono', hint: 'Número telefónico' },
  number: { label: 'Número', icon: '#', defaultLabel: 'Cantidad', hint: 'Solo valores numéricos' },
  textarea: { label: 'Área de texto', icon: '¶', defaultLabel: 'Mensaje', hint: 'Texto largo multilínea' },
  file: { label: 'Archivo', icon: '📎', defaultLabel: 'Adjunto', hint: 'Subida de archivos (máx. 5)' },
  select: { label: 'Desplegable', icon: '▾', defaultLabel: 'Selecciona una opción', hint: 'Opciones predefinidas' },
  checkbox: { label: 'Casilla', icon: '☑', defaultLabel: 'Acepto los términos', hint: 'Confirmación booleana' },
  date: { label: 'Fecha', icon: '◷', defaultLabel: 'Fecha', hint: 'Selector de fecha' },
};

const PALETTE_ORDER = ['text', 'email', 'tel', 'number', 'textarea', 'file', 'select', 'checkbox', 'date'];

function slugify(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

function createField(type) {
  const definition = FIELD_TYPES[type] ?? FIELD_TYPES.text;
  return {
    id: crypto.randomUUID(),
    type: FIELD_TYPES[type] ? type : 'text',
    name: slugify(definition.defaultLabel),
    label: definition.defaultLabel,
    placeholder: '',
    help: '',
    required: false,
    width: '100',
    options: type === 'select' ? ['Opción 1', 'Opción 2'] : [],
    accept: type === 'file' ? 'image/*,application/pdf' : '',
  };
}

function PaletteField({ type }) {
  const definition = FIELD_TYPES[type];
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${type}`,
    data: { type: 'palette', fieldType: type },
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      className={`palette-field ${isDragging ? 'is-dragging' : ''}`}
      {...attributes}
      {...listeners}
      title={`${definition.hint} — arrastra al formulario`}
    >
      <span className="palette-field__icon">{definition.icon}</span>
      <span>
        <strong>{definition.label}</strong>
        <small>{definition.hint}</small>
      </span>
    </button>
  );
}

function FieldPreview({ field }) {
  if (field.type === 'textarea') {
    return <textarea className="input" rows={2} placeholder={field.placeholder || field.label} readOnly />;
  }
  if (field.type === 'select') {
    return (
      <select className="input" disabled>
        <option>{field.placeholder || 'Selecciona una opción'}</option>
        {(field.options ?? []).map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    );
  }
  if (field.type === 'checkbox') {
    return (
      <span className="checkbox-row">
        <input type="checkbox" disabled /> <span>{field.placeholder || field.label}</span>
      </span>
    );
  }
  if (field.type === 'file') {
    return <input className="input" type="file" disabled />;
  }
  return (
    <input
      className="input"
      type={field.type === 'date' ? 'date' : field.type}
      placeholder={field.placeholder || field.label}
      readOnly
    />
  );
}

function SortableField({ field, selected, onSelect, onDelete, onDuplicate }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: field.id,
    data: { type: 'field' },
  });
  const definition = FIELD_TYPES[field.type] ?? FIELD_TYPES.text;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`form-field-card ${selected ? 'is-selected' : ''} ${isDragging ? 'is-dragging' : ''}`}
      onMouseDown={(event) => {
        event.stopPropagation();
        onSelect(field.id);
      }}
    >
      <div className="form-field-card__bar">
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="block-node__handle"
          {...attributes}
          {...listeners}
          aria-label={`Mover campo ${field.label}`}
        >
          ⠿ {definition.label}
        </button>
        <div className="block-node__actions">
          {field.required && <Badge tone="warning">Obligatorio</Badge>}
          <button type="button" title="Duplicar campo" onClick={() => onDuplicate(field.id)}>
            ⧉
          </button>
          <button type="button" title="Eliminar campo" onClick={() => onDelete(field.id)}>
            🗑
          </button>
        </div>
      </div>
      <div className="form-field-card__body" style={{ width: `${field.width || 100}%` }}>
        <span className="form-field-card__label">
          {field.label}
          {field.required ? ' *' : ''}
        </span>
        <FieldPreview field={field} />
        {field.help && <small className="field__help">{field.help}</small>}
      </div>
    </div>
  );
}

function OptionsEditor({ options = [], onChange }) {
  return (
    <div className="options-editor">
      {options.map((option, index) => (
        <div className="options-editor__row" key={`${index}-${option}`}>
          <input
            className="input input--sm"
            value={option}
            onChange={(event) => onChange(options.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))}
          />
          <button
            type="button"
            className="icon-btn icon-btn--danger"
            onClick={() => onChange(options.filter((_, itemIndex) => itemIndex !== index))}
            aria-label="Quitar opción"
          >
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="btn btn--outline btn--sm" onClick={() => onChange([...options, `Opción ${options.length + 1}`])}>
        + Añadir opción
      </button>
    </div>
  );
}

function FieldSettings({ field, onChange, onDelete, onDuplicate, onClose }) {
  const definition = FIELD_TYPES[field.type] ?? FIELD_TYPES.text;

  const patch = (values) => {
    const next = { ...field, ...values };
    if (values.label !== undefined && field.name === slugify(field.label)) {
      next.name = slugify(values.label);
    }
    onChange(next);
  };

  return (
    <div className="inspector">
      <div className="inspector__head">
        <div>
          <span className="inspector__type">{definition.label}</span>
          <code>{field.type}</code>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} title="Volver a ajustes del formulario">
          ✕
        </button>
      </div>

      <div className="inspector__body">
        <Field label="Etiqueta">
          <input className="input" value={field.label} onChange={(event) => patch({ label: event.target.value })} />
        </Field>
        <Field label="Nombre del campo" help="Clave usada en el email y en los envíos guardados.">
          <input className="input" value={field.name} onChange={(event) => patch({ name: event.target.value })} />
        </Field>
        {field.type !== 'checkbox' && (
          <Field label="Placeholder">
            <input
              className="input"
              value={field.placeholder}
              onChange={(event) => patch({ placeholder: event.target.value })}
            />
          </Field>
        )}
        <Field label="Texto de ayuda">
          <input className="input" value={field.help} onChange={(event) => patch({ help: event.target.value })} />
        </Field>

        <Field label="Ancho en el formulario">
          <div className="segmented">
            {[
              ['100', 'Completo'],
              ['50', 'Mitad'],
              ['33', 'Un tercio'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={String(field.width) === value ? 'is-active' : ''}
                onClick={() => patch({ width: value })}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>

        {field.type === 'select' && (
          <Field label="Opciones">
            <OptionsEditor options={field.options ?? []} onChange={(options) => patch({ options })} />
          </Field>
        )}

        {field.type === 'file' && (
          <Field label="Tipos aceptados" help="Ej.: image/*,application/pdf. Vacío = cualquier archivo.">
            <input className="input" value={field.accept} onChange={(event) => patch({ accept: event.target.value })} />
          </Field>
        )}

        <Switch checked={Boolean(field.required)} onChange={(value) => patch({ required: value })} label="Campo obligatorio" />
      </div>

      <div className="inspector__footer">
        <button type="button" className="btn btn--outline btn--sm" onClick={() => onDuplicate(field.id)}>
          ⧉ Duplicar
        </button>
        <button type="button" className="btn btn--danger btn--sm" onClick={() => onDelete(field.id)}>
          🗑 Eliminar
        </button>
      </div>
    </div>
  );
}

function FormSettings({ form, settings, onChange, onSettingsChange }) {
  const recipients = (settings.recipients ?? []).join(', ');

  return (
    <div className="inspector">
      <div className="inspector__head">
        <div>
          <span className="inspector__type">Ajustes del formulario</span>
          <code>formulario</code>
        </div>
      </div>

      <div className="inspector__body">
        <Field label="Nombre">
          <input className="input" value={form.name} onChange={(event) => onChange({ name: event.target.value })} />
        </Field>
        <Field label="Slug" help="Identificador interno; se normaliza al guardar.">
          <input className="input" value={form.slug} onChange={(event) => onChange({ slug: event.target.value })} />
        </Field>
        <Field label="Descripción pública">
          <textarea
            className="input"
            rows={2}
            value={form.description}
            onChange={(event) => onChange({ description: event.target.value })}
          />
        </Field>

        <hr className="separator" />
        <h4 className="inspector__section-title">Notificación por email</h4>
        <Field
          label="Destinatarios"
          help="Separa varios correos con comas. Si se deja vacío se usan los de SMTP_TO."
        >
          <textarea
            className="input"
            rows={2}
            placeholder="hola@empresa.com, ventas@empresa.com"
            value={recipients}
            onChange={(event) =>
              onSettingsChange({
                ...settings,
                recipients: event.target.value
                  .split(',')
                  .map((value) => value.trim())
                  .filter(Boolean),
              })
            }
          />
        </Field>
        <Field label="Asunto">
          <input
            className="input"
            value={settings.subject ?? ''}
            onChange={(event) => onSettingsChange({ ...settings, subject: event.target.value })}
          />
        </Field>
        <Field label="Texto del botón">
          <input
            className="input"
            value={settings.submitLabel ?? ''}
            onChange={(event) => onSettingsChange({ ...settings, submitLabel: event.target.value })}
          />
        </Field>
        <Field label="Mensaje de éxito">
          <textarea
            className="input"
            rows={3}
            value={settings.successMessage ?? ''}
            onChange={(event) => onSettingsChange({ ...settings, successMessage: event.target.value })}
          />
        </Field>

        <hr className="separator" />
        <Switch
          checked={form.is_active !== false}
          onChange={(value) => onChange({ is_active: value })}
          label="Formulario activo (acepta envíos)"
        />
      </div>
    </div>
  );
}

export default function FormBuilder() {
  const { id } = useParams();
  const [form, setForm] = useState(null);
  const [fields, setFields] = useState([]);
  const [settings, setSettings] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [dragLabel, setDragLabel] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const { setNodeRef, isOver } = useDroppable({ id: 'form-canvas', data: { type: 'canvas' } });

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .get(`/forms/${id}`)
      .then((response) => {
        if (!alive) return;
        setForm(response.data);
        setFields(Array.isArray(response.data.fields) ? response.data.fields : []);
        setSettings(response.data.settings ?? {});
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

  const selected = useMemo(() => fields.find((field) => field.id === selectedId) ?? null, [fields, selectedId]);

  const touch = () => setDirty(true);

  const updateForm = (patch) => {
    setForm((previous) => ({ ...previous, ...patch }));
    touch();
  };

  const changeFields = (next) => {
    setFields(next);
    touch();
  };

  const deleteField = (fieldId) => {
    changeFields(fields.filter((field) => field.id !== fieldId));
    if (selectedId === fieldId) setSelectedId(null);
  };

  const duplicateField = (fieldId) => {
    const index = fields.findIndex((field) => field.id === fieldId);
    if (index < 0) return;
    const source = fields[index];
    const copy = {
      ...structuredClone(source),
      id: crypto.randomUUID(),
      name: `${source.name}_copia`,
      label: `${source.label} (copia)`,
    };
    const next = [...fields];
    next.splice(index + 1, 0, copy);
    changeFields(next);
    setSelectedId(copy.id);
  };

  const updateField = (nextField) => {
    changeFields(fields.map((field) => (field.id === nextField.id ? nextField : field)));
  };

  const addField = (type, index = fields.length) => {
    const field = createField(type);
    const next = [...fields];
    next.splice(Math.max(0, Math.min(index, next.length)), 0, field);
    changeFields(next);
    setSelectedId(field.id);
  };

  const handleDragStart = ({ active }) => {
    const data = active.data.current;
    if (data?.type === 'palette') setDragLabel(FIELD_TYPES[data.fieldType]?.label ?? 'Campo');
    else if (data?.type === 'field') setDragLabel('Mover campo');
  };

  const handleDragEnd = ({ active, over }) => {
    setDragLabel('');
    if (!over) return;
    const activeData = active.data.current;
    const overData = over.data.current;

    if (activeData?.type === 'palette') {
      const index = overData?.type === 'field' ? fields.findIndex((field) => field.id === over.id) : fields.length;
      addField(activeData.fieldType, index < 0 ? fields.length : index);
      return;
    }

    if (activeData?.type === 'field') {
      const oldIndex = fields.findIndex((field) => field.id === active.id);
      const newIndex =
        overData?.type === 'field' ? fields.findIndex((field) => field.id === over.id) : fields.length - 1;
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return;
      changeFields(arrayMove(fields, oldIndex, newIndex));
    }
  };

  const save = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await api.put(`/forms/${form.id}`, {
        name: form.name,
        slug: form.slug,
        description: form.description ?? '',
        is_active: form.is_active !== false,
        fields,
        settings,
      });
      setForm(response.data);
      setFields(Array.isArray(response.data.fields) ? response.data.fields : []);
      setSettings(response.data.settings ?? {});
      setDirty(false);
      setNotice('Formulario guardado correctamente.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loading label="Cargando formulario…" />;

  if (!form) {
    return (
      <Notice tone="error">
        {error || 'No se pudo cargar el formulario.'} <Link to="/admin/forms">Volver a formularios</Link>
      </Notice>
    );
  }

  return (
    <div className="builder-page">
      <div className="builder-topbar">
        <Link to="/admin/forms" className="btn btn--ghost btn--sm">
          ← Formularios
        </Link>
        <div className="builder-topbar__title">
          <strong>{form.name || 'Sin título'}</strong>
          <span>/{form.slug}</span>
          <Badge tone={form.is_active ? 'success' : 'warning'}>{form.is_active ? 'Activo' : 'Inactivo'}</Badge>
        </div>
        <div className="builder-topbar__actions">
          {dirty && <span className="unsaved">● Sin guardar</span>}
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

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setDragLabel('')}
      >
        <div className="builder form-builder">
          <aside className="builder-palette">
            <div className="builder-panel-title">Campos</div>
            <p className="builder-palette__hint">Arrastra un campo al formulario o haz clic para añadirlo al final.</p>
            <div className="palette-group">
              <p className="palette-group__label">Tipos de campo</p>
              {PALETTE_ORDER.map((type) => (
                <PaletteField key={type} type={type} />
              ))}
            </div>
            <button type="button" className="btn btn--outline btn--sm" onClick={() => addField('text')}>
              + Añadir campo de texto
            </button>
          </aside>

          <div
            ref={setNodeRef}
            className={`builder-canvas form-canvas ${isOver ? 'is-over' : ''}`}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setSelectedId(null);
            }}
          >
            <div className="form-canvas__head">
              <div>
                <h3>{form.name || 'Formulario sin nombre'}</h3>
                <p>{form.description || 'Arrastra campos desde la izquierda para diseñar tu formulario.'}</p>
              </div>
              <Badge tone="neutral">{fields.length} campos</Badge>
            </div>

            <SortableContext items={fields.map((field) => field.id)} strategy={verticalListSortingStrategy}>
              {fields.map((field) => (
                <SortableField
                  key={field.id}
                  field={field}
                  selected={field.id === selectedId}
                  onSelect={setSelectedId}
                  onDelete={deleteField}
                  onDuplicate={duplicateField}
                />
              ))}
            </SortableContext>

            {fields.length === 0 && (
              <div className="builder-canvas__empty">
                <span>＋</span>
                <strong>Formulario vacío</strong>
                <p>Arrastra campos desde la paleta para empezar.</p>
              </div>
            )}

            <div className="form-canvas__footer">
              <span className="btn btn--primary btn--sm" aria-hidden="true">
                {settings.submitLabel || 'Enviar'}
              </span>
              <small>Vista previa del botón de envío</small>
            </div>
          </div>

          <aside className="builder-sidebar">
            {selected ? (
              <FieldSettings
                field={selected}
                onChange={updateField}
                onDelete={deleteField}
                onDuplicate={duplicateField}
                onClose={() => setSelectedId(null)}
              />
            ) : (
              <FormSettings
                form={form}
                settings={settings}
                onChange={updateForm}
                onSettingsChange={(next) => {
                  setSettings(next);
                  touch();
                }}
              />
            )}
          </aside>
        </div>

        <DragOverlay dropAnimation={null}>
          {dragLabel ? <div className="drag-overlay">{dragLabel}</div> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
