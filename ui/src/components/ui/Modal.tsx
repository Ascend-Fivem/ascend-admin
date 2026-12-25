import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cx, matches } from '../../lib';
import { errorText } from '../../nui/useNui';
import { Button, IconButton, SearchInput } from './controls';
import { ErrorNote } from './feedback';

interface Props {
  title: string;
  submitLabel: string;
  danger?: boolean;
  wide?: boolean;
  /** false greys out the submit button. */
  ready?: boolean;
  onClose: () => void;
  /** The dialog closes when this finishes, and stays open with the error when it throws. */
  onSubmit: () => Promise<void>;
  children: ReactNode;
}

export function Modal({ title, submitLabel, danger, wide, ready = true, onClose, onSubmit, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal(); // keeps the keyboard inside and handles Esc
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={cx(
        'm-auto max-h-[84vh] w-[calc(100%-2rem)] animate-pop overflow-hidden rounded-xl border border-edge bg-canvas p-0 text-ink shadow-2xl backdrop:bg-black/60',
        wide ? 'max-w-[42rem]' : 'max-w-[27rem]',
      )}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form
        className="flex max-h-[84vh] flex-col"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy || !ready) return;
          setBusy(true);
          setError(null);
          try {
            await onSubmit();
            onClose();
          } catch (reason) {
            setError(errorText(reason));
            setBusy(false);
          }
        }}
      >
        <header className="flex items-center justify-between border-b border-line py-3 pl-5 pr-3">
          <h2 id={titleId} className="truncate text-[0.9375rem] font-semibold">
            {title}
          </h2>
          <IconButton icon={X} label="Cancel" onClick={onClose} disabled={busy} />
        </header>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-5">
          {children}
          {error && <ErrorNote>{error}</ErrorNote>}
        </div>
        <footer className="flex justify-end gap-2 border-t border-line px-5 py-3">
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" look={danger ? 'danger' : 'primary'} disabled={busy || !ready}>
            {submitLabel}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}

export function FormField({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block font-medium text-soft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-label text-mute">{hint}</span>}
    </label>
  );
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-soft hover:text-ink">
      <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent))]" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

interface PickListProps {
  label: string;
  options: { value: string; label: string; detail?: string }[];
  value: string | null;
  onChange: (value: string) => void;
}

/** A searchable list for picking one of many. */
export function PickList({ label, options, value, onChange }: PickListProps) {
  const [search, setSearch] = useState('');
  const found = options.filter((option) => matches(search, option.label, option.detail));

  return (
    <div>
      <span className="mb-1.5 block font-medium text-soft">{label}</span>
      {options.length > 6 && <SearchInput value={search} onChange={setSearch} placeholder={`Search ${label.toLowerCase()}`} />}
      <div role="listbox" aria-label={label} className="mt-1.5 max-h-44 overflow-y-auto rounded-lg border border-line bg-card p-1">
        {found.slice(0, 100).map((option) => (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={option.value === value}
            onClick={() => onChange(option.value)}
            className={cx(
              'flex h-8 w-full items-center justify-between gap-3 rounded-md px-2.5 text-left transition-colors',
              option.value === value ? 'bg-accent-muted/40 text-ink' : 'text-soft hover:bg-raised hover:text-ink',
            )}
          >
            <span className="truncate">{option.label}</span>
            {option.detail && <span className="truncate font-mono text-label text-mute">{option.detail}</span>}
          </button>
        ))}
        {found.length === 0 && <p className="p-2.5 text-mute">Nothing matches "{search}"</p>}
        {found.length > 100 && <p className="p-2.5 text-label text-mute">{found.length - 100} more. Search to narrow it down.</p>}
      </div>
    </div>
  );
}
