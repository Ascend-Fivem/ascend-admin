import { useEffect } from 'react';
import { Header } from './components/Header';
import { quickToggles } from './components/QuickSwitches';
import { Sidebar } from './components/Sidebar';
import { Toasts } from './components/Toasts';
import { cx } from './lib';
import { useAdmin, type Route, type WindowMode } from './state';
import { Characters } from './views/Characters';
import { Disconnects } from './views/Disconnects';
import { Doors } from './views/Doors';
import { Items } from './views/Items';
import { Jobs } from './views/Jobs';
import { Overview } from './views/Overview';
import { Player } from './views/Player';
import { Players } from './views/Players';
import { Vehicle } from './views/Vehicle';
import { Vehicles } from './views/Vehicles';

const frames: Record<WindowMode, string> = {
  window: 'inset-0 m-auto h-[84vh] w-[min(94vw,80rem)] ultrawide:w-[96rem]',
  full: 'inset-3',
  mini: 'right-6 top-6 w-max max-w-[94vw]',
};

export function App() {
  const { open, mode, route, session, flip, close } = useAdmin();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return; // the dialog handles its own keys
      if (event.key === 'Escape') return close();

      const typing = event.target instanceof HTMLElement && event.target.matches('input, select, textarea');
      if (typing || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      const toggle = quickToggles.find(({ id }) => session.keybinds[id].toLowerCase() === event.key.toLowerCase());
      if (toggle) void flip(toggle.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, session.keybinds, flip, close]);

  if (!open) return null;

  return (
    <section aria-label="Ascend Admin" className={cx('fixed flex animate-enter overflow-hidden rounded-xl border border-edge bg-canvas shadow-2xl', frames[mode])}>
      {mode !== 'mini' && <Sidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        {mode !== 'mini' && (
          <main key={JSON.stringify(route)} className="flex min-h-0 flex-1 animate-enter flex-col gap-3 p-4">
            <View route={route} />
          </main>
        )}
        <Toasts />
      </div>
    </section>
  );
}

function View({ route }: { route: Route }) {
  switch (route.view) {
    case 'overview':
      return <Overview />;
    case 'players':
      return <Players />;
    case 'player':
      return <Player source={route.source} />;
    case 'disconnects':
      return <Disconnects />;
    case 'characters':
      return <Characters />;
    case 'vehicles':
      return <Vehicles />;
    case 'vehicle':
      return <Vehicle netId={route.netId} />;
    case 'doors':
      return <Doors />;
    case 'items':
      return <Items />;
    case 'jobs':
      return <Jobs />;
    default: {
      const unknownRoute: never = route;
      return unknownRoute;
    }
  }
}
