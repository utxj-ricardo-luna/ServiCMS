/** Estilos visuales comunes que el editor aplica a cualquier bloque. */
export function normalizeBlockStyle(style = {}) {
  const source = style && typeof style === 'object' ? style : {};
  const radius = Number(source.radius);
  const padding = Number(source.padding);
  return {
    radius: Number.isFinite(radius) ? Math.min(120, Math.max(0, Math.round(radius))) : 0,
    padding:
      source.padding === '' || source.padding === null || source.padding === undefined || !Number.isFinite(padding)
        ? null
        : Math.min(160, Math.max(0, Math.round(padding))),
    background: String(source.background ?? '').trim(),
  };
}

/** Devuelve el objeto `style` de React para el marco de un bloque. */
export function blockFrameStyle(style = {}) {
  const normalized = normalizeBlockStyle(style);
  const frame = {};
  if (normalized.radius > 0) {
    frame.borderRadius = `${normalized.radius}px`;
    frame.overflow = 'hidden';
  }
  if (normalized.background) frame.background = normalized.background;
  if (normalized.padding !== null) frame.padding = `${normalized.padding}px`;
  return Object.keys(frame).length > 0 ? frame : undefined;
}
