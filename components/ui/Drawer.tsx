'use client';

import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface DrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * Add/edit surface: right-side drawer on desktop, bottom sheet on mobile
 * (slides up from the bottom). Styles: .om-drawer* in globals.css.
 */
export default function Drawer({ open, title, subtitle, onClose, footer, children }: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="om-drawer-scrim" onClick={onClose}>
      <aside className="om-drawer" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="om-drawer-grab" aria-hidden><i /></div>
        <div className="om-drawer-head">
          <div>
            <div className="om-drawer-title">{title}</div>
            {subtitle && <div className="om-drawer-sub">{subtitle}</div>}
          </div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="om-drawer-body">{children}</div>
        {footer && <div className="om-drawer-foot">{footer}</div>}
      </aside>
    </div>
  );
}
