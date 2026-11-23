import { useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../lib/api.js';
import MediaPicker from '../components/MediaPicker.jsx';
import { Field, Notice, PageHeader } from './ui.jsx';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    address: user?.address ?? '',
    avatar_media_id: user?.avatar_media_id ?? null,
    avatar_url: user?.avatar_url ?? '',
  });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const saveProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setError('');
    setNotice('');
    try {
      const response = await api.patch('/auth/profile', {
        name: form.name,
        email: form.email,
        phone: form.phone,
        address: form.address,
        avatar_media_id: form.avatar_media_id,
      });
      updateUser(response.data.user);
      setForm((current) => ({ ...current, ...response.data.user }));
      setNotice('Tus datos se guardaron correctamente.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setSavingPassword(true);
    setError('');
    setNotice('');
    try {
      await api.patch('/auth/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Tu contraseña se actualizó correctamente.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingPassword(false);
    }
  };

  const initials = form.name.trim().slice(0, 1).toUpperCase() || 'U';

  return (
    <>
      <PageHeader title="Mi perfil" description="Actualiza tus datos personales y la contraseña de tu cuenta." />
      {error && <Notice tone="error" onClose={() => setError('')}>{error}</Notice>}
      {notice && <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>}

      <form className="card site-appearance" onSubmit={saveProfile}>
        <div className="card__head">
          <div>
            <h2>Datos personales</h2>
            <p className="muted">El rol y los permisos solo pueden modificarlos los administradores.</p>
          </div>
        </div>

        <div className="grid-2">
          <Field label="Nombre">
            <input className="input" required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </Field>
          <Field label="Email">
            <input type="email" className="input" required maxLength={200} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </Field>
        </div>

        <Field label="Foto de perfil">
          <div className="user-avatar-picker">
            {form.avatar_url ? <img src={form.avatar_url} alt="Foto de perfil" /> : <span>{initials}</span>}
            <button type="button" className="btn btn--outline btn--sm" onClick={() => setPickerOpen(true)}>
              Seleccionar imagen
            </button>
            {form.avatar_media_id && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setForm({ ...form, avatar_media_id: null, avatar_url: '' })}
              >
                Quitar
              </button>
            )}
          </div>
        </Field>

        <div className="grid-2">
          <Field label="Teléfono">
            <input type="tel" className="input" maxLength={80} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </Field>
          <Field label="Dirección">
            <textarea className="input" rows={2} maxLength={500} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
          </Field>
        </div>

        <div className="row-actions">
          <button type="submit" className="btn btn--primary" disabled={savingProfile}>
            {savingProfile ? 'Guardando…' : 'Guardar datos'}
          </button>
        </div>
      </form>

      <form className="card site-appearance" onSubmit={savePassword}>
        <div className="card__head">
          <div>
            <h2>Cambiar contraseña</h2>
            <p className="muted">La nueva contraseña debe tener al menos 8 caracteres.</p>
          </div>
        </div>
        <div className="grid-2">
          <Field label="Contraseña actual">
            <input type="password" className="input" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
          </Field>
          <Field label="Nueva contraseña">
            <input type="password" className="input" autoComplete="new-password" minLength={8} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          </Field>
        </div>
        <div className="row-actions">
          <button type="submit" className="btn btn--primary" disabled={savingPassword}>
            {savingPassword ? 'Actualizando…' : 'Cambiar contraseña'}
          </button>
        </div>
      </form>

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(media) => setForm({ ...form, avatar_media_id: media.id, avatar_url: media.public_url })}
      />
    </>
  );
}
