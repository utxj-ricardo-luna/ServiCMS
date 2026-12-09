import { BLOCK_DEFS } from './blockRegistry.js';

/** Crea un bloque nuevo con ids frescos y props clonadas. */
export function createBlock(type) {
  const definition = BLOCK_DEFS[type];
  if (!definition) throw new Error(`Tipo de bloque desconocido: ${type}`);

  const block = {
    id: crypto.randomUUID(),
    type,
    props: structuredClone(definition.defaults),
    style: {},
  };

  if (type === 'columns') {
    block.props.columns = [
      { id: crypto.randomUUID(), span: 6, blocks: [] },
      { id: crypto.randomUUID(), span: 6, blocks: [] },
    ];
  }

  return block;
}

export function slideContainerId(sliderId, item, index) {
  return `slide:${sliderId}:${item.id || `index-${index}`}`;
}

export function tableCellContainerId(tableId, cell, rowIndex, cellIndex) {
  return `cell:${tableId}:${cell.id || `${rowIndex}-${cellIndex}`}`;
}

/* ── Búsqueda y resolución de contenedores ──────────────────────────────── */

export function findBlock(blocks, id, containerId = 'root') {
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (block.id === id) return { block, index, siblings: blocks, containerId };

    if (block.type === 'columns') {
      for (const column of block.props?.columns ?? []) {
        const found = findBlock(Array.isArray(column.blocks) ? column.blocks : [], id, column.id);
        if (found) return found;
      }
    }
    if (block.type === 'slider') {
      for (const item of block.props?.items ?? []) {
        const found = findBlock(Array.isArray(item.blocks) ? item.blocks : [], id, item.id);
        if (found) return found;
      }
    }
    if (block.type === 'table') {
      for (const [rowIndex, row] of (block.props?.rows ?? []).entries()) {
        for (const [cellIndex, cell] of row.entries()) {
          const found = findBlock(
            Array.isArray(cell.blocks) ? cell.blocks : [],
            id,
            tableCellContainerId(block.id, cell, rowIndex, cellIndex)
          );
          if (found) return found;
        }
      }
    }
  }
  return null;
}

function findSlideMutable(blocks, containerId) {
  const [, sliderId] = containerId.split(':');
  const slider = findBlock(blocks, sliderId)?.block;
  if (slider?.type !== 'slider') return null;

  const items = slider.props?.items ?? [];
  const index = items.findIndex((item, itemIndex) => slideContainerId(slider.id, item, itemIndex) === containerId);
  if (index < 0) return null;
  if (!Array.isArray(items[index].blocks)) items[index].blocks = [];
  return items[index];
}

function findColumnMutable(blocks, columnId) {
  for (const block of blocks) {
    if (block.type === 'columns') {
      for (const column of block.props?.columns ?? []) {
        if (column.id === columnId) {
          if (!Array.isArray(column.blocks)) column.blocks = [];
          return column;
        }
        const nested = findColumnMutable(Array.isArray(column.blocks) ? column.blocks : [], columnId);
        if (nested) return nested;
      }
    }

    if (block.type === 'slider') {
      for (const item of block.props?.items ?? []) {
        const nested = findColumnMutable(Array.isArray(item.blocks) ? item.blocks : [], columnId);
        if (nested) return nested;
      }
    }

    if (block.type === 'table') {
      for (const [rowIndex, row] of (block.props?.rows ?? []).entries()) {
        for (const [cellIndex, cell] of row.entries()) {
          const nested = findColumnMutable(
            Array.isArray(cell.blocks) ? cell.blocks : [],
            columnId
          );
          if (nested) return nested;
        }
      }
    }
  }
  return null;
}

function findTableCellMutable(blocks, containerId) {
  const [, tableId] = containerId.split(':');
  const table = findBlock(blocks, tableId)?.block;
  if (table?.type !== 'table') return null;

  for (const [rowIndex, row] of (table.props?.rows ?? []).entries()) {
    for (const [cellIndex, cell] of row.entries()) {
      if (tableCellContainerId(tableId, cell, rowIndex, cellIndex) !== containerId) continue;
      if (!Array.isArray(cell.blocks)) cell.blocks = [];
      return cell;
    }
  }
  return null;
}

function containsContainer(block, containerId) {
  if (block.type === 'columns') {
    return (block.props?.columns ?? []).some(
      (column) =>
        column.id === containerId ||
        (column.blocks ?? []).some((child) => containsContainer(child, containerId))
    );
  }
  if (block.type === 'slider') {
    return (block.props?.items ?? []).some(
      (item, index) =>
        slideContainerId(block.id, item, index) === containerId ||
        (item.blocks ?? []).some((child) => containsContainer(child, containerId))
    );
  }
  if (block.type === 'table') {
    return (block.props?.rows ?? []).some((row, rowIndex) =>
      row.some((cell, cellIndex) =>
        tableCellContainerId(block.id, cell, rowIndex, cellIndex) === containerId ||
        (cell.blocks ?? []).some((child) => containsContainer(child, containerId))
      )
    );
  }
  return false;
}

/** Devuelve el array mutable de la raíz, una columna o el contenido de una diapositiva. */
export function resolveContainer(blocks, containerId) {
  if (containerId === 'root') return blocks;
  if (containerId.startsWith('slide:')) {
    const slide = findSlideMutable(blocks, containerId);
    return slide ? slide.blocks : null;
  }
  if (containerId.startsWith('cell:')) {
    const cell = findTableCellMutable(blocks, containerId);
    return cell ? cell.blocks : null;
  }
  const column = findColumnMutable(blocks, containerId);
  return column ? column.blocks : null;
}

/* ── Mutaciones inmutables (clonan el árbol) ────────────────────────────── */

export function insertBlock(blocks, containerId, index, block) {
  const next = structuredClone(blocks);
  const container = resolveContainer(next, containerId);
  if (!container) return blocks;
  const at = Math.max(0, Math.min(index ?? container.length, container.length));
  container.splice(at, 0, block);
  return next;
}

export function removeBlock(blocks, id) {
  const next = structuredClone(blocks);
  const found = findBlock(next, id);
  if (!found) return blocks;
  found.siblings.splice(found.index, 1);
  return next;
}

export function updateBlock(blocks, id, updater) {
  const next = structuredClone(blocks);
  const found = findBlock(next, id);
  if (!found) return blocks;
  found.siblings[found.index] =
    typeof updater === 'function' ? updater(found.block) : { ...found.block, ...updater };
  return next;
}

export function moveBlock(blocks, activeId, destinationContainerId, index) {
  const next = structuredClone(blocks);
  const source = findBlock(next, activeId);
  if (!source) return blocks;
  if (containsContainer(source.block, destinationContainerId)) return blocks;

  const destination = resolveContainer(next, destinationContainerId);
  if (!destination) return blocks;

  const [moved] = source.siblings.splice(source.index, 1);
  let target = index ?? destination.length;
  if (source.siblings === destination && source.index < target) target -= 1;
  target = Math.max(0, Math.min(target, destination.length));
  destination.splice(target, 0, moved);
  return next;
}

function cloneWithNewIds(block) {
  const clone = structuredClone(block);
  clone.id = crypto.randomUUID();
  if (clone.type === 'columns') {
    clone.props.columns = (clone.props.columns ?? []).map((column) => ({
      ...column,
      id: crypto.randomUUID(),
      blocks: (column.blocks ?? []).map(cloneWithNewIds),
    }));
  }
  if (clone.type === 'slider') {
    clone.props.items = (clone.props.items ?? []).map((item) => ({
      ...item,
      blocks: (item.blocks ?? []).map(cloneWithNewIds),
    }));
  }
  if (clone.type === 'table') {
    clone.props.rows = (clone.props.rows ?? []).map((row) =>
      row.map((cell) => ({
        ...cell,
        id: crypto.randomUUID(),
        blocks: (cell.blocks ?? []).map(cloneWithNewIds),
      }))
    );
  }
  return clone;
}

export function duplicateBlock(blocks, id) {
  const next = structuredClone(blocks);
  const found = findBlock(next, id);
  if (!found) return blocks;
  const copy = cloneWithNewIds(found.block);
  found.siblings.splice(found.index + 1, 0, copy);
  return { blocks: next, copy };
}
