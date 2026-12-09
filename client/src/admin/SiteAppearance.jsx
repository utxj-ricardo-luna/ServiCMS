import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { DEFAULT_SITE_THEME, fontFaceCss, fontFamilyCss, withThemeDefaults } from '../lib/siteTheme.js';
import { Field, Loading, Notice, PageHeader, Switch } from './ui.jsx';
import RichText from '../builder/RichText.jsx';
import BlockEditor from '../builder/BlockEditor.jsx';

const DEFAULT_FOOTER_DESIGN = {
  html: '<p></p>',
  blocks: [],
  layout: 'split',
  backgroundColor: '',
  textColor: '',
  paddingY: 24,
  showMenu: true,
};

const FONT_MIME_FORMATS = {
  'font/woff2': 'woff2',
  'font/woff': 'woff',
  'font/ttf': 'truetype',
  'font/otf': 'opentype',
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
  })[character]);
}

const PALETTE_FIELDS = [
  ['brand', 'Color principal'],
  ['brandDark', 'Color principal oscuro'],
  ['brandSoft', 'Fondo suave del color principal'],
  ['background', 'Fondo del sitio'],
  ['surface', 'Superficie'],
  ['surfaceAlt', 'Superficie secundaria'],
  ['text', 'Texto principal'],
  ['textSoft', 'Texto secundario'],
  ['muted', 'Texto atenuado'],
  ['border', 'Bordes'],
  ['borderStrong', 'Bordes resaltados'],
];

export default function SiteAppearance() {
  const [theme, setTheme] = useState(DEFAULT_SITE_THEME);
  const [footerDesign, setFooterDesign] = useState(DEFAULT_FOOTER_DESIGN);
  const [fontAssets, setFontAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [footerSaving, setFooterSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [footerDirty, setFooterDirty] = useState(false);
  const [fontUploading, setFontUploading] = useState(false);
  const fontInputRef = useRef(null);

  useEffect(() => {
    let alive = true;
    Promise.all([api.get('/settings/theme'), api.get('/settings/footer')])
      .then(([themeResponse, footerResponse]) => {
        if (!alive) return;
        setTheme(withThemeDefaults(themeResponse.data.theme));
        const legacyText = footerResponse.data.footer_text ?? '';
        setFooterDesign({
          ...DEFAULT_FOOTER_DESIGN,
          ...(footerResponse.data.design ?? {}),
          html: footerResponse.data.design?.html ??
            (legacyText ? `<p>${escapeHtml(legacyText).replace(/\r?\n/g, '<br>')}</p>` : DEFAULT_FOOTER_DESIGN.html),
        });
      })
      .catch((err) => {
        if (alive) setError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    api.get('/media?type=font&limit=100')
      .then((response) => {
        if (alive) setFontAssets(response.data);
      })
      .catch((err) => {
        if (alive) setError(`No se pudieron cargar las tipografías de medios: ${err.message}`);
      });
    return () => {
      alive = false;
    };
  }, []);

  const updatePalette = (mode, key, value) => {
    setTheme((current) => ({
      ...current,
      [mode]: { ...current[mode], [key]: value },
    }));
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await api.put('/settings/theme', { theme });
      setTheme(withThemeDefaults(response.data.theme));
      setDirty(false);
      setNotice('Tema guardado correctamente.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const saveFooter = async () => {
    setFooterSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await api.put('/settings/footer', { design: footerDesign });
      setFooterDesign({ ...DEFAULT_FOOTER_DESIGN, ...response.data.design });
      setFooterDirty(false);
      setNotice('Pie de página guardado correctamente.');
    } catch (err) {
      setError(err.message);
    } finally {
      setFooterSaving(false);
    }
  };

  const uploadFont = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    const mimeType = {
      woff2: 'font/woff2',
      woff: 'font/woff',
      ttf: 'font/ttf',
      otf: 'font/otf',
    }[extension];
    if (!mimeType) {
      setError('Formato no válido. Usa WOFF2, WOFF, TTF u OTF.');
      event.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('La tipografía no puede superar 10 MB.');
      event.target.value = '';
      return;
    }

    setFontUploading(true);
    setError('');
    setNotice('');
    try {
      const body = new FormData();
      body.append('files', new Blob([file], { type: mimeType }), file.name);
      const response = await api.upload('/media', body);
      const media = response.data?.[0];
      if (!media?.id || !media.public_url) throw new Error('El servidor no devolvió el archivo de tipografía.');
      const name = file.name.replace(/\.(woff2?|ttf|otf)$/i, '').slice(0, 80);
      const customFont = {
        id: media.id,
        name: name || 'Tipografía personalizada',
        url: media.public_url,
        format: FONT_MIME_FORMATS[mimeType],
      };
      setFontAssets((current) => [media, ...current.filter((asset) => asset.id !== media.id)]);
      setTheme((current) => ({
        ...current,
        customFonts: [...current.customFonts.filter((font) => font.id !== customFont.id), customFont].slice(0, 30),
      }));
      setDirty(true);
      setNotice('Tipografía cargada. Guarda el tema para activarla en el sitio.');
    } catch (err) {
      setError(err.message);
    } finally {
      setFontUploading(false);
      event.target.value = '';
    }
  };

  const addFontAsset = (media) => {
    const format = FONT_MIME_FORMATS[media.mime_type];
    if (!format) {
      setError('El archivo seleccionado no tiene un formato de tipografía permitido.');
      return;
    }
    if (theme.customFonts.length >= 30) return;
    const name = String(media.original_name || 'Tipografía personalizada')
      .replace(/\.(woff2?|ttf|otf)$/i, '')
      .slice(0, 80);
    setTheme((current) => ({
      ...current,
      customFonts: [
        ...current.customFonts,
        { id: media.id, name: name || 'Tipografía personalizada', url: media.public_url, format },
      ],
    }));
    setDirty(true);
  };

  const removeFont = (fontId) => {
    setTheme((current) => ({
      ...current,
      fontFamily: current.fontFamily === `custom:${fontId}` ? 'system' : current.fontFamily,
      customFonts: current.customFonts.filter((font) => font.id !== fontId),
    }));
    setDirty(true);
  };

  if (loading) return <Loading label="Cargando apariencia…" />;

  return (
    <>
      <PageHeader
        title="Apariencia del sitio"
        description="Elige el tema activo y personaliza por separado los colores claros y oscuros."
      >
        <button type="button" className="btn btn--primary" onClick={save} disabled={!dirty || saving}>
          {saving ? 'Guardando…' : 'Guardar tema'}
        </button>
      </PageHeader>

      {error && <Notice tone="error" onClose={() => setError('')}>{error}</Notice>}
      {notice && <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>}
      <style>{fontFaceCss(theme.customFonts)}</style>

      <section className="card site-appearance">
        <div className="card__head">
          <div>
            <h2>Tema activo</h2>
            <p className="muted">Se aplica al sitio público.</p>
          </div>
          {dirty && <span className="unsaved">● Sin guardar</span>}
        </div>
        <Field label="Modo">
          <select
            className="input"
            value={theme.mode}
            onChange={(event) => {
              setTheme((current) => ({ ...current, mode: event.target.value }));
              setDirty(true);
            }}
          >
            <option value="light">Claro</option>
            <option value="dark">Oscuro</option>
          </select>
        </Field>
        <Field label="Tipografía del sitio" help="Elige una fuente del sistema o una tipografía local del proyecto.">
          <select
            className="input"
            value={theme.fontFamily}
            onChange={(event) => {
              setTheme((current) => ({ ...current, fontFamily: event.target.value }));
              setDirty(true);
            }}
          >
            <option value="system">Inter / sistema (recomendada)</option>
            <option value="arial">Arial</option>
            <option value="verdana">Verdana</option>
            <option value="georgia">Georgia</option>
            <option value="times">Times New Roman</option>
            <option value="trebuchet">Trebuchet MS</option>
            {theme.customFonts.map((font) => (
              <option value={`custom:${font.id}`} key={font.id}>{font.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Cargar tipografía local" help="Formatos WOFF2, WOFF, TTF u OTF. Máximo 10 MB por archivo.">
          <input
            ref={fontInputRef}
            className="input"
            type="file"
            accept=".woff2,.woff,.ttf,.otf"
            onChange={uploadFont}
            disabled={fontUploading || theme.customFonts.length >= 30}
          />
          {fontUploading && <span className="muted">Cargando tipografía…</span>}
        </Field>
        {theme.customFonts.length > 0 && (
          <div className="project-font-list">
            {theme.customFonts.map((font) => (
              <div className="project-font-list__item" key={font.id}>
                <span style={{ fontFamily: `project-font-${font.id.replaceAll('-', '')}` }}>
                  {font.name}
                </span>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => removeFont(font.id)}>
                  Quitar del proyecto
                </button>
              </div>
            ))}
          </div>
        )}
        {fontAssets.some((asset) => !theme.customFonts.some((font) => font.id === asset.id)) && (
          <div className="project-font-assets">
            <strong>Fuentes de la biblioteca de medios</strong>
            {fontAssets
              .filter((asset) => !theme.customFonts.some((font) => font.id === asset.id))
              .map((asset) => (
                <div className="project-font-list__item" key={asset.id}>
                  <span>{asset.original_name}</span>
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={() => addFontAsset(asset)}
                    disabled={theme.customFonts.length >= 30}
                  >
                    Agregar
                  </button>
                </div>
              ))}
          </div>
        )}
      </section>

      <section className="card site-appearance">
        <div className="card__head">
          <div>
            <h2>Pie de página</h2>
            <p className="muted">Edita el contenido, la distribución y los colores. Los enlaces se administran en Menús dinámicos, en la ubicación Pie.</p>
          </div>
          {footerDirty && <span className="unsaved">● Sin guardar</span>}
        </div>
        <Field label="Contenido enriquecido">
          <RichText
            value={footerDesign.html}
            onChange={(html) => {
              setFooterDesign((current) => ({ ...current, html }));
              setFooterDirty(true);
            }}
            style={{ fontFamily: fontFamilyCss(theme.fontFamily, theme.customFonts) }}
          />
        </Field>
        <Field label="Componentes del pie de página" help="Agrega y organiza columnas, texto, imágenes, botones, tablas y otros bloques.">
          <BlockEditor
            value={footerDesign.blocks}
            onChange={(blocks) => {
              setFooterDesign((current) => ({ ...current, blocks }));
              setFooterDirty(true);
            }}
          />
        </Field>
        <div className="grid-2">
          <Field label="Distribución">
            <select
              className="input"
              value={footerDesign.layout}
              onChange={(event) => {
                setFooterDesign((current) => ({ ...current, layout: event.target.value }));
                setFooterDirty(true);
              }}
            >
              <option value="split">Menú y contenido en línea</option>
              <option value="stacked">Apilado a la izquierda</option>
              <option value="centered">Centrado</option>
            </select>
          </Field>
          <Field label={`Espaciado vertical: ${footerDesign.paddingY}px`}>
            <input
              type="range"
              min="8"
              max="80"
              value={footerDesign.paddingY}
              onChange={(event) => {
                setFooterDesign((current) => ({ ...current, paddingY: Number(event.target.value) }));
                setFooterDirty(true);
              }}
            />
          </Field>
          <Field label="Fondo del pie">
            <input
              className="input"
              type="color"
              value={footerDesign.backgroundColor || theme[theme.mode].surfaceAlt}
              onChange={(event) => {
                setFooterDesign((current) => ({ ...current, backgroundColor: event.target.value }));
                setFooterDirty(true);
              }}
            />
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => {
              setFooterDesign((current) => ({ ...current, backgroundColor: '' }));
              setFooterDirty(true);
            }}>Usar fondo del tema</button>
          </Field>
          <Field label="Color del texto">
            <input
              className="input"
              type="color"
              value={footerDesign.textColor || theme[theme.mode].text}
              onChange={(event) => {
                setFooterDesign((current) => ({ ...current, textColor: event.target.value }));
                setFooterDirty(true);
              }}
            />
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => {
              setFooterDesign((current) => ({ ...current, textColor: '' }));
              setFooterDirty(true);
            }}>Usar texto del tema</button>
          </Field>
        </div>
        <Switch
          checked={footerDesign.showMenu !== false}
          onChange={(showMenu) => {
            setFooterDesign((current) => ({ ...current, showMenu }));
            setFooterDirty(true);
          }}
          label="Mostrar menú de pie de página"
        />
        <button
          type="button"
          className="btn btn--primary"
          onClick={saveFooter}
          disabled={!footerDirty || footerSaving}
        >
          {footerSaving ? 'Guardando…' : 'Guardar pie de página'}
        </button>
      </section>

      {['light', 'dark'].map((mode) => (
        <section className="card site-appearance" key={mode}>
          <div className="card__head">
            <h2>{mode === 'light' ? 'Paleta clara' : 'Paleta oscura'}</h2>
          </div>
          <div className="grid-2">
            {PALETTE_FIELDS.map(([key, label]) => (
              <Field label={label} key={`${mode}-${key}`}>
                <div className="color-row">
                  <input
                    type="color"
                    value={theme[mode][key]}
                    onChange={(event) => updatePalette(mode, key, event.target.value)}
                    aria-label={label}
                  />
                  <code>{theme[mode][key]}</code>
                </div>
              </Field>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
