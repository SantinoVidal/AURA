import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import Dialog from './Dialog';
import { Button } from '.';
import { useI18n } from '../i18n';

type Toast = { id: number; tone: 'success' | 'danger'; text: string };
type ConfirmOptions = { title: string; message: string; confirmLabel: string; destructive?: boolean };
type Feedback = {
  success: (text: string) => void;
  failure: (text: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const Context = createContext<Feedback | null>(null);
export const useFeedback = () => useContext(Context)!;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { tr } = useI18n();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => setToasts(list => list.filter(t => t.id !== id)), []);
  const push = useCallback((tone: Toast['tone'], text: string) => {
    const id = ++nextId.current;
    setToasts(list => [...list.slice(-2), { id, tone, text }]);
    // Los errores quedan hasta que la persona los cierre.
    if (tone === 'success') setTimeout(() => dismiss(id), 5000);
  }, [dismiss]);

  const api = useMemo<Feedback>(() => ({
    success: text => push('success', tr(text)),
    failure: text => push('danger', tr(text)),
    confirm: options => new Promise(resolve => setPending({ ...options, title: tr(options.title), message: tr(options.message), confirmLabel: tr(options.confirmLabel), resolve }))
  }), [push, tr]);

  function answer(ok: boolean) {
    pending?.resolve(ok);
    setPending(null);
  }

  return (
    <Context.Provider value={api}>
      {children}
      <div className="toasts">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast toast-${toast.tone}`} role={toast.tone === 'danger' ? 'alert' : 'status'}>
            {toast.tone === 'success' ? <CheckCircle2 size={20} aria-hidden /> : <AlertTriangle size={20} aria-hidden />}
            <span>{toast.text}</span>
            <Button variant="tertiary" compact icon={X} aria-label="Cerrar aviso" onClick={() => dismiss(toast.id)} />
          </div>
        ))}
      </div>
      {pending && (
        <Dialog title={pending.title} onClose={() => answer(false)} footer={<>
          <Button onClick={() => answer(false)}>Cancelar</Button>
          <Button variant={pending.destructive ? 'danger' : 'primary'} onClick={() => answer(true)}>{pending.confirmLabel}</Button>
        </>}>
          <p>{tr(pending.message)}</p>
        </Dialog>
      )}
    </Context.Provider>
  );
}
