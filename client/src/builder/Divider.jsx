const DESIGNS = new Set(['line', 'wave', 'dots', 'zigzag', 'gradient']);

export default function Divider({ props = {}, preview = false }) {
  const design = DESIGNS.has(props.design) ? props.design : 'line';
  const width = Math.min(100, Math.max(10, Number(props.width) || 100));
  const thickness = Math.min(12, Math.max(1, Number(props.thickness) || 1));
  const lineStyle = ['solid', 'dashed', 'dotted', 'double'].includes(props.style) ? props.style : 'solid';
  const artStyle = {
    width: `${width}%`,
    '--divider-color': props.color || '#d1d5db',
    '--divider-thickness': `${thickness}px`,
  };
  const className = `block-divider block-divider--${design}${preview ? ' block-divider--preview' : ''}`;

  return (
    <div
      className={className}
      style={{ paddingBlock: `${Math.min(120, Math.max(0, Number(props.spacing) || 0))}px` }}
      role="separator"
      aria-orientation="horizontal"
    >
      {design === 'wave' ? (
        <svg className="block-divider__art" style={artStyle} viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 20 C50 -4 100 -4 150 20 S250 44 300 20" />
        </svg>
      ) : design === 'zigzag' ? (
        <svg className="block-divider__art" style={artStyle} viewBox="0 0 120 24" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 20 L15 4 L30 20 L45 4 L60 20 L75 4 L90 20 L105 4 L120 20" />
        </svg>
      ) : design === 'dots' ? (
        <span className="block-divider__art block-divider__art--dots" style={artStyle} aria-hidden="true" />
      ) : (
        <hr
          style={{
            ...artStyle,
            borderTop: design === 'gradient' ? '0' : `${thickness}px ${lineStyle} ${props.color || '#d1d5db'}`,
            height: design === 'gradient' ? `${thickness}px` : undefined,
          }}
        />
      )}
    </div>
  );
}
