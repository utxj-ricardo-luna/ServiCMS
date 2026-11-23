import { useEffect, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { BLOCK_DEFS } from './blockRegistry.js';
import { createBlock, duplicateBlock, findBlock, insertBlock, moveBlock, removeBlock, resolveContainer, updateBlock } from './blockTree.js';
import Canvas from './Canvas.jsx';
import Inspector from './Inspector.jsx';
import Palette from './Palette.jsx';
import MediaPicker from '../components/MediaPicker.jsx';

/** Prioriza el contenedor más específico alcanzado por el puntero y sus bloques. */
function collisionDetection(args) {
  const pointerCollisions = pointerWithin(args);

  if (pointerCollisions.length > 0) {
    const getData = (collision) =>
      args.droppableContainers?.get?.(collision.id)?.data?.current;
    const containerCollisions = pointerCollisions.filter(
      (collision) => getData(collision)?.type === 'container'
    );
    const targetContainer = containerCollisions.reduce((deepest, collision) => {
      const current = getData(collision);
      if (!deepest || (current.depth ?? 0) > (getData(deepest).depth ?? 0)) return collision;
      return deepest;
    }, null);
    const targetContainerId = targetContainer ? getData(targetContainer).containerId : 'root';
    const blockCollision = pointerCollisions.find((collision) => {
      const data = getData(collision);
      return data?.type === 'block' && (data.containerId || 'root') === targetContainerId;
    });

    if (blockCollision) return [blockCollision];
    if (targetContainer) return [targetContainer];

    return [pointerCollisions[0]];
  }

  const rectCollisions = rectIntersection(args);
  if (rectCollisions.length > 0) return rectCollisions;
  return closestCenter(args);
}

export default function BlockEditor({ value, onChange, pagePanel = null }) {
  const [selectedId, setSelectedId] = useState(null);
  const [dragLabel, setDragLabel] = useState('');
  const [picker, setPicker] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (selectedId && !findBlock(value, selectedId)) setSelectedId(null);
  }, [value, selectedId]);

  const selectedBlock = selectedId ? findBlock(value, selectedId)?.block ?? null : null;

  const addBlock = (type) => {
    const block = createBlock(type);
    onChange(insertBlock(value, 'root', value.length, block));
    setSelectedId(block.id);
  };

  const updateSelected = (nextBlock) => {
    if (!selectedId) return;
    onChange(updateBlock(value, selectedId, nextBlock));
  };

  const deleteBlock = (id) => {
    const found = findBlock(value, id);
    const hasColumnChildren = found?.block.type === 'columns' &&
      (found.block.props?.columns ?? []).some((column) => (column.blocks ?? []).length > 0);
    const hasSlideChildren = found?.block.type === 'slider' &&
      (found.block.props?.items ?? []).some((item) => (item.blocks ?? []).length > 0);
    const hasChildren = hasColumnChildren || hasSlideChildren;
    if (hasChildren && !window.confirm('Este bloque contiene otros bloques. ¿Eliminar todo el contenido?')) {
      return;
    }
    onChange(removeBlock(value, id));
    if (selectedId === id) setSelectedId(null);
  };

  const duplicate = (id) => {
    const result = duplicateBlock(value, id);
    if (result.blocks !== value) {
      onChange(result.blocks);
      setSelectedId(result.copy.id);
    }
  };

  const handleDragStart = ({ active }) => {
    const data = active.data.current;
    if (data?.type === 'palette') setDragLabel(BLOCK_DEFS[data.blockType]?.label ?? 'Bloque');
    else if (data?.type === 'block') setDragLabel(BLOCK_DEFS[data.block.type]?.label ?? 'Mover bloque');
  };

  const handleDragEnd = ({ active, over }) => {
    setDragLabel('');
    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;
    if (!overData) return;

    const containerId =
      overData.type === 'container'
        ? overData.containerId
        : overData.type === 'block'
          ? overData.containerId
          : null;
    if (!containerId) return;

    const destination = resolveContainer(value, containerId);
    if (!destination) return;

    let index = destination.length;
    if (overData.type === 'block') {
      const overIndex = destination.findIndex((block) => block.id === over.id);
      if (overIndex >= 0) index = overIndex;
    }

    if (activeData?.type === 'palette') {
      // Las columnas solo pueden anidarse en la raíz para mantener el diseño legible.
      if (
        activeData.blockType === 'columns' &&
        containerId !== 'root' &&
        !containerId.startsWith('slide:')
      ) return;
      const block = createBlock(activeData.blockType);
      onChange(insertBlock(value, containerId, index, block));
      setSelectedId(block.id);
      return;
    }

    if (activeData?.type === 'block') {
      if (active.id === over.id) return;
      const found = findBlock(value, active.id);
      if (!found) return;
      if (
        containerId !== 'root' &&
        !containerId.startsWith('slide:') &&
        found.block.type === 'columns'
      ) return;
      onChange(moveBlock(value, active.id, containerId, index));
      setSelectedId(active.id);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragLabel('')}
    >
      <div className="builder">
        <Palette onAdd={addBlock} />
        <Canvas
          blocks={value}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onDuplicate={duplicate}
          onDelete={deleteBlock}
        />
        <aside className="builder-sidebar">
          {selectedBlock ? (
            <Inspector
              block={selectedBlock}
              onChange={updateSelected}
              onDelete={deleteBlock}
              onDuplicate={duplicate}
              onPickMedia={(callback, type = 'image') =>
                setPicker({
                  callback,
                  type,
                  title: type === 'video' ? 'Seleccionar vídeo' : type === 'audio' ? 'Seleccionar audio' : 'Seleccionar imagen',
                })
              }
              onClose={() => setSelectedId(null)}
            />
          ) : (
            pagePanel ?? (
              <div className="inspector inspector--empty">
                <div className="inspector__empty-icon">☝</div>
                <h3>Selecciona un bloque</h3>
                <p>Haz clic en un bloque del lienzo para editar sus propiedades.</p>
              </div>
            )
          )}
        </aside>
      </div>

      <DragOverlay dropAnimation={null}>
        {dragLabel ? <div className="drag-overlay">{dragLabel}</div> : null}
      </DragOverlay>

      <MediaPicker
        open={Boolean(picker)}
        title={picker?.title}
        type={picker?.type}
        onClose={() => setPicker(null)}
        onSelect={(media) => picker?.callback?.(media)}
      />
    </DndContext>
  );
}
