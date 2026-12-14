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
  'table',
  'divider',
  'floatingActions',
]);

const MAX_BLOCKS = 400;
const MAX_DEPTH = 3;
const FONT_FAMILIES = new Set(['system', 'arial', 'verdana', 'georgia', 'times', 'trebuchet']);
const CUSTOM_FONT_FAMILY = /^custom:[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const TEXT_ANIMATIONS = new Set(['none', 'fade', 'fade-up', 'slide-left', 'zoom']);
const FLOATING_ACTION_TYPES = new Set(['email', 'whatsapp', 'phone', 'facebook', 'x', 'instagram']);
const HEX_COLOR = /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i;
const SLIDER_IMAGE_POSITIONS = new Set(['center center', 'center top', 'center bottom']);

function normalizeHexColor(value) {
  const color = String(value ?? '').trim();
  return HEX_COLOR.test(color) ? color : '';
}

function normalizePublicUrl(value) {
  const raw = String(value ?? '').trim().slice(0, 1000);
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const url = new URL(raw);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
}

function normalizeFloatingActionValue(type, value) {
  const raw = String(value ?? '').trim().slice(0, 500);
  if (type === 'email') {
    return /^[a-z\d._%+-]+@[a-z\d.-]+\.[a-z]{2,}$/i.test(raw) ? raw : '';
  }
  if (type === 'phone') {
    const phone = raw.replace(/[^\d+]/g, '');
    return /^\+?\d{5,20}$/.test(phone) ? phone : '';
  }
  if (type === 'whatsapp') {
    const phone = raw.replace(/\D/g, '');
    return phone.length >= 7 && phone.length <= 15 ? phone : '';
  }
  if (['facebook', 'x', 'instagram'].includes(type)) {
    try {
      const url = new URL(raw);
      return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
    } catch {
      return '';
    }
  }
  return '';
}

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
    font: (_tagName, attribs) => ({
      tagName: 'span',
      attribs: attribs.color ? { style: `color: ${attribs.color}` } : {},
    }),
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
        next.props.animation = TEXT_ANIMATIONS.has(next.props.animation) ? next.props.animation : 'none';
        next.props.fontFamily =
          next.props.fontFamily === 'site' ||
          FONT_FAMILIES.has(next.props.fontFamily) ||
          CUSTOM_FONT_FAMILY.test(String(next.props.fontFamily ?? ''))
            ? next.props.fontFamily
            : 'site';
      }

      if (next.type === 'image') {
        next.props.widthMode = ['auto', 'container', 'percent', 'pixels'].includes(next.props.widthMode)
          ? next.props.widthMode
          : 'auto';
        const widthPercent = Number(next.props.widthPercent);
        next.props.widthPercent = Number.isFinite(widthPercent)
          ? Math.min(100, Math.max(10, Math.round(widthPercent)))
          : 100;
        const widthPx = Number(next.props.widthPx);
        next.props.widthPx = Number.isFinite(widthPx)
          ? Math.min(3000, Math.max(1, Math.round(widthPx)))
          : 800;
      }

      if (next.type === 'button') {
        next.props.iconName = /^[a-z][a-z0-9_]{0,47}$/.test(String(next.props.iconName ?? ''))
          ? String(next.props.iconName)
          : '';
        next.props.iconUrl = normalizePublicUrl(next.props.iconUrl);
        next.props.iconAlt = String(next.props.iconAlt ?? '').slice(0, 200);
        next.props.verticalAlign = ['top', 'center', 'bottom'].includes(next.props.verticalAlign)
          ? next.props.verticalAlign
          : 'top';
        const borderWidth = Number(next.props.borderWidth);
        next.props.borderWidth = Number.isFinite(borderWidth)
          ? Math.min(8, Math.max(0, borderWidth))
          : 1;
        next.props.borderColor = normalizeHexColor(next.props.borderColor);
        next.props.hoverBackgroundColor = normalizeHexColor(next.props.hoverBackgroundColor);
        next.props.hoverTextColor = normalizeHexColor(next.props.hoverTextColor);
      }

      if (next.type === 'slider') {
        next.props.overlayFontFamily =
          FONT_FAMILIES.has(next.props.overlayFontFamily) ||
          CUSTOM_FONT_FAMILY.test(String(next.props.overlayFontFamily ?? ''))
            ? next.props.overlayFontFamily
            : 'system';
        next.props.overlayHeadingSize = Math.min(64, Math.max(14, Number(next.props.overlayHeadingSize) || 36));
        next.props.overlayBodySize = Math.min(40, Math.max(10, Number(next.props.overlayBodySize) || 18));
        next.props.overlayHeadingAnimation = TEXT_ANIMATIONS.has(next.props.overlayHeadingAnimation)
          ? next.props.overlayHeadingAnimation
          : 'none';
        next.props.overlayBodyAnimation = TEXT_ANIMATIONS.has(next.props.overlayBodyAnimation)
          ? next.props.overlayBodyAnimation
          : 'none';
      }

      if (next.type === 'divider') {
        next.props.design = ['line', 'wave', 'dots', 'zigzag', 'gradient'].includes(next.props.design)
          ? next.props.design
          : 'line';
        next.props.style = ['solid', 'dashed', 'dotted', 'double'].includes(next.props.style)
          ? next.props.style
          : 'solid';
        next.props.color = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(String(next.props.color ?? ''))
          ? next.props.color
          : '#d1d5db';
        next.props.width = Math.min(100, Math.max(10, Number(next.props.width) || 100));
        next.props.thickness = Math.min(12, Math.max(1, Number(next.props.thickness) || 1));
        next.props.spacing = Math.min(120, Math.max(0, Number(next.props.spacing) || 0));
      }

      if (next.type === 'floatingActions') {
        next.props.position = [
          'left-top', 'center-top', 'right-top',
          'left-center', 'right-center',
          'left-bottom', 'center-bottom', 'right-bottom', 'custom',
        ].includes(next.props.position) ? next.props.position : 'right-bottom';
        const customXPercent = Number(next.props.customXPercent);
        const customYPercent = Number(next.props.customYPercent);
        next.props.customXPercent = Math.min(98, Math.max(2, Number.isFinite(customXPercent) ? customXPercent : 50));
        next.props.customYPercent = Math.min(98, Math.max(2, Number.isFinite(customYPercent) ? customYPercent : 50));
        next.props.direction = next.props.direction === 'horizontal' ? 'horizontal' : 'vertical';
        next.props.items = (Array.isArray(next.props.items) ? next.props.items : [])
          .slice(0, 12)
          .map((item) => ({
            id: String(item?.id || '').slice(0, 64),
            type: FLOATING_ACTION_TYPES.has(item?.type) ? item.type : 'whatsapp',
            label: String(item?.label ?? '').slice(0, 80),
            icon: String(item?.icon ?? '').trim().slice(0, 40),
            backgroundColor: normalizeHexColor(item?.backgroundColor),
            value: normalizeFloatingActionValue(
              FLOATING_ACTION_TYPES.has(item?.type) ? item.type : 'whatsapp',
              item?.value
            ),
            enabled: item?.enabled !== false,
          }));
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

      if (next.type === 'table') {
        const headers = Array.isArray(next.props.headers) ? next.props.headers.slice(0, 12) : [];
        next.props.headers = headers.map((header) => String(header ?? '').slice(0, 120));
        next.props.showHeader = next.props.showHeader !== false;
        const rows = Array.isArray(next.props.rows) ? next.props.rows.slice(0, 100) : [];
        next.props.rows = rows.map((row) =>
          Array.isArray(row)
            ? row.slice(0, headers.length).map((cell) => ({
                id: String(cell?.id || '').slice(0, 64),
                text: String(cell?.text ?? '').slice(0, 2000),
                imageUrl: String(cell?.imageUrl ?? ''),
                imageAlt: String(cell?.imageAlt ?? '').slice(0, 300),
                blocks: visit(Array.isArray(cell?.blocks) ? cell.blocks : [], depth + 1),
              }))
            : []
        );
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
                  imagePosition: SLIDER_IMAGE_POSITIONS.has(item.imagePosition)
                    ? item.imagePosition
                    : 'center center',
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
