import { useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';

export default function Disclosure({ title, children, desktopOpen = false, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!desktopOpen) return;
    const media = window.matchMedia('(min-width: 768px)');
    const sync = () => { ref.current.open = media.matches; };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [desktopOpen]);
  return <details ref={ref} className={`workspace-disclosure ${desktopOpen?'workspace-disclosure-desktop':''} ${className}`}>
    <summary className="workspace-disclosure-trigger">
      {title}<ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0"/>
    </summary>
    <div>{children}</div>
  </details>;
}
