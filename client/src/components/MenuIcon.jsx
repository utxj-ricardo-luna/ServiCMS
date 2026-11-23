import { isMaterialIcon } from '../lib/menuSettings.js';

/**
 * Renderiza un icono de menú. Si el valor es un nombre válido de
 * Google Material Symbols (`home`, `shopping_cart`…) usa la fuente local;
 * cualquier otro valor (emoji, símbolo…) se muestra como texto.
 */
export default function MenuIcon({ name, className = 'nav-link__icon' }) {
  const value = String(name ?? '').trim();
  if (!value) return null;
  if (isMaterialIcon(value)) {
    return (
      <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
        {value}
      </span>
    );
  }
  return (
    <span className={className} aria-hidden="true">
      {value}
    </span>
  );
}
