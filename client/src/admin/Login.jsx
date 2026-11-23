import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/admin" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
      const destination = location.state?.from?.pathname || '/admin';
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-panel">
        <Link to="/" className="login-back">
          ← Volver al sitio
        </Link>

        <div className="login-card">
          <div className="login-brand">
            <span className="login-brand__mark">C</span>
            <div>
              <h1>CMS Admin</h1>
              <p>Accede al panel de administración</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            <label className="field">
              <span className="field__label">Email</span>
              <input
                type="email"
                className="input"
                autoComplete="username"
                required
                autoFocus
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin@example.com"
              />
            </label>

            <label className="field">
              <span className="field__label">Contraseña</span>
              <input
                type="password"
                className="input"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
              />
            </label>

            {error && <p className="form-error">{error}</p>}

            <button type="submit" className="btn btn--primary btn--block" disabled={loading}>
              {loading ? 'Entrando…' : 'Entrar al panel'}
            </button>
          </form>

          {import.meta.env.DEV && (
            <p className="login-dev-hint">
              Seed local: <code>admin@example.com</code> / <code>Admin123!</code>
            </p>
          )}
        </div>
      </div>

      <div className="login-art" aria-hidden="true">
        <div className="login-art__content">
          <p className="login-art__eyebrow">PERN Stack CMS</p>
          <h2>Contenido administrable, diseño sin límites.</h2>
          <p>Page Builder drag & drop, biblioteca local de medios, formularios y menús dinámicos.</p>
          <ul>
            <li>✓ Bloques JSONB y render dinámico</li>
            <li>✓ Carruseles, galerías y columnas</li>
            <li>✓ Formularios con adjuntos por email</li>
            <li>✓ Roles y permisos granulares</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
