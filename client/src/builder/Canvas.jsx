import DOMPurify from 'dompurify';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { BLOCK_DEFS } from './blockRegistry.js';
import { blockFrameStyle } from './blockStyle.js';

function TextPreview({ props }) {
  const html = DOMPurify.sanitize(props.html || '', { USE_PROFILES: { html: true } });
  return (
    <div
      className={`block-text block-text--${props.align || 'left'} block-text--${props.size || 'md'}`}
      style={props.color ? { color: props.color } : undefined}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function ImagePreview({ props }) {
  if (!props.url) return <div className="block-placeholder">Imagen sin seleccionar</div>;
  return (
    <figure className="block-image">
      <img src={props.url} alt={props.alt || ''} draggable={false} />
      {props.caption && <figcaption>{props.caption}</figcaption>}
    </figure>
  );
}

function SliderPreview({ props }) {
  const first = props.items?.[0];
  const content = first && (first.heading || first.text || first.caption || first.buttonLabel);
  return (
    <div
      className="preview-slider"
      style={{
        backgroundImage: first ? `url("${first.url}")` : undefined,
        height: Math.min(320, Number(props.height) || 240),
      }}
    >
      {!first && <span className="block-placeholder">Carrusel sin imágenes</span>}
      {content && (
        <div className={`preview-slider__content preview-slider__content--${first.align || 'center'}`}>
          {first.heading && <strong>{first.heading}</strong>}
          {(first.text || first.caption) && <span>{first.text || first.caption}</span>}
          {first.buttonLabel && <span className="preview-slider__button">{first.buttonLabel}</span>}
        </div>
      )}
      <span className="preview-badge">
        ◫ {props.items?.length || 0} imágenes · {(Number(props.interval) || 5000) / 1000}s
      </span>
    </div>
  );
}

function TablePreview({ props }) {
  const headers = props.headers ?? [];
  const rows = props.rows ?? [];
  const border = `${Math.max(0, Number(props.borderWidth) || 0)}px solid ${props.borderColor || '#d1d5db'}`;
  return (
    <div className="preview-table">
      {props.caption && <p className="preview-table__caption">{props.caption}</p>}
      <table style={{ borderColor: props.borderColor || '#d1d5db' }}>
        <thead>
          <tr style={{ background: props.headerBackground || '#f3f4f6' }}>
            {headers.map((header, index) => (
              <th
                key={index}
                style={{ border, textAlign: props.headerAlign || props.align || 'left', padding: Number(props.cellPadding) || 10 }}
              >
                {header || `Columna ${index + 1}`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              style={{
                background:
                  props.zebra !== false && rowIndex % 2 === 1 ? '#f9fafb' : props.cellBackground || '#ffffff',
              }}
            >
              {headers.map((_, cellIndex) => {
                const cell = row[cellIndex] ?? {};
                return (
                  <td
                    key={cellIndex}
                    style={{ border, textAlign: props.align || 'left', padding: Number(props.cellPadding) || 10 }}
                  >
                    {cell.imageUrl && <img src={cell.imageUrl} alt={cell.imageAlt || ''} draggable={false} />}
                    {cell.text || ''}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GalleryPreview({ props }) {
  const items = props.items ?? [];
  return (
    <div className="preview-gallery">
      {items.length === 0 && <span className="block-placeholder">Galería sin imágenes</span>}
      {items.slice(0, 6).map((item) => (
        <img key={item.id || item.url} src={item.url} alt={item.alt || ''} draggable={false} />
      ))}
      {items.length > 6 && <span className="preview-gallery__more">+{items.length - 6}</span>}
    </div>
  );
}

function BlockPreview({ block, selectedId, onSelect, onDuplicate, onDelete }) {
  const props = block.props ?? {};

  switch (block.type) {
    case 'text':
      return <TextPreview props={props} />;
    case 'image':
      return <ImagePreview props={props} />;
    case 'button':
      return (
        <div className={`block-button block-button--${props.align || 'left'}`}>
          <span className={`btn btn--${props.variant || 'primary'}`}>{props.label || 'Botón'}</span>
        </div>
      );
    case 'slider':
      return <SliderPreview props={props} />;
    case 'gallery':
      return <GalleryPreview props={props} />;
    case 'table':
      return <TablePreview props={props} />;
    case 'form':
      return <div className="block-placeholder block-placeholder--form">✉ Formulario {props.formId ? 'vinculado' : 'sin vincular'}</div>;
    case 'columns':
      return (
        <div
          className="editor-columns"
          style={{
            gridTemplateColumns: (props.columns ?? [])
              .map((column) => `${Math.max(1, Number(column.span) || 6)}fr`)
              .join(' '),
            gap: `${Number(props.gap) || 24}px`,
          }}
        >
          {(props.columns ?? []).map((column) => (
            <ColumnZone
              key={column.id}
              column={column}
              selectedId={selectedId}
              onSelect={onSelect}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
            />
          ))}
        </div>
      );
    default:
      return <div className="block-placeholder">Bloque no soportado: {block.type}</div>;
  }
}

function ColumnZone({ column, selectedId, onSelect, onDuplicate, onDelete }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `container:${column.id}`,
    data: { type: 'container', containerId: column.id },
  });

  return (
    <div ref={setNodeRef} className={`editor-column ${isOver ? 'is-over' : ''}`}>
      <span className="editor-column__label">{column.span} / 12</span>
      <SortableContext
        items={(column.blocks ?? []).map((block) => block.id)}
        strategy={verticalListSortingStrategy}
      >
        {(column.blocks ?? []).map((block) => (
          <SortableBlock
            key={block.id}
            block={block}
            containerId={column.id}
            selectedId={selectedId}
            onSelect={onSelect}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
          />
        ))}
      </SortableContext>
      {(column.blocks ?? []).length === 0 && (
        <div className="editor-column__empty">Suelta bloques aquí</div>
      )}
    </div>
  );
}

function SortableBlock({ block, containerId, selectedId, onSelect, onDuplicate, onDelete }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id, data: { type: 'block', containerId } });

  const definition = BLOCK_DEFS[block.type];
  const selected = selectedId === block.id;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`block-node ${selected ? 'is-selected' : ''} ${isDragging ? 'is-dragging' : ''}`}
      onMouseDown={(event) => {
        event.stopPropagation();
        onSelect(block.id);
      }}
    >
      <div className="block-node__bar">
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="block-node__handle"
          {...attributes}
          {...listeners}
          aria-label={`Mover bloque ${definition?.label || block.type}`}
        >
          <span aria-hidden="true">⠿</span> {definition?.label || block.type}
        </button>
        <div className="block-node__actions">
          <button
            type="button"
            title="Duplicar bloque"
            onClick={(event) => {
              event.stopPropagation();
              onDuplicate(block.id);
            }}
          >
            ⧉
          </button>
          <button
            type="button"
            title="Eliminar bloque"
            onClick={(event) => {
              event.stopPropagation();
              onDelete(block.id);
            }}
          >
            🗑
          </button>
        </div>
      </div>
      <div className="block-node__preview">
        <BlockPreview
          block={block}
          selectedId={selectedId}
          onSelect={onSelect}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      </div>
    </div>
  );
}

export default function Canvas({ blocks, selectedId, onSelect, onDuplicate, onDelete }) {
  const { setNodeRef, isOver } = useDroppable({
    id: 'container:root',
    data: { type: 'container', containerId: 'root' },
  });

  return (
    <div
      ref={setNodeRef}
      className={`builder-canvas ${isOver ? 'is-over' : ''}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onSelect(null);
      }}
    >
      <SortableContext items={blocks.map((block) => block.id)} strategy={verticalListSortingStrategy}>
        {blocks.map((block) => (
          <SortableBlock
            key={block.id}
            block={block}
            containerId="root"
            selectedId={selectedId}
            onSelect={onSelect}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
          />
        ))}
      </SortableContext>

      {blocks.length === 0 && (
        <div className="builder-canvas__empty">
          <span>＋</span>
          <strong>Lienzo vacío</strong>
          <p>Arrastra bloques desde la izquierda para empezar a diseñar.</p>
        </div>
      )}
    </div>
  );
}
