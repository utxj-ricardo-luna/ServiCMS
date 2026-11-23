import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

export default function PublicForm({ formId }) {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!formId) {
      setLoading(false);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    api
      .get(`/public/forms/${formId}`)
      .then((response) => {
        if (alive) setForm(response.data);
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
  }, [formId]);

  if (!formId) return <div className="block-placeholder">Formulario no configurado</div>;
  if (loading) return <div className="block-placeholder">Cargando formulario…</div>;
  if (error) return <div className="block-placeholder">{error}</div>;
  if (!form) return null;

  if (success) {
    return (
      <div className="public-form public-form--success">
        <div className="public-form__success-icon">✓</div>
        <p>{success}</p>
        <button type="button" className="btn btn--outline" onClick={() => setSuccess('')}>
          Enviar otro mensaje
        </button>
      </div>
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSending(true);
    setError('');

    try {
      const formData = new FormData(event.currentTarget);
      const response = await api.upload(`/public/forms/${form.id}/submit`, formData);
      setSuccess(response.data.message || 'Gracias por tu mensaje.');
      event.currentTarget.reset();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="public-form" onSubmit={handleSubmit} noValidate={false}>
      {form.description && <p className="public-form__description">{form.description}</p>}

      <div className="public-form__grid">
        {form.fields.map((field) => (
          <label
            key={field.id}
            className={`public-form__field public-form__field--w${field.width || 100}`}
          >
            <span className="public-form__label">
              {field.label}
              {field.required && <span aria-hidden="true"> *</span>}
            </span>

            {field.type === 'textarea' ? (
              <textarea
                name={field.name}
                placeholder={field.placeholder}
                required={field.required}
                rows={5}
              />
            ) : field.type === 'select' ? (
              <select name={field.name} required={field.required} defaultValue="">
                <option value="" disabled>
                  Selecciona una opción
                </option>
                {field.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : field.type === 'file' ? (
              <input
                type="file"
                name="files"
                required={field.required}
                accept={field.accept || undefined}
              />
            ) : field.type === 'checkbox' ? (
              <span className="public-form__checkbox">
                <input type="checkbox" name={field.name} required={field.required} />
                <span>{field.placeholder || field.label}</span>
              </span>
            ) : (
              <input
                type={field.type}
                name={field.name}
                placeholder={field.placeholder}
                required={field.required}
              />
            )}

            {field.help && <span className="public-form__help">{field.help}</span>}
          </label>
        ))}
      </div>

      {/* Honeypot anti-spam */}
      <input type="text" name="_hp" tabIndex="-1" autoComplete="off" className="honeypot" aria-hidden="true" />

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className="btn btn--primary" disabled={sending}>
        {sending ? 'Enviando…' : form.settings?.submitLabel || 'Enviar'}
      </button>
    </form>
  );
}
