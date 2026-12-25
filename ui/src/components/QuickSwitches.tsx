import { cx } from '../lib';
import { useAdmin } from '../state';
import type { QuickToggle } from '../types';

export const quickToggles: { id: QuickToggle; label: string }[] = [
  { id: 'noclip', label: 'Noclip' },
  { id: 'invisible', label: 'Invisible' },
  { id: 'nametags', label: 'Nametags' },
];

/** The switches in the top bar. Each shows a light and its key. */
export function QuickSwitches() {
  const { session, flip } = useAdmin();
  return (
    <div role="group" aria-label="Quick switches" className="flex shrink-0 gap-1.5">
      {quickToggles.map(({ id, label }) => {
        const on = session.toggles[id];
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            onClick={() => flip(id)}
            className={cx(
              'flex h-8 items-center gap-2 rounded-lg border px-2.5 font-medium transition-colors active:translate-y-px',
              on ? 'border-accent-muted bg-accent-muted/20 text-ink hover:bg-accent-muted/30' : 'border-line text-soft hover:border-edge hover:bg-raised hover:text-ink',
            )}
          >
            <span className={cx('h-2 w-2 shrink-0 rounded-full transition-shadow', on ? 'bg-accent-bright shadow-[0_0_0.5rem_0.125rem_rgb(var(--accent-bright)/0.6)]' : 'bg-edge')} />
            {label}
            <kbd className="font-mono text-label text-mute">{session.keybinds[id]}</kbd>
          </button>
        );
      })}
    </div>
  );
}
