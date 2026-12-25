import { Car, ChevronsLeft, ChevronsRight, DoorClosed, Gauge, IdCard, LayoutDashboard, Network, Package, UserX, Users, type LucideIcon } from 'lucide-react';
import { cx, useRemembered } from '../lib';
import { useAdmin, type Route } from '../state';
import { Emblem } from './Emblem';
import { Badge } from './ui/controls';

const groups: { title?: string; links: { label: string; icon: LucideIcon; route: Route }[] }[] = [
  { links: [{ label: 'Overview', icon: LayoutDashboard, route: { view: 'overview' } }] },
  {
    title: 'People',
    links: [
      { label: 'Players', icon: Users, route: { view: 'players' } },
      { label: 'Characters', icon: IdCard, route: { view: 'characters' } },
      { label: 'Disconnected', icon: UserX, route: { view: 'disconnects' } },
    ],
  },
  {
    title: 'Vehicles',
    links: [
      { label: 'All vehicles', icon: Car, route: { view: 'vehicles' } },
      { label: 'Current vehicle', icon: Gauge, route: { view: 'vehicle', netId: null } },
    ],
  },
  {
    title: 'Server',
    links: [
      { label: 'Doors', icon: DoorClosed, route: { view: 'doors' } },
      { label: 'Items', icon: Package, route: { view: 'items' } },
      { label: 'Jobs and factions', icon: Network, route: { view: 'jobs' } },
    ],
  },
];

/** The page a detail page was opened from. */
function parentOf(route: Route): Route['view'] {
  if (route.view === 'player') return 'players';
  if (route.view === 'vehicle' && route.netId !== null) return 'vehicles';
  return route.view;
}

export function Sidebar() {
  const { route, go, session } = useAdmin();
  const [wide, setWide] = useRemembered('sidebar.wide', true);
  const { staff } = session;
  const Fold = wide ? ChevronsLeft : ChevronsRight;

  return (
    <div className={cx('flex shrink-0 flex-col border-r border-line bg-card transition-[width] duration-200', wide ? 'w-52' : 'w-14')}>
      <div className="flex h-14 shrink-0 items-center gap-3 px-3.5">
        <Emblem />
        {wide && (
          <div className="whitespace-nowrap leading-tight">
            <p className="text-[0.9375rem] font-bold tracking-[0.14em]">ASCEND</p>
            <p className="text-label text-mute">Admin Console</p>
          </div>
        )}
      </div>

      <nav aria-label="Views" className={cx('flex min-h-0 flex-1 flex-col px-2 py-2', wide && 'overflow-y-auto')}>
        {groups.map(({ title, links }) => (
          <div key={title ?? 'top'} className="flex flex-col gap-0.5">
            {title && (wide ? <h2 className="px-[0.6875rem] pb-1 pt-4 text-label text-mute">{title}</h2> : <span className="mx-2 my-2 h-px bg-line" />)}
            {links.map((link) => {
              const active = link.route.view === parentOf(route);
              return (
                <button
                  key={link.label}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  aria-label={link.label}
                  onClick={() => go(link.route)}
                  className={cx(
                    'group relative flex h-9 shrink-0 items-center gap-3 rounded-lg px-[0.6875rem] font-medium transition-colors',
                    active ? 'bg-raised text-ink' : 'text-soft hover:bg-raised hover:text-ink',
                  )}
                >
                  <span className={cx('absolute left-0 h-4 w-[3px] rounded-r-full bg-accent transition-transform duration-200', !active && 'scale-y-0')} />
                  <link.icon className={cx('h-[1.125rem] w-[1.125rem] shrink-0', active && 'text-accent-ink')} aria-hidden />
                  {wide ? <span className="truncate">{link.label}</span> : <Tip>{link.label}</Tip>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="flex h-14 shrink-0 items-center gap-2 border-t border-line px-2">
        {wide && (
          <div className="flex min-w-0 flex-1 items-center gap-2 pl-[0.6875rem]">
            <span className="truncate font-medium">{staff.name}</span>
            <Badge look="accent">{staff.role}</Badge>
          </div>
        )}
        <button
          type="button"
          aria-label={wide ? 'Collapse the menu' : 'Expand the menu'}
          onClick={() => setWide(!wide)}
          className="group relative grid h-9 w-10 shrink-0 place-items-center rounded-lg text-mute transition-colors hover:bg-raised hover:text-ink"
        >
          <Fold className="h-[1.125rem] w-[1.125rem]" aria-hidden />
          {!wide && <Tip>Expand the menu</Tip>}
        </button>
      </div>
    </div>
  );
}

function Tip({ children }: { children: string }) {
  return (
    <span className="pointer-events-none absolute left-full z-20 ml-3 hidden whitespace-nowrap rounded-md border border-edge bg-raised px-2 py-1 font-normal text-ink shadow-lg group-hover:block group-focus-visible:block">
      {children}
    </span>
  );
}
