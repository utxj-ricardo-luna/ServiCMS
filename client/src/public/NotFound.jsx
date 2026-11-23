import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="public-message">
      <p className="public-message__code">404</p>
      <h1>Página no encontrada</h1>
      <p>El contenido que buscas no existe o fue movido.</p>
      <Link className="btn btn--primary" to="/">
        Volver al inicio
      </Link>
    </div>
  );
}
