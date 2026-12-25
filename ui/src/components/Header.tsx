import { Bell, Eye, HeartPulse, Map, Maximize2, Minimize2, Minus, ShieldCheck, UserCog, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../lib';
import { useAdmin } from '../state';
import { AlertList } from './AlertList';
import { Emblem } from './Emblem';
import { QuickSwitches } from './QuickSwitches';
import { IconButton } from './ui/controls';

/** The bar above the page. Shrunk to the small bar, it is all that is left of the panel. */
export function Header() {
  const { session, mode, setMode, run, close } = useAdmin();
  const { spectating } = session;
  const mini = mode === 'mini';

  return (
    <header className={cx('flex h-14 shrink-0 items-center gap-3 pl-4 pr-3', !mini && 'border-b border-line')}>
      {mini && <Emblem />}
      <QuickSwitches />

      <div className="ml-auto flex min-w-0 items-center gap-1">
        {spectating && (
          <button
            type="button"
            className="mr-1 flex h-8 min-w-0 items-center gap-2 rounded-lg border border-accent-muted bg-accent-muted/25 px-2.5 text-accent-ink hover:bg-accent-muted/50"
            onClick={() => run('stopSpectating', null, 'Stopped spectating')}
          >
            <Eye className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">Stop spectating {spectating}</span>
          </button>
        )}
        <SelfActions />
        <AlertFeed />
        <span className="mx-1 h-5 w-px bg-line" />
        <IconButton icon={mini ? Maximize2 : Minus} label={mini ? 'Restore the panel' : 'Shrink to a small bar'} onClick={() => setMode(mini ? 'window' : 'mini')} />
        {!mini && (
          <IconButton icon={mode === 'full' ? Minimize2 : Maximize2} label={mode === 'full' ? 'Leave full screen' : 'Full screen'} onClick={() => setMode(mode === 'full' ? 'window' : 'full')} />
        )}
        <IconButton icon={X} label="Close (Esc)" danger onClick={close} />
      </div>
    </header>
  );
}

/** A header button that opens a small panel. Closes on Esc or a click outside. */
function HeaderMenu({ icon, label, lit, badge, onOpen, children }: { icon: typeof Bell; label: string; lit?: boolean; badge?: number; onOpen?: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPress = (event: PointerEvent) => {
      if (event.target instanceof Node && !box.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation(); // only close this menu, not the whole panel
      setOpen(false);
    };
    window.addEventListener('pointerdown', onPress);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onPress);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return (
    <div ref={box}>
      <IconButton
        icon={icon}
        label={label}
        lit={lit || open}
        aria-expanded={open}
        onClick={() => {
          if (!open) onOpen?.();
          setOpen(!open);
        }}
      >
        {!!badge && !open && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.625rem] font-semibold text-white">{badge}</span>}
      </IconButton>
      {open && <div className="fixed z-30 w-[19rem] animate-pop rounded-xl border border-edge bg-card p-1.5 shadow-2xl" style={menuPlace(box.current)}>{children}</div>}
    </div>
  );
}

/** Placed against the screen, so the menu is not cut off when the panel is shrunk to its small bar. */
function menuPlace(anchor: HTMLElement | null) {
  const button = anchor?.getBoundingClientRect();
  return button && { top: button.bottom + 8, right: window.innerWidth - button.right };
}

function SelfActions() {
  const { session, flip, run, can } = useAdmin();
  const { godmode, blips } = session.toggles;

  return (
    <HeaderMenu icon={UserCog} label="Self actions" lit={godmode || blips}>
      <MenuRow icon={HeartPulse} label="Heal and revive me" disabled={!can('heal')} onClick={() => run('healSelf', null, 'You are fully healed')} />
      <MenuRow icon={ShieldCheck} label="God mode" on={godmode} onClick={() => flip('godmode')} />
      <MenuRow icon={Map} label="Player blips on the map" on={blips} onClick={() => flip('blips')} />
    </HeaderMenu>
  );
}

function MenuRow({ icon: Icon, label, on, disabled, onClick }: { icon: typeof Bell; label: string; on?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition-colors hover:bg-raised disabled:pointer-events-none disabled:opacity-40"
    >
      <Icon className="h-4 w-4 text-mute" aria-hidden />
      {label}
      {on !== undefined && <span className={cx('ml-auto text-label font-medium', on ? 'text-accent-ink' : 'text-mute')}>{on ? 'On' : 'Off'}</span>}
    </button>
  );
}

function AlertFeed() {
  const { alerts, unread, markRead } = useAdmin();
  return (
    <HeaderMenu icon={Bell} label={unread ? `Alerts, ${unread} new` : 'Alerts'} badge={unread} onOpen={markRead}>
      <div className="max-h-80 overflow-y-auto">
        <AlertList alerts={alerts} empty="No alerts yet." />
      </div>
    </HeaderMenu>
  );
}
