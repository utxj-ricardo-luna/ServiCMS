/** Estilos visuales comunes que el editor aplica a cualquier bloque. */
export function normalizeBlockStyle(style = {}) {
  const source = style && typeof style === 'object' ? style : {};
  const radius = Number(source.radius);
  const padding = Number(source.padding);
  const spacing = Number(source.spacing);
  return {
    radius:
      source.radius === '' || source.radius === null || source.radius === undefined || !Number.isFinite(radius)
        ? null
        : Math.min(120, Math.max(0, Math.round(radius))),
    padding:
      source.padding === '' || source.padding === null || source.padding === undefined || !Number.isFinite(padding)
        ? null
        : Math.min(160, Math.max(0, Math.round(padding))),
    spacing:
      source.spacing === '' || source.spacing === null || source.spacing === undefined || !Number.isFinite(spacing)
        ? null
        : Math.min(160, Math.max(0, Math.round(spacing))),
    background: String(source.background ?? '').trim(),
    backgroundImageUrl: String(source.backgroundImageUrl ?? '').trim(),
  };
}

/** Devuelve el objeto `style` de React para el marco de un bloque. */
export function blockFrameStyle(style = {}) {
  const normalized = normalizeBlockStyle(style);
  const frame = {};
  if (normalized.radius !== null) {
    frame.borderRadius = `${normalized.radius}px`;
    frame.overflow = 'hidden';
    frame['--block-radius'] = `${normalized.radius}px`;
  }
  if (normalized.background) frame.backgroundColor = normalized.background;
  if (normalized.backgroundImageUrl) {
    frame.backgroundImage = `url("${normalized.backgroundImageUrl}")`;
    frame.backgroundSize = 'cover';
    frame.backgroundPosition = 'center';
    frame.backgroundRepeat = 'no-repeat';
  }
  if (normalized.padding !== null) frame.padding = `${normalized.padding}px`;
  return Object.keys(frame).length > 0 ? frame : undefined;
}

export function blockSpacingStyle(style = {}) {
  const { spacing } = normalizeBlockStyle(style);
  return spacing === null ? undefined : { marginBottom: `${spacing}px` };
}

export function imageWidthStyle(props = {}) {
  const maxWidth = '100%';
  if (props.widthMode === 'container') return { width: '100%', maxWidth };
  if (props.widthMode === 'percent') {
    const parsedWidth = Number(props.widthPercent);
    const width = Number.isFinite(parsedWidth) ? Math.min(100, Math.max(10, Math.round(parsedWidth))) : 100;
    return { width: `${width}%`, maxWidth };
  }
  if (props.widthMode === 'pixels') {
    const parsedWidth = Number(props.widthPx);
    const width = Number.isFinite(parsedWidth) ? Math.min(3000, Math.max(1, Math.round(parsedWidth))) : 800;
    return { width: `${width}px`, maxWidth };
  }
  return { width: 'auto', maxWidth };
}
