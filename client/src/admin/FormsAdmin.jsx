import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Badge, EmptyState, Field, Loading, Modal, Notice, PageHeader, Switch } from './ui.jsx';

const MAIL_TONES = { sent: 'success', pending: 'warning', skipped: 'neutral', error: 'danger' };
const MAIL_LABELS = { sent: 'Enviado', pending: 'Pendiente', skipped: 'Sin SMTP', error: 'Error' };

function SubmissionsModal({ form, open, onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !form) return undefined;
    let alive = true;
    setLoading(true);
    setError('');
    api
      .get(`/forms/${form.id}/submissions?limit=50`)
      .then((response) => {
        if (alive) setItems(response.data);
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
  }, [open, form]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Envíos · ${form?.name ?? ''}`}
      subtitle="Últimos 50 envíos registrados en PostgreSQL."
      size="wide"
      footer={
        <button type="button" className="btn btn--outline" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      {error && <Notice tone="error">{error}</Notice>}
      {loading ? (
        <Loading label="Cargando envíos…" />
      ) : items.length === 0 ? (
        <EmptyState icon="✉" title="Sin envíos" description="Aún no se ha recibido ningún mensaje para este formulario." />
      ) : (
        <div className="submissions-list">
          {items.map((submission) => (
            <article className="submission-card" key={submission.id}>
              <header>
                <span>{formatDate(submission.created_at, true)}</span>
                <Badge tone={MAIL_TONES[submission.mail_status] ?? 'neutral'}>
                  {MAIL_LABELS[submission.mail_status] ?? submission.mail_status}
                </Badge>
              </header>
              <dl className="submission-card__data">
                {Object.entries(submission.data ?? {}).map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{typeof value === 'boolean' ? (value ? 'Sí' : 'No') : String(value || '—')}</dd>
                  </div>
                ))}
              </dl>
              {submission.files?.length > 0 && (
                <p className="submission-card__files">
                  📎 {submission.files.map((file) => file.original_name).join(', ')}
                </p>
              )}
              {submission.mail_error && <p className="form-error">{submission.mail_error}</p>}
            </article>
          ))}
        </div>
      )}
    </Modal>
  );
}

export default function FormsAdmin() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', is_active: true });
  const [viewing, setViewing] = useState(null);

  const load = () => {
    setLoading(true);
    return api
      .get('/forms')
      .then((response) => setForms(response.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    setSaving(true);
    setError('');
    try {
      const response = await api.post('/forms', {
        name: form.name,
        description: form.description,
        is_active: form.is_active,
        fields: [
          {
            type: 'text',
            name: 'nombre',
            label: 'Nombre',
            placeholder: 'Tu nombre',
            required: true,
            width: '50',
          },
          {
            type: 'email',
            name: 'email',
            label: 'Email',
            placeholder: 'tu@email.com',
            required: true,
            width: '50',
          },
          {
            type: 'textarea',
            name: 'mensaje',
            label: 'Mensaje',
            placeholder: 'Escribe tu mensaje…',
            required: true,
            width: '100',
          },
        ],
        settings: {
          recipients: [],
          subject: `Nuevo mensaje desde ${form.name || 'el sitio'}`,
          successMessage: 'Gracias por tu mensaje. Te contactaremos pronto.',
          submitLabel: 'Enviar mensaje',
        },
      });
      setCreateOpen(false);
      navigate(`/admin/forms/${response.data.id}/edit`);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const remove = async (target) => {
    if (!window.confirm(`¿Eliminar el formulario "${target.name}" y todos sus envíos?`)) return;
    try {
      await api.del(`/forms/${target.id}`);
      setForms((previous) => previous.filter((item) => item.id !== target.id));
      setNotice('Formulario eliminado.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <PageHeader
        title="Formularios"
        description="Constructor de formularios con envío por email (Nodemailer) y adjuntos guardados en disco."
      >
        <button type="button" className="btn btn--primary" onClick={() => setCreateOpen(true)}>
          + Nuevo formulario
        </button>
      </PageHeader>

      <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>
      {error && <Notice tone="error" onClose={() => setError('')}>{error}</Notice>}

      {loading ? (
        <Loading label="Cargando formularios…" />
      ) : forms.length === 0 ? (
        <EmptyState
          icon="✉"
          title="No hay formularios"
          description="Crea un formulario y arrastra los campos que necesites."
          action={
            <button type="button" className="btn btn--primary" onClick={() => setCreateOpen(true)}>
              Crear primer formulario
            </button>
          }
        />
      ) : (
        <div className="table-wrap card">
          <table className="table">
            <thead>
              <tr>
                <th>Formulario</th>
                <th>Campos</th>
                <th>Envíos</th>
                <th>Estado</th>
                <th>Actualizado</th>
                <th className="table__actions-col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {forms.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link to={`/admin/forms/${item.id}/edit`} className="table__title">
                      {item.name}
                    </Link>
                    <small className="table__sub">
                      /{item.slug}
                      {item.description ? ` · ${item.description.slice(0, 60)}` : ''}
                    </small>
                  </td>
                  <td><Badge tone="neutral">{item.field_count ?? 0} campos</Badge></td>
                  <td>
                    <button
                      type="button"
                      className="badge-button"
                      onClick={() => setViewing(item)}
                      title="Ver envíos"
                      disabled={!item.submission_count}
                    >
                      <Badge tone={item.submission_count ? 'info' : 'neutral'}>
                        {item.submission_count ?? 0}
                      </Badge>
                    </button>
                  </td>
                  <td>
                    <Badge tone={item.is_active ? 'success' : 'warning'}>
                      {item.is_active ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </td>
                  <td>{formatDate(item.updated_at, true)}</td>
                  <td>
                    <div className="row-actions">
                      <Link className="btn btn--outline btn--sm" to={`/admin/forms/${item.id}/edit`}>
                        Editar
                      </Link>
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setViewing(item)}>
                        Envíos
                      </button>
                      {isAdmin && (
                        <button type="button" className="btn btn--danger btn--sm" onClick={() => remove(item)}>
                          Eliminar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={createOpen}
        title="Nuevo formulario"
        subtitle="Se creará con campos Nombre, Email y Mensaje que puedes editar después."
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setCreateOpen(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={create}
              disabled={saving || !form.name.trim()}
            >
              {saving ? 'Creando…' : 'Crear y editar'}
            </button>
          </>
        }
      >
        <Field label="Nombre">
          <input
            className="input"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            autoFocus
          />
        </Field>
        <Field label="Descripción" help="Se muestra encima de los campos en el sitio público.">
          <textarea
            className="input"
            rows={2}
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
        </Field>
        <Switch
          checked={form.is_active}
          onChange={(value) => setForm({ ...form, is_active: value })}
          label="Formulario activo (visible en el sitio)"
        />
      </Modal>

      <SubmissionsModal form={viewing} open={Boolean(viewing)} onClose={() => setViewing(null)} />
    </>
  );
}
