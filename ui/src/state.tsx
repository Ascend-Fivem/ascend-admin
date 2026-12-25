import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { NuiEvent, NuiRequest, NuiResponse } from './nui/events';
import { fetchNui } from './nui/fetchNui';
import { errorText, useNuiMessage } from './nui/useNui';
import { copyText } from './lib';
import type { Alert, Permission, Session, Toggle } from './types';

export type ListView = 'overview' | 'players' | 'disconnects' | 'characters' | 'vehicles' | 'doors' | 'items' | 'jobs';

export type Route = { view: ListView } | { view: 'player'; source: number } | { view: 'vehicle'; netId: number | null };

export type WindowMode = 'window' | 'full' | 'mini';

export interface Toast {
  id: number;
  bad: boolean;
  text: string;
}

interface Admin {
  open: boolean;
  session: Session;
  can: (permission: Permission) => boolean;

  route: Route;
  go: (route: Route) => void;

  mode: WindowMode;
  setMode: (mode: WindowMode) => void;

  alerts: Alert[];
  unread: number;
  markRead: () => void;

  toasts: Toast[];
  notify: (text: string, bad?: boolean) => void;
  /** Calls Lua and shows a message with the result. Answers false when it failed. */
  run: <E extends NuiEvent>(event: E, request: NuiRequest<E>, done: string) => Promise<boolean>;
  flip: (toggle: Toggle) => Promise<void>;
  close: () => void;
}

/** Used until Lua sends "open" with the real one. Allows nothing. */
const noSession: Session = {
  staff: { source: 0, name: '', role: '', permissions: [] },
  toggles: { noclip: false, invisible: false, nametags: false, godmode: false, blips: false },
  spectating: null,
  keybinds: { noclip: 'N', invisible: 'I', nametags: 'T' },
};

const AdminContext = createContext<Admin | null>(null);

export function useAdmin(): Admin {
  const admin = useContext(AdminContext);
  if (!admin) throw new Error('useAdmin needs AdminProvider above it.');
  return admin;
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(noSession);
  const [route, go] = useState<Route>({ view: 'overview' });
  const [mode, setMode] = useState<WindowMode>('window');
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [unread, setUnread] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const lastToast = useRef(0);

  useNuiMessage('open', (data) => {
    setSession(data);
    setOpen(true);
  });
  useNuiMessage('close', () => setOpen(false));
  useNuiMessage('toggles', (toggles) => setSession((old) => ({ ...old, toggles: { ...old.toggles, ...toggles } })));
  useNuiMessage('spectating', ({ name }) => setSession((old) => ({ ...old, spectating: name })));
  useNuiMessage('alert', (alert) => {
    setAlerts((old) => [alert, ...old].slice(0, 50));
    setUnread((old) => old + 1);
  });

  // /vector3, /heading and the entity tools already send { string = '...' } to be copied.
  useEffect(() => {
    const copy = (event: MessageEvent<{ string?: string | number } | null>) => {
      if (event.data?.string !== undefined) copyText(String(event.data.string));
    };
    window.addEventListener('message', copy);
    return () => window.removeEventListener('message', copy);
  }, []);

  const notify = useCallback((text: string, bad = false) => {
    const id = ++lastToast.current;
    setToasts((old) => [...old.slice(-2), { id, bad, text }]);
    setTimeout(() => setToasts((old) => old.filter((toast) => toast.id !== id)), bad ? 6000 : 3500);
  }, []);

  const call = useCallback(
    async <E extends NuiEvent>(event: E, request: NuiRequest<E>): Promise<NuiResponse<E> | undefined> => {
      try {
        return await fetchNui(event, request);
      } catch (error) {
        notify(errorText(error), true);
        return undefined;
      }
    },
    [notify],
  );

  const admin = useMemo<Admin>(
    () => ({
      open,
      session,
      can: (permission) => session.staff.permissions.includes(permission),
      route,
      go,
      mode,
      setMode,
      alerts,
      unread,
      markRead: () => setUnread(0),
      toasts,
      notify,
      run: async (event, request, done) => {
        const result = await call(event, request);
        if (result !== undefined) notify(done);
        return result !== undefined;
      },
      flip: async (toggle) => {
        const result = await call('setToggle', { toggle, on: !session.toggles[toggle] });
        if (result) setSession((old) => ({ ...old, toggles: { ...old.toggles, [toggle]: result.on } }));
      },
      close: () => {
        setOpen(false);
        void call('close', null);
      },
    }),
    [open, session, route, mode, alerts, unread, toasts, notify, call],
  );

  return <AdminContext.Provider value={admin}>{children}</AdminContext.Provider>;
}
