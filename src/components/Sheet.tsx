import { useEffect, useRef, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { Ico } from './Icons';

/** Modal sheet (mockup .ovl/.sheet). Escape and the backdrop close it; focus returns to the opener. */
export function Sheet({ open, onClose, className = '', children, label }: { open: boolean; onClose: () => void; className?: string; children: ReactNode; label?: string }) {
  const { t } = useI18n();
  const x = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const last = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    x.current?.focus();
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => {
      document.body.style.overflow = '';
      removeEventListener('keydown', k);
      last?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="ovl" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet ${className}`} role="dialog" aria-modal="true" aria-label={label}>
        <button ref={x} type="button" className="ibtn x" aria-label={t('close')} onClick={onClose}>
          <Ico id="x" />
        </button>
        {children}
      </div>
    </div>
  );
}

export function Toast({ msg }: { msg: string }) {
  return (
    <div className={`toast${msg ? ' on' : ''}`} role="status" aria-live="polite">
      {msg}
    </div>
  );
}
