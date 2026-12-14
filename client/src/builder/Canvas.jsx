import DOMPurify from 'dompurify';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { BLOCK_DEFS } from './blockRegistry.js';
import { blockFrameStyle, blockSpacingStyle, imageWidthStyle } from './blockStyle.js';
import { slideContainerId, tableCellContainerId } from './blockTree.js';
import { fontFamilyCss } from '../lib/siteTheme.js';
import FloatingActionIcon from '../components/FloatingActionIcon.jsx';
import Divider from './Divider.jsx';

const TEXT_ANIMATIONS = new Set(['fade', 'fade-up', 'slide-left', 'zoom']);

function animationClass(animation) {
  return TEXT_ANIMATIONS.has(animation) ? `text-animation text-animation--${animation}` : '';
}

function TextPreview({ props }) {
  const html = DOMPurify.sanitize(props.html || '', { USE_PROFILES: { html: true } });
  return (
    <div
      className={`block-text block-text--${props.align || 'left'} block-text--${props.size || 'md'} ${animationClass(props.animation)}`}
      style={{ fontFamily: fontFamilyCss(props.fontFamily || 'site') }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function ImagePreview({ props }) {
  if (!props.url) return <div className="block-placeholder">Imagen sin seleccionar</div>;
  return (
    <figure className="block-image">
      <img src={props.url} alt={props.alt || ''} draggable={false} style={imageWidthStyle(props)} />
      {props.caption && <figcaption>{props.caption}</figcaption>}
    </figure>
  );
}

function MediaPreview({ type, props }) {
  const label = type === 'video' ? 'Vídeo' : 'Audio';
  const source = type === 'video' && props.source === 'youtube'
    ? props.youtubeUrl
    : props.mediaName || props.url;
  return (
    <div className={`block-media-preview block-media-preview--${type}`}>
      <span aria-hidden="true">{type === 'video' ? '▶' : '♫'}</span>
      <strong>{source || `${label} sin seleccionar`}</strong>
    </div>
  );
}

function SliderPreview({
  block,
  selectedId,
  onSelect,
  onDuplicate,
  onDelete,
  containerDepth,
}) {
  const props = block.props ?? {};
  const items = props.items ?? [];
  return (
    <div className="preview-slider-list">
      {items.length === 0 ? (
        <div className="preview-slider">
          <span className="block-placeholder">Agrega una imagen para crear una diapositiva</span>
        </div>
      ) : (
        items.map((item, index) => (
          <SlideContentZone
            key={item.id || item.url}
            sliderId={block.id}
            item={item}
            index={index}
            props={props}
            containerDepth={containerDepth}
            selectedId={selectedId}
            onSelect={onSelect}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
          />
        ))
      )}
      <span className="preview-badge">
        ◫ {items.length} imágenes · {(Number(props.interval) || 5000) / 1000}s
      </span>
    </div>
  );
}

function SlideContentZone({
  sliderId,
  item,
  index,
  props,
  containerDepth,
  selectedId,
  onSelect,
  onDuplicate,
  onDelete,
}) {
  const containerId = slideContainerId(sliderId, item, index);
  const blocks = item.blocks ?? [];
  const align = props.overlayTextAlign || 'left';
  const position = props.overlayTextPosition || 'bottom';
  const fontFamily = fontFamilyCss(props.overlayFontFamily || 'system');
  const { setNodeRef, isOver } = useDroppable({
    id: `container:${containerId}`,
    data: { type: 'container', containerId, depth: containerDepth + 1 },
  });

  return (
    <div
      className={`preview-slider ${isOver ? 'is-over' : ''}`}
      ref={setNodeRef}
      data-slider-id={sliderId}
      style={{
        '--slider-overlay-color': props.overlayColor || '#000000',
        '--slider-overlay-opacity': Math.min(100, Math.max(0, Number(props.overlayAlpha ?? 0))) / 100,
      }}
    >
      <img
        className="preview-slider__background"
        src={item.url}
        alt=""
        draggable={false}
        style={{ objectPosition: item.imagePosition || 'center center' }}
      />
      <div
        className={`block-slider__content block-slider__content--position-${position} block-slider__content--align-${align} block-slider__content--${props.overlayTextSize || 'md'} preview-slider__content`}
        style={{ fontFamily }}
      >
        {item.heading && (
          <strong
            className={animationClass(props.overlayHeadingAnimation)}
            style={{ fontSize: `${Math.min(64, Math.max(14, Number(props.overlayHeadingSize) || 36))}px` }}
          >
            {item.heading}
          </strong>
        )}
        {(item.text || item.caption) && (
          <span
            className={animationClass(props.overlayBodyAnimation)}
            style={{ fontSize: `${Math.min(40, Math.max(10, Number(props.overlayBodySize) || 18))}px` }}
          >
            {item.text || item.caption}
          </span>
        )}
        {item.buttonLabel && <span className="block-slider__content-button">{item.buttonLabel}</span>}
        <SortableContext
          items={blocks.map((block) => block.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="preview-slider__blocks">
            {blocks.map((block) => (
              <SortableBlock
                key={block.id}
                block={block}
                containerId={containerId}
                containerDepth={containerDepth + 1}
                selectedId={selectedId}
                onSelect={onSelect}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
              />
            ))}
          </div>
        </SortableContext>
        {blocks.length === 0 && !item.heading && !item.text && !item.caption && !item.buttonLabel && (
          <span className="preview-slider__empty">Arrastra texto, botones, columnas o imágenes aquí</span>
        )}
      </div>
    </div>
  );
}

function TableCellZone({
  tableId,
  cell,
  rowIndex,
  cellIndex,
  border,
  align,
  padding,
  containerDepth,
  selectedId,
  onSelect,
  onDuplicate,
  onDelete,
}) {
  const containerId = tableCellContainerId(tableId, cell, rowIndex, cellIndex);
  const blocks = cell.blocks ?? [];
  const { setNodeRef, isOver } = useDroppable({
    id: `container:${containerId}`,
    data: { type: 'container', containerId, depth: containerDepth + 1 },
  });

  return (
    <td
      ref={setNodeRef}
      className={`preview-table__cell ${isOver ? 'is-over' : ''}`}
      style={{ border, textAlign: align, padding }}
    >
      {cell.imageUrl && <img src={cell.imageUrl} alt={cell.imageAlt || ''} draggable={false} />}
      {cell.text || ''}
      <SortableContext items={blocks.map((block) => block.id)} strategy={verticalListSortingStrategy}>
        <div className="preview-table__blocks">
          {blocks.map((block) => (
            <SortableBlock
              key={block.id}
              block={block}
              containerId={containerId}
              containerDepth={containerDepth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
            />
          ))}
        </div>
      </SortableContext>
      {blocks.length === 0 && !cell.imageUrl && !cell.text && (
        <span className="preview-table__empty">Arrastra bloques aquí</span>
      )}
    </td>
  );
}

function TablePreview({
  block,
  props,
  containerDepth,
  selectedId,
  onSelect,
  onDuplicate,
  onDelete,
}) {
  const headers = props.headers ?? [];
  const rows = props.rows ?? [];
  const border = `${Math.max(0, Number(props.borderWidth) || 0)}px solid ${props.borderColor || '#d1d5db'}`;
  return (
    <div className="preview-table">
      {props.caption && <p className="preview-table__caption">{props.caption}</p>}
      <table style={{ borderColor: props.borderColor || '#d1d5db' }}>
        {props.showHeader !== false && (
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
        )}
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
                    <TableCellZone
                      key={cell.id || cellIndex}
                      tableId={block.id}
                      cell={cell}
                      rowIndex={rowIndex}
                      cellIndex={cellIndex}
                      border={border}
                      align={props.align || 'left'}
                      padding={Number(props.cellPadding) || 10}
                      containerDepth={containerDepth}
                      selectedId={selectedId}
                      onSelect={onSelect}
                      onDuplicate={onDuplicate}
                      onDelete={onDelete}
                    />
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

function CategoryPreview({ props }) {
  const columns = Math.min(6, Math.max(1, Number(props.columns) || 3));
  return (
    <div className="category-pages-preview">
      {!props.categoryId && <span className="block-placeholder">Selecciona una categoría en las propiedades</span>}
      <div
        className={`category-pages__grid category-pages__grid--${['compact', 'medium', 'large'].includes(props.cardSize) ? props.cardSize : 'medium'}`}
        style={{ '--category-columns': columns }}
      >
        {Array.from({ length: columns }, (_, index) => (
          <div className="category-pages__card category-pages__card--preview" key={index}>
            {props.showImage !== false && <div className="category-pages__image category-pages__image--placeholder" />}
            <div className="category-pages__body">
              <strong>Tarjeta de página</strong>
              {props.showExcerpt !== false && <span>La descripción de cada página aparecerá aquí.</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FloatingActionsPreview({ props }) {
  const items = (props.items ?? []).filter((item) => item.enabled !== false && item.value);
  return (
    <div className="floating-actions-preview">
      {items.length > 0
        ? items.map((item, index) => (
            <span
              className="floating-actions-preview__item"
              key={item.id || index}
              style={{
                backgroundColor: item.backgroundColor || undefined,
                '--floating-action-text': item.backgroundColor ? '#fff' : undefined,
              }}
            >
              <FloatingActionIcon type={item.type} name={item.icon} /> {item.label || item.type}
            </span>
          ))
        : <span className="block-placeholder">Configura acciones de contacto para mostrarlas aquí.</span>}
    </div>
  );
}

function BlockPreview({ block, selectedId, onSelect, onDuplicate, onDelete, containerDepth = 0 }) {
  const props = block.props ?? {};

  switch (block.type) {
    case 'text':
      return <TextPreview props={props} />;
    case 'image':
      return <ImagePreview props={props} />;
    case 'video':
      return <MediaPreview type="video" props={props} />;
    case 'audio':
      return <MediaPreview type="audio" props={props} />;
    case 'button':
      return (
        <div
        className={`block-button block-button--${props.align || 'left'} block-button--vertical-${props.verticalAlign || 'top'} ${
          props.backgroundColor ? 'block-button--custom-bg' : ''
        } ${props.textColor ? 'block-button--custom-text' : ''} ${
          props.hoverBackgroundColor ? 'block-button--custom-hover-bg' : ''
        } ${props.hoverTextColor ? 'block-button--custom-hover-text' : ''}`}
        >
        <span
          className={`btn btn--${props.variant || 'primary'}`}
          style={{
            '--button-bg': props.backgroundColor || undefined,
            '--button-text': props.textColor || undefined,
            '--button-hover-bg': props.hoverBackgroundColor || undefined,
            '--button-hover-text': props.hoverTextColor || undefined,
            borderWidth: props.borderWidth === undefined ? undefined : `${props.borderWidth}px`,
            borderColor: props.borderColor || undefined,
          }}
        >
          {props.iconUrl ? (
            <img className="block-button__icon-image" src={props.iconUrl} alt={props.iconAlt || ''} />
          ) : props.iconName ? (
            <span className="material-symbols-outlined" aria-hidden="true">{props.iconName}</span>
          ) : null}
          {props.label || 'Botón'}
        </span>
        </div>
      );
    case 'slider':
      return (
        <SliderPreview
          block={block}
          containerDepth={containerDepth}
          selectedId={selectedId}
          onSelect={onSelect}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      );
    case 'gallery':
      return <GalleryPreview props={props} />;
    case 'category':
      return <CategoryPreview props={props} />;
    case 'divider':
      return <Divider props={props} preview />;
    case 'floatingActions':
      return <FloatingActionsPreview props={props} />;
    case 'table':
      return (
        <TablePreview
          block={block}
          props={props}
          containerDepth={containerDepth}
          selectedId={selectedId}
          onSelect={onSelect}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      );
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
              containerDepth={containerDepth}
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

function ColumnZone({ column, selectedId, onSelect, onDuplicate, onDelete, containerDepth = 0 }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `container:${column.id}`,
    data: { type: 'container', containerId: column.id, depth: containerDepth + 1 },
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
            containerDepth={containerDepth + 1}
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

function SortableBlock({
  block,
  containerId,
  containerDepth = 0,
  selectedId,
  onSelect,
  onDuplicate,
  onDelete,
}) {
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
      className={`block-node ${block.type === 'button' ? 'block-node--button' : ''} ${selected ? 'is-selected' : ''} ${isDragging ? 'is-dragging' : ''}`}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        ...blockSpacingStyle(block.style),
      }}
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
      <div className="block-node__preview" style={blockFrameStyle(block.style)}>
        <BlockPreview
          block={block}
          selectedId={selectedId}
          onSelect={onSelect}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          containerDepth={containerDepth}
        />
      </div>
    </div>
  );
}

export default function Canvas({ blocks, selectedId, onSelect, onDuplicate, onDelete }) {
  const { setNodeRef, isOver } = useDroppable({
    id: 'container:root',
    data: { type: 'container', containerId: 'root', depth: 0 },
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
            containerDepth={0}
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
