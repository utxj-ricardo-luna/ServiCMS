export default function Home({ site = {}, sections = [], renderSection }) {
  return (
    <main className="theme-servicms-default theme-servicms-default--home">
      <header className="theme-servicms-default__header">
        <a href="/" aria-label={`${site.name || 'ServiCMS'} — inicio`}>
          {site.name || 'ServiCMS'}
        </a>
        {site.tagline && <p>{site.tagline}</p>}
      </header>

      {sections.map((section) => (
        <section
          className="theme-servicms-default__section"
          id={section.id}
          key={section.id}
          aria-label={section.name || 'Sección'}
        >
          {typeof renderSection === 'function' ? (
            renderSection(section)
          ) : (
            <p>
              Sección «{section.name || 'sin título'}». El runtime de ServiCMS
              proporcionará su contenido al integrar el cargador de temas.
            </p>
          )}
        </section>
      ))}
    </main>
  );
}
