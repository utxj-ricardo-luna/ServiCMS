import { useDraggable } from '@dnd-kit/core';
import { BLOCK_DEFS, PALETTE_GROUPS } from './blockRegistry.js';

function PaletteItem({ type, onAdd }) {
  const definition = BLOCK_DEFS[type];
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${type}`,
    data: { type: 'palette', blockType: type },
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      className={`palette-item ${isDragging ? 'is-dragging' : ''}`}
      onClick={() => onAdd(type)}
      title={`${definition.description} — clic para añadir al final`}
      {...attributes}
      {...listeners}
    >
      <span className="palette-item__icon">{definition.icon}</span>
      <span className="palette-item__text">
        <strong>{definition.label}</strong>
        <small>{definition.description}</small>
      </span>
    </button>
  );
}

export default function Palette({ onAdd }) {
  return (
    <aside className="builder-palette">
      <div className="builder-panel-title">Bloques</div>
      <p className="builder-palette__hint">Arrastra al lienzo o haz clic para añadir.</p>
      {PALETTE_GROUPS.map((group) => (
        <div className="palette-group" key={group.label}>
          <p className="palette-group__label">{group.label}</p>
          {group.types.map((type) => (
            <PaletteItem key={type} type={type} onAdd={onAdd} />
          ))}
        </div>
      ))}
    </aside>
  );
}
