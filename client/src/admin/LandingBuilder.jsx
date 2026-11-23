import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { createBlock } from '../builder/blockTree.js';
import BlockEditor from '../builder/BlockEditor.jsx';
import BackgroundSettings from '../builder/BackgroundSettings.jsx';
import { Badge, EmptyState, Field, Loading, Modal, Notice, PageHeader, Switch } from './ui.jsx';

const KIND_LABELS = { page: 'Página', form: 'Formulario', blocks: 'Bloques', menu: 'Menú' };
const MENU_LOCATIONS = [
  ['header', 'Cabecera'],
  ['sidebar', 'Lateral'],
  ['footer', 'Pie'],
];

function newId() {
  return crypto.randomUUID();
}

function blankSection(index) {
  return {
    id: newId(),
    name: `Sección ${index + 1}`,
    enabled: true,
    layout: 'vertical',
    width: 'full',
    items: [],
  };
}

function blankItem(kind, pages, forms) {
  return {
    id: newId(),
    kind,
    pageId: kind === 'page' ? pages[0]?.id ?? null : null,
    formId: kind === 'form' ? forms[0]?.id ?? null : null,
    menuLocation: 'header',
    blocks: kind === 'blocks' ? [createBlock('text')] : [],
  };
}

function cloneSection(section) {
  return {
    ...structuredClone(section),
    id: newId(),
    name: `${section.name} (copia)`,
    items: (section.items ?? []).map((item) => ({ ...structuredClone(item), id: newId() })),
  };
}

function itemLabel(item, pages, forms) {
  if (item.kind === 'page') {
    const page = pages.find((candidate) => candidate.id === item.pageId);
    return page ? `${page.title} · /${page.slug}` : 'Página sin seleccionar';
  }
  if (item.kind === 'form') {
    const form = forms.find((candidate) => candidate.id === item.formId);
    return form ? form.name : 'Formulario sin seleccionar';
  }
  if (item.kind === 'menu') {
    return `Menú de ${MENU_LOCATIONS.find(([value]) => value === item.menuLocation)?.[1]?.toLowerCase() ?? 'cabecera'}`;
  }
  return `${(item.blocks ?? []).length} bloque(s) incrustado(s)`;
}

function SortableLandingItem({ item, sectionId, pages, forms, onUpdate, onRemove, onDuplicate, onEditBlocks }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: { type: 'item', sectionId },
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`landing-item ${isDragging ? 'is-dragging' : ''}`}
    >
      <div className="landing-item__head">
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="landing-item__handle"
          {...attributes}
          {...listeners}
          aria-label={`Mover elemento ${KIND_LABELS[item.kind]}`}
        >
          ⠿
        </button>
        <Badge tone="neutral">{KIND_LABELS[item.kind] ?? item.kind}</Badge>
        <span className="landing-item__label">{itemLabel(item, pages, forms)}</span>
        <div className="block-node__actions">
          {item.kind === 'blocks' && (
            <button type="button" title="Editar bloques" onClick={() => onEditBlocks(item)}>
              ✎
            </button>
          )}
          <button type="button" title="Duplicar elemento" onClick={() => onDuplicate(item)}>
            ⧉
          </button>
          <button type="button" title="Eliminar elemento" onClick={() => onRemove(item.id)}>
            🗑
          </button>
        </div>
      </div>

      <div className="landing-item__body">
        {item.kind === 'page' && (
          <select
            className="input input--sm"
            value={item.pageId ?? ''}
            onChange={(event) => onUpdate(item.id, { pageId: event.target.value || null })}
          >
            <option value="">— Selecciona una página —</option>
            {pages.map((page) => (
              <option key={page.id} value={page.id}>
                {page.title} (/{page.slug}){page.status === 'draft' ? ' · borrador' : ''}
              </option>
            ))}
          </select>
        )}

        {item.kind === 'form' && (
          <select
            className="input input--sm"
            value={item.formId ?? ''}
            onChange={(event) => onUpdate(item.id, { formId: event.target.value || null })}
          >
            <option value="">— Selecciona un formulario —</option>
            {forms.map((form) => (
              <option key={form.id} value={form.id}>
                {form.name}
                {form.is_active ? '' : ' · inactivo'}
              </option>
            ))}
          </select>
        )}

        {item.kind === 'menu' && (
          <select
            className="input input--sm"
            value={item.menuLocation ?? 'header'}
            onChange={(event) => onUpdate(item.id, { menuLocation: event.target.value })}
          >
            {MENU_LOCATIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}

        {item.kind === 'blocks' && (
          <button type="button" className="btn btn--outline btn--sm" onClick={() => onEditBlocks(item)}>
            ✎ Editar {item.blocks?.length ?? 0} bloque(s)
          </button>
        )}
      </div>
    </div>
  );
}

function LandingSectionCard({
  section,
  index,
  pages,
  forms,
  onUpdate,
  onRemove,
  onDuplicate,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  onDuplicateItem,
  onEditBlocks,
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
    data: { type: 'section' },
  });
  const { setNodeRef: setBodyRef, isOver } = useDroppable({
    id: `section-body:${section.id}`,
    data: { type: 'section-body', sectionId: section.id },
  });

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`landing-section-card ${section.enabled === false ? 'is-disabled' : ''} ${
        isDragging ? 'is-dragging' : ''
      }`}
    >
      <header className="landing-section-card__head">
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="landing-section-card__handle"
          {...attributes}
          {...listeners}
          aria-label={`Mover sección ${section.name}`}
        >
          ⠿
        </button>

        <input
          className="input input--sm landing-section-card__name"
          value={section.name}
          onChange={(event) => onUpdate(section.id, { name: event.target.value })}
        />

        <Badge tone={section.enabled === false ? 'warning' : 'success'}>
          {section.enabled === false ? 'Desactivada' : 'Visible'}
        </Badge>

        <Switch
          checked={section.enabled !== false}
          onChange={(value) => onUpdate(section.id, { enabled: value })}
          label=""
        />

        <div className="block-node__actions">
          <button type="button" title="Duplicar sección" onClick={() => onDuplicate(section)}>
            ⧉
          </button>
          <button type="button" title="Eliminar sección" onClick={() => onRemove(section.id)}>
            🗑
          </button>
        </div>
      </header>

      <div className="landing-section-card__options">
        <label className="inline-field">
          <span>Disposición</span>
          <select
            className="input input--sm"
            value={section.layout ?? 'vertical'}
            onChange={(event) => onUpdate(section.id, { layout: event.target.value })}
          >
            <option value="vertical">Vertical (apilada)</option>
            <option value="horizontal">Horizontal (en fila)</option>
          </select>
        </label>
        <label className="inline-field">
          <span>Ancho</span>
          <select
            className="input input--sm"
            value={section.width ?? 'full'}
            onChange={(event) => onUpdate(section.id, { width: event.target.value })}
          >
            <option value="full">Completo</option>
            <option value="container">Contenedor</option>
          </select>
        </label>
        <span className="muted">Sección {index + 1}</span>
      </div>

      <div
        ref={setBodyRef}
        className={`landing-section-card__items ${isOver ? 'is-over' : ''} landing-section-card__items--${
          section.layout ?? 'vertical'
        }`}
      >
        <SortableContext items={(section.items ?? []).map((item) => item.id)} strategy={verticalListSortingStrategy}>
          {(section.items ?? []).map((item) => (
            <SortableLandingItem
              key={item.id}
              item={item}
              sectionId={section.id}
              pages={pages}
              forms={forms}
              onUpdate={(itemId, patch) => onUpdateItem(section.id, itemId, patch)}
              onRemove={(itemId) => onRemoveItem(section.id, itemId)}
              onDuplicate={(source) => onDuplicateItem(section.id, source)}
              onEditBlocks={onEditBlocks}
            />
          ))}
        </SortableContext>

        {(section.items ?? []).length === 0 && (
          <div className="landing-section-card__empty">Añade páginas, formularios, menús o bloques a esta sección.</div>
        )}
      </div>

      <footer className="landing-section-card__footer">
        <span>Añadir:</span>
        <button type="button" className="btn btn--outline btn--sm" onClick={() => onAddItem(section.id, 'page')}>
          + Página
        </button>
        <button type="button" className="btn btn--outline btn--sm" onClick={() => onAddItem(section.id, 'form')}>
          + Formulario
        </button>
        <button type="button" className="btn btn--outline btn--sm" onClick={() => onAddItem(section.id, 'blocks')}>
          + Bloques
        </button>
        <button type="button" className="btn btn--outline btn--sm" onClick={() => onAddItem(section.id, 'menu')}>
          + Menú
        </button>
      </footer>
    </article>
  );
}

export default function LandingBuilder() {
  const { user, isAdmin } = useAuth();
  const [layout, setLayout] = useState(null);
  const [sections, setSections] = useState([]);
  const [settings, setSettings] = useState({});
  const [menuId, setMenuId] = useState('');
  const [menus, setMenus] = useState([]);
  const [pages, setPages] = useState([]);
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [dragLabel, setDragLabel] = useState('');
  const [blocksTarget, setBlocksTarget] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([api.get('/landing'), api.get('/menus'), api.get('/pages?limit=100'), api.get('/forms')])
      .then(([layoutResponse, menusResponse, pagesResponse, formsResponse]) => {
        if (!alive) return;
        const data = layoutResponse.data;
        setLayout(data);
        setSections(Array.isArray(data?.sections) ? data.sections : []);
        setSettings({ ...(data?.settings ?? {}), widthPercent: data?.settings?.widthPercent ?? 100 });
        setMenuId(data?.menu_id ?? '');
        setMenus(menusResponse.data);
        setPages(pagesResponse.data);
        setForms(formsResponse.data);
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
  }, []);

  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const touch = () => setDirty(true);

  const usedMenuIdsByLocation = useMemo(() => {
    const map = { header: [], sidebar: [], footer: [] };
    menus.forEach((menu) => {
      if (menu.is_active !== false && map[menu.location]) map[menu.location].push(menu);
    });
    return map;
  }, [menus]);

  const updateSection = (sectionId, patch) => {
    setSections((previous) => previous.map((section) => (section.id === sectionId ? { ...section, ...patch } : section)));
    touch();
  };

  const updateItem = (sectionId, itemId, patch) => {
    setSections((previous) =>
      previous.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              items: section.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
            }
          : section
      )
    );
    touch();
  };

  const addSection = () => {
    setSections((previous) => [...previous, blankSection(previous.length)]);
    touch();
  };

  const removeSection = (sectionId) => {
    if (!window.confirm('¿Eliminar esta sección de la landing?')) return;
    setSections((previous) => previous.filter((section) => section.id !== sectionId));
    touch();
  };

  const duplicateSection = (section) => {
    setSections((previous) => [...previous, cloneSection(section)]);
    touch();
  };

  const addItem = (sectionId, kind) => {
    setSections((previous) =>
      previous.map((section) =>
        section.id === sectionId ? { ...section, items: [...(section.items ?? []), blankItem(kind, pages, forms)] } : section
      )
    );
    touch();
  };

  const removeItem = (sectionId, itemId) => {
    setSections((previous) =>
      previous.map((section) =>
        section.id === sectionId
          ? { ...section, items: section.items.filter((item) => item.id !== itemId) }
          : section
      )
    );
    touch();
  };

  const duplicateItem = (sectionId, source) => {
    setSections((previous) =>
      previous.map((section) => {
        if (section.id !== sectionId) return section;
        const index = section.items.findIndex((item) => item.id === source.id);
        const copy = { ...structuredClone(source), id: newId() };
        const items = [...section.items];
        items.splice(index + 1, 0, copy);
        return { ...section, items };
      })
    );
    touch();
  };

  const handleDragStart = ({ active }) => {
    const type = active.data.current?.type;
    if (type === 'section') setDragLabel('Mover sección');
    if (type === 'item') setDragLabel('Mover elemento');
  };

  const handleDragEnd = ({ active, over }) => {
    setDragLabel('');
    if (!over) return;
    const activeData = active.data.current;
    const overData = over.data.current;
    if (!activeData) return;

    if (activeData.type === 'section') {
      const targetId =
        overData?.type === 'section'
          ? over.id
          : overData?.type === 'item' || overData?.type === 'section-body'
            ? overData.sectionId
            : null;
      if (!targetId || active.id === targetId) return;
      const oldIndex = sections.findIndex((section) => section.id === active.id);
      const newIndex = sections.findIndex((section) => section.id === targetId);
      if (oldIndex < 0 || newIndex < 0) return;
      setSections(arrayMove(sections, oldIndex, newIndex));
      touch();
      return;
    }

    if (activeData.type === 'item') {
      const sourceSectionId = activeData.sectionId;
      const targetSectionId =
        overData?.type === 'item'
          ? overData.sectionId
          : overData?.type === 'section-body' || overData?.type === 'section'
            ? overData.sectionId ?? over.id
            : null;
      if (!targetSectionId) return;

      const sourceSection = sections.find((section) => section.id === sourceSectionId);
      const targetSection = sections.find((section) => section.id === targetSectionId);
      if (!sourceSection || !targetSection) return;

      const sourceIndex = sourceSection.items.findIndex((item) => item.id === active.id);
      if (sourceIndex < 0) return;

      if (sourceSectionId === targetSectionId) {
        const targetIndex =
          overData?.type === 'item'
            ? targetSection.items.findIndex((item) => item.id === over.id)
            : targetSection.items.length - 1;
        if (targetIndex < 0 || targetIndex === sourceIndex) return;
        const items = arrayMove(targetSection.items, sourceIndex, targetIndex);
        setSections((previous) =>
          previous.map((section) => (section.id === sourceSectionId ? { ...section, items } : section))
        );
      } else {
        const moved = sourceSection.items[sourceIndex];
        const insertIndex =
          overData?.type === 'item'
            ? Math.max(0, targetSection.items.findIndex((item) => item.id === over.id))
            : targetSection.items.length;
        setSections((previous) =>
          previous.map((section) => {
            if (section.id === sourceSectionId) {
              return { ...section, items: section.items.filter((item) => item.id !== active.id) };
            }
            if (section.id === targetSectionId) {
              const items = [...section.items];
              items.splice(insertIndex, 0, moved);
              return { ...section, items };
            }
            return section;
          })
        );
      }
      touch();
    }
  };

  const save = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await api.put('/landing', {
        menu_id: menuId || null,
        sections,
        settings,
      });
      setLayout(response.data);
      setDirty(false);
      setNotice('Landing guardada correctamente.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const blocksItem = useMemo(() => {
    if (!blocksTarget) return null;
    const section = sections.find((candidate) => candidate.id === blocksTarget.sectionId);
    const item = section?.items?.find((candidate) => candidate.id === blocksTarget.itemId);
    return item ?? null;
  }, [blocksTarget, sections]);

  if (!isAdmin && !user?.access?.can_edit_landing) {
    return <Notice tone="error">No tienes permiso para editar la landing page.</Notice>;
  }
  if (loading) return <Loading label="Cargando constructor de landing…" />;

  return (
    <div className="builder-page">
      <PageHeader
        title="Landing Layout Builder"
        description="Compón la portada reordenando secciones y eligiendo qué menú y bloques se muestran."
      >
        <Link className="btn btn--outline" to="/" target="_blank" rel="noopener noreferrer">
          Ver sitio ↗
        </Link>
        <button type="button" className="btn btn--primary" onClick={save} disabled={saving || !dirty}>
          {saving ? 'Guardando…' : 'Guardar landing'}
        </button>
      </PageHeader>

      {(error || notice) && (
        <div className="builder-alerts">
          <Notice tone="error" onClose={() => setError('')}>{error}</Notice>
          <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>
        </div>
      )}

      {dirty && <p className="unsaved unsaved--block">● Hay cambios sin guardar</p>}

      <div className="landing-builder">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setDragLabel('')}
        >
          <div className="landing-canvas">
            {sections.length === 0 ? (
              <EmptyState
                icon="⌂"
                title="Landing vacía"
                description="Crea la primera sección y añade páginas, formularios o bloques."
                action={
                  <button type="button" className="btn btn--primary" onClick={addSection}>
                    + Crear sección
                  </button>
                }
              />
            ) : (
              <SortableContext items={sections.map((section) => section.id)} strategy={verticalListSortingStrategy}>
                {sections.map((section, index) => (
                  <LandingSectionCard
                    key={section.id}
                    section={section}
                    index={index}
                    pages={pages}
                    forms={forms}
                    onUpdate={updateSection}
                    onRemove={removeSection}
                    onDuplicate={duplicateSection}
                    onAddItem={addItem}
                    onUpdateItem={updateItem}
                    onRemoveItem={removeItem}
                    onDuplicateItem={duplicateItem}
                    onEditBlocks={(item) => setBlocksTarget({ sectionId: section.id, itemId: item.id })}
                  />
                ))}
              </SortableContext>
            )}

            <button type="button" className="landing-add-section" onClick={addSection}>
              ＋ Añadir sección
            </button>
          </div>

          <DragOverlay dropAnimation={null}>
            {dragLabel ? <div className="drag-overlay">{dragLabel}</div> : null}
          </DragOverlay>
        </DndContext>

        <aside className="landing-sidebar">
          <section className="card">
            <div className="card__head">
              <h2>Ajustes de la landing</h2>
            </div>
            <Field
              label="Menú principal"
              help="Si eliges un menú de cabecera activo, sustituye al menú por defecto del sitio."
            >
              <select className="input" value={menuId} onChange={(event) => { setMenuId(event.target.value); touch(); }}>
                <option value="">— Menú por defecto —</option>
                {menus.map((menu) => (
                  <option key={menu.id} value={menu.id}>
                    {menu.name} · {menu.location}
                    {menu.is_active === false ? ' (inactivo)' : ''}
                  </option>
                ))}
              </select>
            </Field>

            <div className="location-summary">
              {MENU_LOCATIONS.map(([value, label]) => (
                <div key={value}>
                  <span>{label}</span>
                  <strong>{usedMenuIdsByLocation[value]?.length ?? 0} activo(s)</strong>
                </div>
              ))}
            </div>

            <hr className="separator" />
            <h4 className="inspector__section-title">Fondo y ancho de la página</h4>
            <BackgroundSettings
              settings={settings}
              showPageWidth
              onChange={(next) => {
                setSettings(next);
                touch();
              }}
            />
          </section>

          <section className="card landing-help">
            <div className="card__head">
              <h2>Cómo funciona</h2>
            </div>
            <ul>
              <li>Arrastra las secciones por el asa ⠿ para reordenarlas.</li>
              <li>Dentro de cada sección, arrastra los elementos para cambiar su orden.</li>
              <li><strong>Horizontal</strong> coloca los elementos en fila; <strong>Vertical</strong> los apila.</li>
              <li>El bloque <strong>Bloques</strong> abre el Page Builder para contenido libre.</li>
            </ul>
          </section>
        </aside>
      </div>

      <Modal
        open={Boolean(blocksTarget && blocksItem)}
        onClose={() => setBlocksTarget(null)}
        title="Bloques de la sección"
        subtitle="Arrastra bloques al lienzo. Al cerrar, los cambios quedan en la landing hasta que guardes."
        size="full"
        footer={
          <button type="button" className="btn btn--primary" onClick={() => setBlocksTarget(null)}>
            Listo
          </button>
        }
      >
        {blocksItem && (
          <div className="modal-blocks">
            <BlockEditor
              value={blocksItem.blocks ?? []}
              onChange={(blocks) => {
                if (!blocksTarget) return;
                updateItem(blocksTarget.sectionId, blocksTarget.itemId, { blocks });
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
