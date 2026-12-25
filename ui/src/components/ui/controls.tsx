import { Check, Copy, Search, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { copyText, cx } from '../../lib';

const buttonLooks = {
  plain: 'border-edge/70 bg-card text-ink hover:border-edge hover:bg-raised',
  primary: 'border-accent bg-accent text-white hover:border-accent-bright hover:bg-accent-bright',
  danger: 'border-accent-muted bg-accent-muted/15 text-accent-ink hover:border-accent hover:bg-accent-muted/40',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: LucideIcon;
  look?: keyof typeof buttonLooks;
}

export function Button({ icon: Icon, look = 'plain', className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3 font-medium transition-colors active:translate-y-px disabled:pointer-events-none disabled:opacity-40',
        buttonLooks[look],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className="h-4 w-4" aria-hidden />}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string;
  lit?: boolean;
  danger?: boolean;
}

export function IconButton({ icon: Icon, label, lit, danger, className, children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cx(
        'relative grid h-8 w-8 shrink-0 place-items-center rounded-lg border transition-colors disabled:pointer-events-none disabled:opacity-40',
        lit ? 'border-accent-muted bg-accent-muted/25 text-accent-ink' : 'border-transparent text-soft hover:border-line hover:bg-raised hover:text-ink',
        danger && 'hover:border-accent-muted hover:text-accent-ink',
        className,
      )}
      {...rest}
    >
      <Icon className="h-4 w-4" aria-hidden />
      {children}
    </button>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-[10rem] flex-1">
      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-mute" aria-hidden />
      <input className="control px-9" value={value} placeholder={placeholder} aria-label={placeholder} spellCheck={false} onChange={(event) => onChange(event.target.value)} />
      {value && (
        <button type="button" aria-label="Clear search" className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded text-mute hover:text-ink" onClick={() => onChange('')}>
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex h-9 shrink-0 gap-0.5 rounded-lg border border-edge/70 bg-card p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cx('whitespace-nowrap rounded-md px-3 font-medium transition-colors', option.value === value ? 'bg-accent-muted/40 text-ink' : 'text-mute hover:text-ink')}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx('control cursor-pointer pr-2', className)} {...rest} />;
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      title={copied ? 'Copied' : label}
      aria-label={copied ? 'Copied' : label}
      className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-md transition-colors hover:bg-raised', copied ? 'text-good' : 'text-mute hover:text-ink')}
      onClick={() => {
        copyText(text);
        setCopied(true);
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
    </button>
  );
}

const badgeLooks = {
  plain: 'border-edge bg-raised text-soft',
  accent: 'border-accent-muted bg-accent-muted/25 text-accent-ink',
  good: 'border-good/30 bg-good/10 text-good',
  warn: 'border-warn/30 bg-warn/10 text-warn',
};

export function Badge({ look = 'plain', dot, children }: { look?: keyof typeof badgeLooks; dot?: boolean; children: ReactNode }) {
  return (
    <span className={cx('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-px text-label font-medium', badgeLooks[look])}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** One row of a list: the label, then its value. `copy` adds a copy button. */
export function Fact({ label, mono, copy, children }: { label: string; mono?: boolean; copy?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center gap-4 border-b border-line last:border-0">
      <dt className="w-28 shrink-0 text-mute">{label}</dt>
      <dd className={cx('flex min-w-0 flex-1 select-text items-center gap-1.5', mono && 'font-mono')}>
        <span className="truncate">{children}</span>
        {copy && <CopyButton text={copy} label={`Copy ${label.toLowerCase()}`} />}
      </dd>
    </div>
  );
}

export function Meter({ label, value }: { label: string; value: number }) {
  const percent = Math.round(Math.min(100, Math.max(0, value)));
  const look = percent < 35 ? 'bg-accent-bright' : percent < 70 ? 'bg-warn' : 'bg-soft';
  return (
    <div role="meter" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="py-1.5">
      <div className="mb-1 flex justify-between">
        <span className="text-soft">{label}</span>
        <span className={cx('font-mono', percent < 35 ? 'text-accent-ink' : percent < 70 ? 'text-warn' : 'text-ink')}>{percent}%</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-raised">
        <div className={cx('h-full rounded-full transition-[width] duration-300', look)} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
