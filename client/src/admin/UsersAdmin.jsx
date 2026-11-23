import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { useAuth } from '../auth/AuthContext.jsx';
import MediaPicker from '../components/MediaPicker.jsx';
import { Badge, EmptyState, Field, Loading, Modal, Notice, PageHeader, Switch } from './ui.jsx';

const DEFAULT_ACCESS = {
  can_edit_landing: false,
  can_upload_media: true,
};

const blankUser = {
  id: null,
  name: '',
  email: '',
  password: '',
  role: 'editor',
  is_active: true,
  phone: '',
  address: '',
  avatar_media_id: null,
  avatar_url: '',
  access: DEFAULT_ACCESS,
  permissions: [],
};

function PermissionRow({ permission, pages, categories, onToggle, onRemove }) {
  const source = permission.resource_type === 'page' ? pages : categories;
  const resource = source.find((item) => item.id === permission.resource_id);

  return (
    <div className="permission-row">
      <div>
        <Badge tone={permission.resource_type === 'page' ? 'info' : 'neutral'}>
          {permission.resource_type === 'page' ? 'Página' : 'Categoría'}
        </Badge>
        <span className="permission-row__name">
          {resource ? resource.title : <em>Recurso eliminado</em>}
        </span>
      </div>
      <div className="permission-row__flags">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={permission.can_edit !== false}
            onChange={(event) => onToggle(permission, { can_edit: event.target.checked })}
          />
          <span>Editar</span>
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={Boolean(permission.can_delete)}
            onChange={(event) => onToggle(permission, { can_delete: event.target.checked })}
          />
          <span>Eliminar</span>
        </label>
        <button type="button" className="icon-btn icon-btn--danger" onClick={() => onRemove(permission)} aria-label="Quitar permiso">
          ✕
        </button>
      </div>
    </div>
  );
}

export default function UsersAdmin() {
  const { user: currentUser, isAdmin, updateUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [pages, setPages] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(blankUser);
  const [permDraft, setPermDraft] = useState({ resource_type: 'page', resource_id: '', can_edit: true, can_delete: false });

  const load = () => {
    setLoading(true);
    return Promise.all([api.get('/users'), api.get('/pages?limit=100'), api.get('/categories')])
      .then(([usersResponse, pagesResponse, categoriesResponse]) => {
        setUsers(usersResponse.data);
        setPages(pagesResponse.data);
        setCategories(categoriesResponse.data);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isAdmin) load();
    else setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const sourceOptions = useMemo(
    () => (permDraft.resource_type === 'page' ? pages : categories),
    [permDraft.resource_type, pages, categories]
  );

  const openCreate = () => {
    setForm(blankUser);
    setPermDraft({ resource_type: 'page', resource_id: pages[0]?.id ?? '', can_edit: true, can_delete: false });
    setModalOpen(true);
  };

  const openEdit = (user) => {
    setForm({
      id: user.id,
      name: user.name,
      email: user.email,
      password: '',
      role: user.role,
      is_active: user.is_active,
      phone: user.phone ?? '',
      address: user.address ?? '',
      avatar_media_id: user.avatar_media_id ?? null,
      avatar_url: user.avatar_url ?? '',
      access: { ...DEFAULT_ACCESS, ...(user.access ?? {}) },
      permissions: (user.permissions ?? []).map((permission) => ({
        resource_type: permission.resource_type,
        resource_id: permission.resource_id,
        can_edit: permission.can_edit,
        can_delete: permission.can_delete,
      })),
    });
    setPermDraft({ resource_type: 'page', resource_id: pages[0]?.id ?? '', can_edit: true, can_delete: false });
    setModalOpen(true);
  };

  const addPermission = () => {
    if (!permDraft.resource_id) return;
    setForm((previous) => {
      const exists = previous.permissions.some(
        (permission) =>
          permission.resource_type === permDraft.resource_type && permission.resource_id === permDraft.resource_id
      );
      if (exists) {
        return {
          ...previous,
          permissions: previous.permissions.map((permission) =>
            permission.resource_type === permDraft.resource_type && permission.resource_id === permDraft.resource_id
              ? { ...permission, can_edit: permDraft.can_edit, can_delete: permDraft.can_delete }
              : permission
          ),
        };
      }
      return {
        ...previous,
        permissions: [
          ...previous.permissions,
          {
            resource_type: permDraft.resource_type,
            resource_id: permDraft.resource_id,
            can_edit: permDraft.can_edit,
            can_delete: permDraft.can_delete,
          },
        ],
      };
    });
  };

  const togglePermission = (target, patch) => {
    setForm((previous) => ({
      ...previous,
      permissions: previous.permissions.map((permission) =>
        permission.resource_type === target.resource_type && permission.resource_id === target.resource_id
          ? { ...permission, ...patch }
          : permission
      ),
    }));
  };

  const removePermission = (target) => {
    setForm((previous) => ({
      ...previous,
      permissions: previous.permissions.filter(
        (permission) =>
          !(permission.resource_type === target.resource_type && permission.resource_id === target.resource_id)
      ),
    }));
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name,
        email: form.email,
        role: form.role,
        is_active: form.is_active,
        phone: form.phone,
        address: form.address,
        avatar_media_id: form.avatar_media_id,
        ...(form.role === 'editor' ? { access: form.access } : {}),
        permissions: form.role === 'admin' ? [] : form.permissions,
      };
      if (form.password.trim()) payload.password = form.password;

      let saved;
      if (form.id) {
        const response = await api.put(`/users/${form.id}`, payload);
        saved = response.data;
        setUsers((previous) => previous.map((user) => (user.id === saved.id ? { ...user, ...saved } : user)));
      } else {
        const response = await api.post('/users', payload);
        saved = { ...response.data, permissions: payload.permissions };
        setUsers((previous) => [...previous, saved]);
      }

      if (saved.id === currentUser?.id) {
        updateUser(saved);
        setNotice('Tus datos se han actualizado.');
      } else {
        setNotice(form.id ? 'Usuario actualizado.' : 'Usuario creado.');
      }
      setModalOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (user) => {
    if (!window.confirm(`¿Eliminar la cuenta de "${user.name}" (${user.email})?`)) return;
    try {
      await api.del(`/users/${user.id}`);
      setUsers((previous) => previous.filter((item) => item.id !== user.id));
      setNotice('Usuario eliminado.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (!isAdmin) {
    return (
      <Notice tone="error">
        Solo los administradores pueden gestionar usuarios. <Link to="/admin">Volver al panel</Link>
      </Notice>
    );
  }

  if (loading) return <Loading label="Cargando usuarios…" />;

  return (
    <>
      <PageHeader
        title="Usuarios y permisos"
        description="Los administradores tienen acceso total. Los editores solo ven las páginas que crean o para las que tienen permiso."
      >
        <button type="button" className="btn btn--primary" onClick={openCreate}>
          + Nuevo usuario
        </button>
      </PageHeader>

      <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>
      {error && <Notice tone="error" onClose={() => setError('')}>{error}</Notice>}

      {users.length === 0 ? (
        <EmptyState icon="👥" title="Sin usuarios" description="Crea el primer editor o administrador." />
      ) : (
        <div className="table-wrap card">
          <table className="table">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Permisos</th>
                <th>Último acceso</th>
                <th className="table__actions-col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="user-list-profile">
                      {user.avatar_url ? (
                        <img src={user.avatar_url} alt="" />
                      ) : (
                        <span>{user.name.slice(0, 1).toUpperCase()}</span>
                      )}
                      <div>
                        <strong>{user.name}</strong>
                        {user.id === currentUser?.id && <span className="muted"> · tú</span>}
                        <small className="table__sub">{user.email}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <Badge tone={user.role === 'admin' ? 'info' : 'neutral'}>
                      {user.role === 'admin' ? 'Administrador' : 'Editor'}
                    </Badge>
                  </td>
                  <td>
                    <Badge tone={user.is_active ? 'success' : 'warning'}>
                      {user.is_active ? 'Activo' : 'Desactivado'}
                    </Badge>
                  </td>
                  <td>
                    {user.role === 'admin' ? (
                      <span className="muted">Acceso total</span>
                    ) : (
                      <Badge tone={(user.permissions ?? []).length ? 'neutral' : 'warning'}>
                        {(user.permissions ?? []).length} recurso(s)
                      </Badge>
                    )}
                  </td>
                  <td>{user.last_login_at ? formatDate(user.last_login_at, true) : '—'}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn--outline btn--sm" onClick={() => openEdit(user)}>
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        onClick={() => remove(user)}
                        disabled={user.id === currentUser?.id}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={form.id ? 'Editar usuario' : 'Nuevo usuario'}
        subtitle="Los permisos granulares solo se aplican al rol Editor."
        size="wide"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={save}
              disabled={
                saving ||
                !form.name.trim() ||
                !form.email.trim() ||
                (!form.id && form.password.length < 8)
              }
            >
              {saving ? 'Guardando…' : 'Guardar usuario'}
            </button>
          </>
        }
      >
        <div className="grid-2">
          <Field label="Nombre">
            <input className="input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} autoFocus />
          </Field>
          <Field label="Email">
            <input
              type="email"
              className="input"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </Field>
        </div>

        <Field label="Foto de perfil">
          <div className="user-avatar-picker">
            {form.avatar_url ? (
              <img src={form.avatar_url} alt="Foto de perfil" />
            ) : (
              <span>{form.name.slice(0, 1).toUpperCase() || 'U'}</span>
            )}
            <button type="button" className="btn btn--outline btn--sm" onClick={() => setAvatarPickerOpen(true)}>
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
            <input
              type="tel"
              className="input"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
            />
          </Field>
          <Field label="Dirección">
            <textarea
              className="input"
              rows={2}
              value={form.address}
              onChange={(event) => setForm({ ...form, address: event.target.value })}
            />
          </Field>
        </div>

        <div className="grid-2">
          <Field label={form.id ? 'Nueva contraseña' : 'Contraseña'} help={form.id ? 'Déjala vacía para no cambiarla.' : 'Mínimo 8 caracteres.'}>
            <input
              type="password"
              className="input"
              value={form.password}
              autoComplete="new-password"
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
          </Field>
          <Field label="Rol">
            <select className="input" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
              <option value="editor">Editor</option>
              <option value="admin">Administrador</option>
            </select>
          </Field>
        </div>

        <Switch
          checked={form.is_active}
          onChange={(value) => setForm({ ...form, is_active: value })}
          label="Cuenta activa (puede iniciar sesión)"
        />

        <hr className="separator" />
        <h3 className="inspector__section-title">Acceso global del editor</h3>

        {form.role === 'admin' ? (
          <p className="muted">Los administradores mantienen acceso completo.</p>
        ) : (
          <>
            <div className="switch-stack">
              <Switch
                checked={form.access.can_edit_landing}
                onChange={(value) =>
                  setForm({ ...form, access: { ...form.access, can_edit_landing: value } })
                }
                label="Puede editar la landing page"
              />
              <Switch
                checked={form.access.can_upload_media}
                onChange={(value) =>
                  setForm({ ...form, access: { ...form.access, can_upload_media: value } })
                }
                label="Puede subir medios"
              />
            </div>
            <p className="muted">
              Los editores solo pueden cargar medios. La eliminación de medios, formularios y menús está reservada a administradores.
            </p>
          </>
        )}

        <hr className="separator" />
        <h3 className="inspector__section-title">Permisos por recurso</h3>

        {form.role === 'admin' ? (
          <p className="muted">Los administradores tienen acceso completo; no necesitan permisos granulares.</p>
        ) : (
          <>
            <div className="permission-builder">
              <select
                className="input"
                value={permDraft.resource_type}
                onChange={(event) => {
                  const resourceType = event.target.value;
                  const options = resourceType === 'page' ? pages : categories;
                  setPermDraft({
                    ...permDraft,
                    resource_type: resourceType,
                    resource_id: options[0]?.id ?? '',
                  });
                }}
              >
                <option value="page">Página</option>
                <option value="category">Categoría</option>
              </select>
              <select
                className="input"
                value={permDraft.resource_id}
                onChange={(event) => setPermDraft({ ...permDraft, resource_id: event.target.value })}
              >
                <option value="">— Selecciona —</option>
                {sourceOptions.map((resource) => (
                  <option key={resource.id} value={resource.id}>
                    {resource.title}
                  </option>
                ))}
              </select>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={permDraft.can_edit}
                  onChange={(event) => setPermDraft({ ...permDraft, can_edit: event.target.checked })}
                />
                <span>Editar</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={permDraft.can_delete}
                  onChange={(event) => setPermDraft({ ...permDraft, can_delete: event.target.checked })}
                />
                <span>Eliminar</span>
              </label>
              <button type="button" className="btn btn--outline btn--sm" onClick={addPermission} disabled={!permDraft.resource_id}>
                + Añadir
              </button>
            </div>

            {form.permissions.length === 0 ? (
              <p className="muted">
                Este editor solo podrá gestionar las páginas que cree. Añade permisos para darle acceso a contenido existente.
              </p>
            ) : (
              <div className="permission-list">
                {form.permissions.map((permission) => (
                  <PermissionRow
                    key={`${permission.resource_type}:${permission.resource_id}`}
                    permission={permission}
                    pages={pages}
                    categories={categories}
                    onToggle={togglePermission}
                    onRemove={removePermission}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </Modal>
      <MediaPicker
        open={avatarPickerOpen}
        title="Seleccionar foto de perfil"
        type="image"
        onClose={() => setAvatarPickerOpen(false)}
        onSelect={(media) =>
          setForm((previous) => ({
            ...previous,
            avatar_media_id: media.id,
            avatar_url: media.public_url,
          }))
        }
      />
    </>
  );
}
