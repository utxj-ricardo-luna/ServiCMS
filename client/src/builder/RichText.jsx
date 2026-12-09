import { useEffect, useRef } from 'react';

const COMMANDS = [
  { command: 'bold', label: 'N', title: 'Negrita', className: 'is-bold' },
  { command: 'italic', label: 'I', title: 'Cursiva', className: 'is-italic' },
  { command: 'underline', label: 'U', title: 'Subrayado', className: 'is-underline' },
];

/**
 * Editor WYSIWYG mínimo basado en contentEditable + execCommand.
 * Para producción se puede sustituir por TipTap sin cambiar el contrato
 * (value: html, onChange: (html) => void).
 */
export default function RichText({ value = '', onChange, style }) {
  const editorRef = useRef(null);
  const selectionRef = useRef(null);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (document.activeElement !== editor && editor.innerHTML !== value) {
      editor.innerHTML = value || '';
    }
  }, [value]);

  const storeSelection = () => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (editor && selection?.rangeCount && editor.contains(selection.anchorNode)) {
      selectionRef.current = selection.getRangeAt(0).cloneRange();
    }
  };

  const exec = (command, argument = null) => {
    const editor = editorRef.current;
    editor?.focus();
    if (command === 'foreColor' && editor && selectionRef.current) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(selectionRef.current);
    }
    document.execCommand(command, false, argument);
    selectionRef.current = null;
    onChange?.(editor?.innerHTML ?? '');
  };

  const addLink = () => {
    const url = window.prompt('URL del enlace (https://… o /ruta):');
    if (url) exec('createLink', url);
  };

  return (
    <div className="rich-text" style={style}>
      <div className="rich-text__toolbar">
        {COMMANDS.map((item) => (
          <button
            key={item.command}
            type="button"
            className={item.className}
            title={item.title}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => exec(item.command)}
          >
            {item.label}
          </button>
        ))}
        <span className="rich-text__divider" />
        <button
          type="button"
          title="Título 1"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => exec('formatBlock', 'h1')}
        >
          H1
        </button>
        <button
          type="button"
          title="Título 2"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => exec('formatBlock', 'h2')}
        >
          H2
        </button>
        <button
          type="button"
          title="Párrafo"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => exec('formatBlock', 'p')}
        >
          ¶
        </button>
        <button
          type="button"
          title="Lista"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => exec('insertUnorderedList')}
        >
          • Lista
        </button>
        <span className="rich-text__divider" />
        <button
          type="button"
          title="Alinear izquierda"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => exec('justifyLeft')}
        >
          ⇤
        </button>
        <button
          type="button"
          title="Centrar"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => exec('justifyCenter')}
        >
          ⇔
        </button>
        <button
          type="button"
          title="Alinear derecha"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => exec('justifyRight')}
        >
          ⇥
        </button>
        <span className="rich-text__divider" />
        <button type="button" title="Enlace" onMouseDown={(event) => event.preventDefault()} onClick={addLink}>
          Enlace
        </button>
        <button
          type="button"
          title="Quitar formato"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => exec('removeFormat')}
        >
          ✕
        </button>
        <label
          className="rich-text__color"
          title="Color del texto seleccionado"
          onPointerDown={storeSelection}
        >
          A
          <input
            type="color"
            aria-label="Color del texto seleccionado"
            defaultValue="#111827"
            onChange={(event) => exec('foreColor', event.target.value)}
          />
        </label>
      </div>

      <div
        ref={editorRef}
        className="rich-text__area"
        contentEditable
        suppressContentEditableWarning
        onInput={() => onChange?.(editorRef.current?.innerHTML ?? '')}
        onKeyUp={storeSelection}
        onMouseUp={storeSelection}
        onBlur={() => onChange?.(editorRef.current?.innerHTML ?? '')}
        data-placeholder="Escribe tu texto…"
      />
    </div>
  );
}
