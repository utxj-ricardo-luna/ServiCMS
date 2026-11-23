import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useDocumentTitle } from '../lib/hooks.js';
import RenderEngine, { PageShell } from '../render/RenderEngine.jsx';

export default function PageView() {
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  useDocumentTitle(page?.seo?.title || page?.title || 'Página');

  useEffect(() => {
    let alive = true;
    setPage(null);
    setError('');
    setNotFound(false);
    window.scrollTo({ top: 0 });

    api
      .get(`/public/pages/${encodeURIComponent(slug)}`)
      .then((response) => {
        if (alive) setPage(response.data);
      })
      .catch((err) => {
        if (!alive) return;
        if (err.status === 404) setNotFound(true);
        else setError(err.message);
      });

    return () => {
      alive = false;
    };
  }, [slug]);

  if (notFound) {
    return (
      <div className="public-message">
        <p className="public-message__code">404</p>
        <h1>Página no encontrada</h1>
        <p>La página «{slug}» no existe o no está publicada.</p>
        <Link className="btn btn--primary" to="/">
          Volver al inicio
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="public-message">
        <h1>Error</h1>
        <p>{error}</p>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="public-message">
        <div className="spinner" />
        <p>Cargando página…</p>
      </div>
    );
  }

  return (
    <PageShell settings={page.settings} className="public-page">
      <RenderEngine blocks={page.blocks ?? []} />
    </PageShell>
  );
}
