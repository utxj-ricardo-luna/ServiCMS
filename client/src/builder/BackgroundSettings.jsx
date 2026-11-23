import { useState } from 'react';
import MediaPicker from '../components/MediaPicker.jsx';
import { Field, Switch } from '../admin/ui.jsx';

const WIDTH_PRESETS = [100, 90, 80, 75];
const MIN_WIDTH = 30;
const MAX_WIDTH = 100;

function clampWidth(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 100;
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(parsed)));
}

/**
 * Controles de fondo + medidas del contenedor (página o landing).
 * `settings` es el objeto JSONB y `onChange` recibe el objeto completo actualizado.
 * `showPageWidth` muestra la pregunta de ancho de página (100% de pantalla u otro %).
 */
export default function BackgroundSettings({ settings = {}, onChange, showPageWidth = false }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const background = settings.background ?? {};
  const type = background.type === 'image' ? 'image' : 'color';
  const opacity = Number.isFinite(Number(background.opacity)) ? Number(background.opacity) : 1;
  const widthPercent = clampWidth(settings.widthPercent ?? 100);
  const [customWidth, setCustomWidth] = useState(!WIDTH_PRESETS.includes(widthPercent));

  const setBackground = (patch) => {
    onChange({ ...settings, background: { ...background, ...patch } });
  };

  const setRoot = (patch) => onChange({ ...settings, ...patch });

  return (
    <div className="background-settings">
      <div className="grid-2">
        <Field label="Tipo de fondo">
          <select className="input" value={type} onChange={(event) => setBackground({ type: event.target.value })}>
            <option value="color">Color sólido</option>
            <option value="image">Imagen</option>
          </select>
        </Field>
        <Field label="Color base">
          <div className="color-row">
            <input
              type="color"
              value={background.color || '#ffffff'}
              onChange={(event) => setBackground({ color: event.target.value })}
            />
            <input
              className="input"
              value={background.color || ''}
              placeholder="#ffffff"
              onChange={(event) => setBackground({ color: event.target.value })}
            />
          </div>
        </Field>
      </div>

      {type === 'image' && (
        <Field label="Imagen de fondo">
          <div className="media-field">
            {background.imageUrl ? (
              <div className="media-field__preview">
                <img src={background.imageUrl} alt="" />
                <button type="button" className="btn btn--outline btn--sm" onClick={() => setPickerOpen(true)}>
                  Cambiar
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setBackground({ imageUrl: '', imageMediaId: null })}
                >
                  Quitar
                </button>
              </div>
            ) : (
              <button type="button" className="media-field__empty" onClick={() => setPickerOpen(true)}>
                🖼️ Seleccionar imagen de fondo
              </button>
            )}
          </div>
        </Field>
      )}

      <Field label={`Opacidad del fondo: ${Math.round(opacity * 100)}%`}>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={opacity}
          onChange={(event) => setBackground({ opacity: Number(event.target.value) })}
        />
      </Field>

      <Switch
        checked={Boolean(background.fixed)}
        onChange={(value) => setBackground({ fixed: value })}
        label="Fondo fijo (efecto parallax)"
      />

      {showPageWidth && (
        <div className="width-control">
          <Field
            label="Ancho de la página"
            help="¿La página usará el 100% de la pantalla o un porcentaje menor? El fondo siempre ocupa todo el ancho."
          >
            <select
              className="input"
              value={customWidth ? 'custom' : String(widthPercent)}
              onChange={(event) => {
                const value = event.target.value;
                if (value === 'custom') {
                  setCustomWidth(true);
                  return;
                }
                setCustomWidth(false);
                setRoot({ widthPercent: Number(value) });
              }}
            >
              <option value="100">100% — ancho completo de la pantalla</option>
              <option value="90">90% de la pantalla</option>
              <option value="80">80% de la pantalla</option>
              <option value="75">75% de la pantalla</option>
              <option value="custom">Otro porcentaje…</option>
            </select>
          </Field>

          {customWidth && (
            <Field label="Porcentaje personalizado" help={`Valor entre ${MIN_WIDTH}% y ${MAX_WIDTH}%.`}>
              <div className="width-control__custom">
                <input
                  type="number"
                  min={MIN_WIDTH}
                  max={MAX_WIDTH}
                  step="1"
                  className="input"
                  value={widthPercent}
                  onChange={(event) => {
                    if (event.target.value === '') return;
                    setRoot({ widthPercent: clampWidth(event.target.value) });
                  }}
                />
                <span>%</span>
              </div>
            </Field>
          )}
        </div>
      )}

      <div className="grid-2">
        {!showPageWidth && (
          <Field label="Ancho máximo (px)">
            <input
              type="number"
              min="320"
              max="2400"
              step="20"
              className="input"
              value={settings.maxWidth ?? 1180}
              onChange={(event) => setRoot({ maxWidth: Number(event.target.value) })}
            />
          </Field>
        )}
        <Field label="Padding vertical (px)">
          <input
            type="number"
            min="0"
            max="240"
            step="4"
            className="input"
            value={settings.paddingY ?? 64}
            onChange={(event) => setRoot({ paddingY: Number(event.target.value) })}
          />
        </Field>
      </div>

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(media) =>
          setBackground({
            type: 'image',
            imageUrl: media.public_url,
            imageMediaId: media.id,
          })
        }
      />
    </div>
  );
}
