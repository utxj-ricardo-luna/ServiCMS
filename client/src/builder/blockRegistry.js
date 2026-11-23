export const BLOCK_DEFS = {
  text: {
    label: 'Texto',
    icon: '¶',
    description: 'Texto enriquecido con alineación y tamaño',
    defaults: {
      html: '<p>Escribe tu texto aquí…</p>',
      align: 'left',
      size: 'md',
      color: '',
    },
  },
  image: {
    label: 'Imagen',
    icon: '▣',
    description: 'Imagen desde la biblioteca de medios',
    defaults: {
      mediaId: null,
      url: '',
      alt: '',
      caption: '',
      href: '',
      target: '_self',
    },
  },
  columns: {
    label: 'Columnas',
    icon: '▥',
    description: 'Fila con 1 a 4 columnas arrastrables',
    defaults: {
      gap: 24,
      columns: [],
    },
  },
  table: {
    label: 'Tabla',
    icon: '▦',
    description: 'Tabla editable con bordes, alineación e imágenes',
    defaults: {
      headers: ['Columna 1', 'Columna 2', 'Columna 3'],
      rows: [
        [
          { text: '', imageUrl: '', imageAlt: '' },
          { text: '', imageUrl: '', imageAlt: '' },
          { text: '', imageUrl: '', imageAlt: '' },
        ],
      ],
      align: 'left',
      headerAlign: 'left',
      borderWidth: 1,
      borderColor: '#d1d5db',
      headerBackground: '#f3f4f6',
      cellBackground: '#ffffff',
      zebra: true,
      cellPadding: 10,
      caption: '',
    },
  },
  button: {
    label: 'Botón',
    icon: '⬭',
    description: 'Enlace interno o externo con estilo',
    defaults: {
      label: 'Botón',
      href: '#',
      target: '_self',
      variant: 'primary',
      align: 'left',
    },
  },
  slider: {
    label: 'Carrusel',
    icon: '◫',
    description: 'Slider de imágenes con transición configurable',
    defaults: {
      items: [],
      autoplay: true,
      interval: 5000,
      transition: 600,
      effect: 'slide',
      height: 460,
      showArrows: true,
      showDots: true,
    },
  },
  gallery: {
    label: 'Galería',
    icon: '▦',
    description: 'Mosaico o cuadrícula de imágenes con lightbox',
    defaults: {
      items: [],
      columns: 3,
      gap: 12,
      layout: 'grid',
      lightbox: true,
    },
  },
  form: {
    label: 'Formulario',
    icon: '✉',
    description: 'Formulario del Form Builder con envío por email',
    defaults: {
      formId: null,
      align: 'left',
    },
  },
};

export const PALETTE_GROUPS = [
  { label: 'Básicos', types: ['text', 'image', 'button'] },
  { label: 'Estructura', types: ['columns', 'table'] },
  { label: 'Dinámicos', types: ['slider', 'gallery'] },
  { label: 'Integraciones', types: ['form'] },
];
