import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

export default function Modal({ isOpen, onClose, title, children, size = 'md', drawer = false }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const node = ref.current;
    if (isOpen && !node.open) node.showModal();
    if (!isOpen && node.open) node.close();
  }, [isOpen]);

  const dismissBackdrop = (event) => {
    if (event.target !== ref.current) return;
    const bounds = ref.current.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
  };

  const position = drawer
    ? 'm-0 mr-auto h-dvh max-h-dvh w-[min(320px,90vw)] rounded-none border-y-0 border-l-0'
    : 'm-auto w-[calc(100%_-_32px)] max-h-[90dvh] rounded-xl ' + (sizes[size] || sizes.md);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={position + ' overflow-y-auto border border-slate-200 bg-white p-0 text-slate-900 shadow-xl'}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); onClose(); } }}
      onClick={dismissBackdrop}
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4">
        <h2 id={titleId} className="text-base font-semibold">{title}</h2>
        <button type="button" className="rounded p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close dialog" onClick={onClose}>
          <X className="h-4 w-4" />
        </button>
      </header>
      {isOpen && <div className="p-5">{children}</div>}
    </dialog>
  );
}
