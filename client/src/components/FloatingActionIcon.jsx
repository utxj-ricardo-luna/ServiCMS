import MenuIcon from './MenuIcon.jsx';

const DEFAULT_ICONS = {
  email: '✉',
  phone: '☎',
  x: '𝕏',
  instagram: '◎',
};

function BrandIcon({ type, className }) {
  if (type === 'whatsapp') {
    return (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20.2 11.8a8.2 8.2 0 0 1-12.1 7.2l-4.3 1.2 1.4-4.1a8.2 8.2 0 1 1 15-4.3Z" />
        <path d="M8.8 7.8c-.3-.6-.6-.6-.9-.6h-.7c-.2 0-.6.1-.9.4-.3.3-1.1 1-1.1 2.4s1.1 2.8 1.3 3c.2.2 2.1 3.3 5.2 4.5 2.6 1 3.2.8 3.8.8.6-.1 1.9-.8 2.1-1.5.3-.7.3-1.3.2-1.5-.1-.1-.3-.2-.7-.4l-2.1-1c-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.7-1.7-1-.9-1.7-2.1-1.9-2.4-.2-.3 0-.5.1-.7l.5-.5c.2-.2.3-.3.4-.5.1-.2 0-.4 0-.5z" />
      </svg>
    );
  }

  if (type === 'facebook') {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.6 1.6-1.6h1.7V3.8c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3h2.8v8z"
        />
      </svg>
    );
  }

  return <MenuIcon name={DEFAULT_ICONS[type] || '↗'} className={className} />;
}

export default function FloatingActionIcon({ type, name, className = 'floating-action-icon' }) {
  if (name) return <MenuIcon name={name} className={className} />;
  return <BrandIcon type={type} className={className} />;
}
