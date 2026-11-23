import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { DEFAULT_SITE_THEME, withThemeDefaults } from '../lib/siteTheme.js';
import { Field, Loading, Notice, PageHeader } from './ui.jsx';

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
  const [footerText, setFooterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [footerSaving, setFooterSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [footerDirty, setFooterDirty] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([api.get('/settings/theme'), api.get('/settings/footer')])
      .then(([themeResponse, footerResponse]) => {
        if (!alive) return;
        setTheme(withThemeDefaults(themeResponse.data.theme));
        setFooterText(footerResponse.data.footer_text ?? '');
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
      const response = await api.put('/settings/footer', { footer_text: footerText });
      setFooterText(response.data.footer_text);
      setFooterDirty(false);
      setNotice('Pie de página guardado correctamente.');
    } catch (err) {
      setError(err.message);
    } finally {
      setFooterSaving(false);
    }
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
      </section>

      <section className="card site-appearance">
        <div className="card__head">
          <div>
            <h2>Pie de página</h2>
            <p className="muted">Edita el texto que se muestra en el pie del sitio público.</p>
          </div>
        </div>
        <Field label="Texto del pie de página">
          <textarea
            className="input"
            rows={3}
            maxLength={2000}
            value={footerText}
            onChange={(event) => {
              setFooterText(event.target.value);
              setFooterDirty(true);
            }}
          />
        </Field>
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
