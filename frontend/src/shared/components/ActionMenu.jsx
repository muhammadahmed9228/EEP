import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

const inset = 8;
const gap = 6;
const entries = node => [...(node?.querySelectorAll('button:not(:disabled)') || [])];

export default function ActionMenu({ label = 'Actions', items, header, className = '', children }) {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const menu = useRef(null);
  const id = useId();
  const focusLast = useRef(false);

  useLayoutEffect(() => {
    if (!open) return;
    const anchor = button.current;
    const popup = menu.current;
    const viewport = window.visualViewport;
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const left = (viewport?.offsetLeft || 0) + inset;
      const top = (viewport?.offsetTop || 0) + inset;
      const right = left + (viewport?.width || document.documentElement.clientWidth) - 2 * inset;
      const bottom = top + (viewport?.height || window.innerHeight) - 2 * inset;
      if (rect.bottom < top || rect.top > bottom || rect.right < left || rect.left > right) {
        setOpen(false);
        return;
      }
      popup.style.maxWidth = `${Math.max(0, right - left)}px`;
      popup.style.minWidth = `${Math.min(192, Math.max(0, right - left))}px`;
      const { width } = popup.getBoundingClientRect();
      const height = popup.scrollHeight + 2;
      const below = Math.max(0, bottom - rect.bottom - gap);
      const above = Math.max(0, rect.top - gap - top);
      const flip = below < height && above > below;
      const room = flip ? above : below;
      const fitsBesideAnchor = room >= 44;
      const maxHeight = fitsBesideAnchor ? room : bottom - top;
      const y = !fitsBesideAnchor ? top : flip ? rect.top - gap - Math.min(height, maxHeight) : rect.bottom + gap;
      Object.assign(popup.style, {
        left: `${Math.max(left, Math.min(rect.right - width, right - width))}px`,
        top: `${y}px`,
        maxHeight: `${maxHeight}px`,
        visibility: 'visible',
      });
    };
    place();
    const nodes = entries(popup);
    (focusLast.current ? nodes.at(-1) : nodes[0])?.focus({ preventScroll: true });
    const observer = new ResizeObserver(place);
    observer.observe(anchor);
    observer.observe(popup);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    viewport?.addEventListener('resize', place);
    viewport?.addEventListener('scroll', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      viewport?.removeEventListener('resize', place);
      viewport?.removeEventListener('scroll', place);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = event => {
      if (!menu.current?.contains(event.target) && !button.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  function close() {
    button.current?.focus({ preventScroll: true });
    setOpen(false);
  }

  function onKeyDown(event) {
    const nodes = entries(menu.current);
    const current = nodes.indexOf(document.activeElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') {
      close();
    } else if (nodes.length && ['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? nodes.length - 1 : (current + step + nodes.length) % nodes.length;
      nodes[next]?.focus();
    }
  }

  return <>
    <button ref={button} type="button" className={`ui-button shrink-0 ${children ? '' : 'ui-button-ghost ui-button-icon'} ${className}`} aria-label={label} aria-haspopup="menu" aria-expanded={open}
      aria-controls={open ? id : undefined} onClick={()=>{ focusLast.current = false; setOpen(value=>!value); }}
      onKeyDown={event=>{
        if (['ArrowDown','ArrowUp'].includes(event.key)) {
          event.preventDefault();
          focusLast.current = event.key === 'ArrowUp';
          setOpen(true);
        } else if (open && event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}>
      {children || <MoreHorizontal className="h-4 w-4"/>}
    </button>
    {open&&createPortal(
      <div id={id} ref={menu} role="menu" aria-label={label} onKeyDown={onKeyDown} style={{visibility:'hidden'}}
        className="action-popover fixed z-[90] w-max overflow-y-auto overscroll-contain rounded-lg border border-slate-200 bg-white p-1">
        {header&&<div className="mb-1 border-b border-slate-200 px-2.5 pt-1.5 pb-2.5">{header}</div>}
        {items.filter(Boolean).map((item,i)=><button type="button" role="menuitem" key={i} disabled={item.disabled}
          className={`flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-sm break-words disabled:opacity-40 ${item.danger?'text-red-700 hover:bg-red-50':'text-slate-700 hover:bg-slate-100'}`}
          onClick={()=>{ close(); item.onClick(); }}>{item.label}</button>)}
      </div>, button.current?.closest('dialog[open]') || document.body
    )}
  </>;
}
