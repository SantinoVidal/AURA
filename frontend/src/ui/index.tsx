import {
  Children, cloneElement, isValidElement, forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes,
  type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes
} from 'react';
import { AlertTriangle, LoaderCircle, type LucideIcon } from 'lucide-react';
import { useI18n } from '../i18n';

type Variant = 'primary' | 'secondary' | 'tertiary' | 'danger';
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant; icon?: LucideIcon; loading?: boolean; compact?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', icon: Icon, loading, compact, children, className = '', disabled, ...props }, ref
) {
  const { tr } = useI18n();
  return (
    <button ref={ref} type="button" {...props} disabled={disabled || loading} aria-busy={loading || undefined}
      className={`btn btn-${variant}${compact ? ' btn-compact' : ''}${children ? '' : ' btn-icon'} ${className}`}>
      {loading ? <LoaderCircle size={18} className="spin" aria-hidden /> : Icon && <Icon size={18} aria-hidden />}
      {typeof children === 'string' ? tr(children) : children}
    </button>
  );
});

function Field({ label, hint, id, children }: { label: string; hint?: string; id: string; children: ReactNode }) {
  const { tr } = useI18n();
  return (
    <div className="field">
      <label htmlFor={id}>{tr(label)}</label>
      {children}
      {hint && <span className="field-hint">{tr(hint)}</span>}
    </div>
  );
}

export function TextInput({ label, hint, placeholder, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  const { tr } = useI18n();
  return <Field id={id} label={label} hint={hint}><input id={id} className="control" placeholder={typeof placeholder === 'string' ? tr(placeholder) : placeholder} {...props} /></Field>;
}

export function TextArea({ label, hint, placeholder, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const id = useId();
  const { tr } = useI18n();
  return <Field id={id} label={label} hint={hint}><textarea id={id} className="control" rows={4} placeholder={typeof placeholder === 'string' ? tr(placeholder) : placeholder} {...props} /></Field>;
}

export function Select({ label, hint, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string }) {
  const id = useId();
  const { tr } = useI18n();
  const localized = Children.map(children, child => {
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === 'option' && typeof child.props.children === 'string') {
      return cloneElement(child, {}, tr(child.props.children));
    }
    return child;
  });
  return <Field id={id} label={label} hint={hint}><select id={id} className="control" {...props}>{localized}</select></Field>;
}

export function PageHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  const { tr } = useI18n();
  return (
    <header className="page-header">
      <div>
        {back}
        <h1>{tr(title)}</h1>
        {description && <p>{typeof description === 'string' ? tr(description) : description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Panel({ title, description, actions, children, className = '', flush }: {
  title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean;
}) {
  const { tr } = useI18n();
  return (
    <section className={`panel ${flush ? 'panel-flush' : ''} ${className}`}>
      {(title || actions) && (
        <div className="panel-head">
          <div>{title && <h2>{typeof title === 'string' ? tr(title) : title}</h2>}{description && <p>{typeof description === 'string' ? tr(description) : description}</p>}</div>
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  const { tr } = useI18n();
  return <span className={`badge badge-${tone}`}>{typeof children === 'string' ? tr(children) : children}</span>;
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  const { tr } = useI18n();
  return (
    <div className="empty">
      <Icon size={28} aria-hidden />
      <h3>{tr(title)}</h3>
      <p>{tr(text)}</p>
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="alert alert-danger" role="alert">
      <AlertTriangle size={20} aria-hidden />
      <span>{message}</span>
      {onRetry && <Button compact onClick={onRetry}>Reintentar</Button>}
    </div>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="skeletons" role="status" aria-label="Cargando">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" />)}
    </div>
  );
}

export function Tabs<T extends string>({ label, tabs, value, onChange }: { label: string; tabs: readonly T[]; value: T; onChange: (tab: T) => void }) {
  const { tr } = useI18n();
  return (
    <div className="tabs" role="tablist" aria-label={tr(label)}
      onKeyDown={event => {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        const next = (tabs.indexOf(value) + step + tabs.length) % tabs.length;
        onChange(tabs[next]);
        (event.currentTarget.children[next] as HTMLElement).focus();
      }}>
      {tabs.map(tab => (
        <button key={tab} type="button" role="tab" aria-selected={tab === value}
          tabIndex={tab === value ? 0 : -1} className="tab" onClick={() => onChange(tab)} >{tr(tab)}</button>
      ))}
    </div>
  );
}

export function Meter({ label, value, max, detail }: { label: string; value: number; max: number; detail: string }) {
  const { tr } = useI18n();
  const percent = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="meter">
      <div className="meter-head"><span>{tr(label)}</span><span>{detail}</span></div>
      <div className="meter-track" aria-hidden><div style={{ width: `${percent}%` }} /></div>
    </div>
  );
}

export function Stats({ items }: { items: { label: string; value: ReactNode; note?: string }[] }) {
  const { tr } = useI18n();
  return (
    <dl className="stats">
      {items.map(item => (
        <div key={item.label}>
          <dt>{tr(item.label)}</dt>
          <dd>{item.value}</dd>
          {item.note && <small>{tr(item.note)}</small>}
        </div>
      ))}
    </dl>
  );
}
