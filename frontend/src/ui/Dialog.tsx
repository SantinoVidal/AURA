import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '.';
import { useI18n } from '../i18n';

/** Diálogo modal nativo: atrapa el foco, cierra con Escape y devuelve el foco al salir. */
export default function Dialog({ title, onClose, children, footer, side, busy }: {
  title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; side?: boolean; busy?: boolean;
}) {
  const { tr } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { dialog.close(); opener?.focus(); };
  }, []);

  return (
    <dialog ref={ref} className={`dialog ${side ? 'dialog-side' : ''}`} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      onMouseDown={event => { if (event.target === ref.current && !busy) onClose(); }}>
      <div className="dialog-box">
        <header>
          <h2 id={titleId}>{tr(title)}</h2>
          <Button variant="tertiary" compact icon={X} className="dialog-close" aria-label={tr("Cerrar")} onClick={onClose} disabled={busy} />
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>
  );
}
