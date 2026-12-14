export default function Page({ page, renderBlocks }) {
  if (!page) {
    return (
      <main className="theme-servicms-default theme-servicms-default--page">
        <p role="status">No hay una página para mostrar.</p>
      </main>
    );
  }

  return (
    <main className="theme-servicms-default theme-servicms-default--page">
      <article>
        <header className="theme-servicms-default__page-header">
          <h1>{page.title}</h1>
          {page.excerpt && <p>{page.excerpt}</p>}
        </header>
        <div className="theme-servicms-default__page-content">
          {typeof renderBlocks === 'function' ? (
            renderBlocks(page.blocks ?? [], page)
          ) : (
            <p>
              El runtime de ServiCMS proporcionará los bloques al integrar el
              cargador de temas.
            </p>
          )}
        </div>
      </article>
    </main>
  );
}
