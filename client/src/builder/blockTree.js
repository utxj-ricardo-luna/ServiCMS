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
  }
  return null;
}

function findColumnMutable(blocks, columnId) {
  for (const block of blocks) {
    if (block.type !== 'columns') continue;
    for (const column of block.props?.columns ?? []) {
      if (column.id === columnId) {
        if (!Array.isArray(column.blocks)) column.blocks = [];
        return column;
      }
      const nested = findColumnMutable(Array.isArray(column.blocks) ? column.blocks : [], columnId);
      if (nested) return nested;
    }
  }
  return null;
}

/** Devuelve el array mutable del contenedor ('root' o id de columna). */
export function resolveContainer(blocks, containerId) {
  if (containerId === 'root') return blocks;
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

  // Evitar anidar bloques de columnas dentro de columnas (UX y legibilidad).
  if (destinationContainerId !== 'root' && source.block.type === 'columns') return blocks;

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
