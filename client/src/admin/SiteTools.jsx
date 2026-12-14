import { useRef, useState } from 'react';
import { api, apiBase } from '../lib/api.js';
import { Field, Modal, Notice, PageHeader } from './ui.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

const CONFIRMATION_PHRASES = {
  import: 'REEMPLAZAR',
  reset: 'BORRAR',
};

async function downloadArchive(path, filename) {
  const response = await fetch(`${apiBase}${path}`, { credentials: 'include' });
  if (!response.ok) {
    const text = await response.text();
    let message = `Error ${response.status}`;
    if (text) {
      try {
        message = JSON.parse(text)?.error?.message || message;
      } catch {
        message = text;
      }
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function SiteTools() {
  const { isAdmin } = useAuth();
  const fileInput = useRef(null);
  const [archiveFile, setArchiveFile] = useState(null);
  const [confirmAction, setConfirmAction] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (!isAdmin) {
    return <Notice tone="error">Solo un administrador puede respaldar o reiniciar el sitio.</Notice>;
  }

  const beginConfirmation = (action) => {
    setConfirmation('');
    setError('');
    setConfirmAction(action);
  };

  const closeConfirmation = () => {
    if (busy) return;
    setConfirmAction('');
    setConfirmation('');
  };

  const runConfirmedAction = async () => {
    if (!confirmAction || confirmation !== CONFIRMATION_PHRASES[confirmAction]) return;
    const action = confirmAction;
    setBusy(action);
    setError('');
    setNotice('');
    try {
      let response;
      if (action === 'import') {
        const formData = new FormData();
        formData.append('archive', archiveFile);
        formData.append('confirmation', 'REPLACE_NODEPRESS_SITE');
        response = await api.upload('/site-admin/import', formData);
        setArchiveFile(null);
        if (fileInput.current) fileInput.current.value = '';
      } else {
        response = await api.post('/site-admin/reset', { confirmation: 'CLEAR_NODEPRESS_SITE' });
      }
      const warnings = response.data.warnings ?? [];
      setNotice([response.data.message, ...warnings].join(' '));
      setConfirmAction('');
      setConfirmation('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy('');
    }
  };

  const runDownload = async (endpoint, filename, action) => {
    setBusy(action);
    setError('');
    setNotice('');
    try {
      await downloadArchive(endpoint, filename);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy('');
    }
  };

  const confirmationPhrase = CONFIRMATION_PHRASES[confirmAction];

  return (
    <>
      <PageHeader
        title="Respaldos y plantillas"
        description="Exporta el contenido de ServiCMS, aplica una plantilla o reinicia el sitio."
      />
      {error && <Notice tone="error" onClose={() => setError('')}>{error}</Notice>}
      {notice && <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>}

      <div className="site-tools-grid">
        <section className="card site-tools-card">
          <div className="site-tools-card__icon" aria-hidden="true">↓</div>
          <h2>Descargar respaldo</h2>
          <p>Guarda páginas, landing, categorías, menús, formularios, configuración y medios usados en un ZIP portable.</p>
          <p className="muted">No incluye cuentas ni envíos de formularios.</p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => runDownload('/site-admin/backup', 'servicms-backup.zip', 'download')}
            disabled={Boolean(busy)}
          >
            {busy === 'download' ? 'Preparando…' : 'Descargar respaldo ZIP'}
          </button>
        </section>

        <section className="card site-tools-card">
          <div className="site-tools-card__icon" aria-hidden="true">▧</div>
          <h2>Plantilla de ejemplo</h2>
          <p>Descarga un ZIP starter y úsalo como base para crear o distribuir tus propias plantillas ServiCMS.</p>
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => runDownload('/site-admin/example-template', 'servicms-starter-template.zip', 'example')}
            disabled={Boolean(busy)}
          >
            {busy === 'example' ? 'Preparando…' : 'Descargar ejemplo'}
          </button>
        </section>

        <section className="card site-tools-card site-tools-card--wide">
          <div className="site-tools-card__icon" aria-hidden="true">↑</div>
          <h2>Subir y aplicar ZIP</h2>
          <p>Importar reemplaza el contenido, la configuración y los medios actuales. Conserva las cuentas de usuario.</p>
          <Field label="Archivo ZIP">
            <input
              ref={fileInput}
              className="input"
              type="file"
              accept=".zip,application/zip"
              onChange={(event) => setArchiveFile(event.target.files?.[0] ?? null)}
            />
          </Field>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => beginConfirmation('import')}
            disabled={!archiveFile || Boolean(busy)}
          >
            Subir y aplicar
          </button>
        </section>

        <section className="card site-tools-card site-tools-card--danger">
          <div className="site-tools-card__icon" aria-hidden="true">!</div>
          <h2>Dejar sitio en blanco</h2>
          <p>Elimina páginas, landing, categorías, menús, formularios, configuración y archivos multimedia.</p>
          <p className="muted">Se conservan las cuentas. Esta acción no se puede deshacer.</p>
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => beginConfirmation('reset')}
            disabled={Boolean(busy)}
          >
            Dejar sitio en blanco
          </button>
        </section>
      </div>

      <Modal
        open={Boolean(confirmAction)}
        title={confirmAction === 'reset' ? 'Confirmar borrado del sitio' : 'Confirmar importación'}
        subtitle="Esta acción sustituirá el contenido actual y no se puede deshacer."
        onClose={closeConfirmation}
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={closeConfirmation} disabled={Boolean(busy)}>
              Cancelar
            </button>
            <button
              type="button"
              className={confirmAction === 'reset' ? 'btn btn--danger' : 'btn btn--primary'}
              onClick={runConfirmedAction}
              disabled={Boolean(busy) || confirmation !== confirmationPhrase || (confirmAction === 'import' && !archiveFile)}
            >
              {busy ? 'Procesando…' : confirmAction === 'reset' ? 'Borrar sitio' : 'Reemplazar contenido'}
            </button>
          </>
        }
      >
        <p>
          {confirmAction === 'reset'
            ? 'Se borrarán todos los datos del sitio y los medios. Solo permanecerán las cuentas de usuario.'
            : `Se aplicará "${archiveFile?.name ?? ''}" y se reemplazará el contenido actual. Las cuentas se conservarán.`}
        </p>
        <Field label={`Escribe ${confirmationPhrase} para confirmar`}>
          <input
            className="input"
            autoComplete="off"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </Field>
      </Modal>
    </>
  );
}
