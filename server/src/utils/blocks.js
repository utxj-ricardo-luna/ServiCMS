import sanitizeHtml from 'sanitize-html';
import { ApiError } from './http.js';

export const BLOCK_TYPES = Object.freeze([
  'text',
  'image',
  'columns',
  'button',
  'slider',
  'gallery',
  'video',
  'audio',
  'category',
  'form',
]);

const MAX_BLOCKS = 400;
const MAX_DEPTH = 3;

const SANITIZE_OPTIONS = {
  allowedTags: [
    'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'mark', 'small', 'sub', 'sup',
    'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'a', 'span', 'code', 'pre',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    span: ['style'],
    p: ['style'],
    h1: ['style'], h2: ['style'], h3: ['style'], h4: ['style'],
    li: ['style'],
    td: ['style'], th: ['style'],
  },
  allowedStyles: {
    '*': {
      color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i],
      'text-align': [/^(left|right|center|justify)$/i],
      'font-size': [/^\d{1,2}(\.\d+)?(px|rem|em|%)$/i],
      'font-weight': [/^(normal|bold|[1-9]00)$/i],
    },
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { a: ['http', 'https', 'mailto', 'tel'] },
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: {
        ...attribs,
        rel: 'noopener noreferrer',
        ...(attribs.target === '_blank' ? { target: '_blank' } : {}),
      },
    }),
  },
};

/** Limpia HTML de bloques de texto (defensa XSS en servidor). */
export function sanitizeRichText(html = '') {
  return sanitizeHtml(String(html), SANITIZE_OPTIONS);
}

/** Valida y normaliza recursivamente la estructura de bloques. */
export function sanitizeBlocks(blocks) {
  if (!Array.isArray(blocks)) throw new ApiError(400, '`blocks` debe ser un array');
  if (blocks.length > MAX_BLOCKS) throw new ApiError(400, `Máximo ${MAX_BLOCKS} bloques por página`);

  const visit = (list, depth) => {
    if (depth > MAX_DEPTH) throw new ApiError(400, 'Profundidad de bloques excedida');
    return list.map((block) => {
      if (!block || typeof block !== 'object') throw new ApiError(400, 'Bloque inválido');
      if (!BLOCK_TYPES.includes(block.type)) {
        throw new ApiError(400, `Tipo de bloque no soportado: ${block.type}`);
      }
      const next = {
        id: String(block.id || '').slice(0, 64),
        type: block.type,
        props: block.props && typeof block.props === 'object' ? { ...block.props } : {},
        style: block.style && typeof block.style === 'object' ? { ...block.style } : {},
      };

      if (next.type === 'text') {
        next.props.html = sanitizeRichText(next.props.html ?? '');
      }

      if (next.type === 'columns') {
        const columns = Array.isArray(next.props.columns) ? next.props.columns : [];
        if (columns.length < 1 || columns.length > 6) {
          throw new ApiError(400, 'Un bloque de columnas debe tener entre 1 y 6 columnas');
        }
        next.props.columns = columns.map((column) => ({
          id: String(column.id || '').slice(0, 64),
          span: Math.min(12, Math.max(1, Number(column.span) || 6)),
          blocks: visit(Array.isArray(column.blocks) ? column.blocks : [], depth + 1),
        }));
      }

      if (next.type === 'slider' || next.type === 'gallery') {
        const items = Array.isArray(next.props.items) ? next.props.items : [];
        next.props.items = items
          .filter((item) => item && item.url)
          .slice(0, 60)
          .map((item) => ({
            id: String(item.id || ''),
            mediaId: item.mediaId ? String(item.mediaId) : null,
            url: String(item.url),
            alt: String(item.alt ?? '').slice(0, 300),
            caption: String(item.caption ?? '').slice(0, 300),
            heading: String(item.heading ?? '').slice(0, 300),
            text: String(item.text ?? '').slice(0, 2000),
            buttonLabel: String(item.buttonLabel ?? '').slice(0, 120),
            ...(next.type === 'slider'
              ? {
                  blocks: Array.isArray(item.blocks) && item.blocks.length
                    ? visit(item.blocks, depth + 1)
                    : [],
                }
              : {}),
          }));
      }

      return next;
    });
  };

  return visit(blocks, 0);
}
