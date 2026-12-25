import { useCallback, useEffect, useRef, useState } from 'react';
import type { NuiEvent, NuiMessages, NuiRequest, NuiResponse } from './events';
import { fetchNui } from './fetchNui';

/** Runs `handler` when Lua calls SendNUIMessage({ action = action, data = ... }). */
export function useNuiMessage<A extends keyof NuiMessages>(action: A, handler: (data: NuiMessages[A]) => void) {
  const latest = useRef(handler);
  latest.current = handler;

  useEffect(() => {
    const listen = (event: MessageEvent<{ action?: string; data?: NuiMessages[A] } | null>) => {
      if (event.data?.action === action) latest.current(event.data.data as NuiMessages[A]);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [action]);
}

export type Query<T> =
  | { status: 'loading'; refresh: () => void }
  | { status: 'error'; error: string; refresh: () => void }
  | { status: 'ready'; data: T; refresh: () => void };

/** Loads data from Lua and keeps the old data on screen while it refreshes. */
export function useNuiQuery<E extends NuiEvent>(event: E, request: NuiRequest<E>, refreshMs?: number): Query<NuiResponse<E>> {
  const key = JSON.stringify(request);
  const latest = useRef(0);
  const [state, setState] = useState<{ key: string; data?: NuiResponse<E>; error?: string }>({ key });

  const refresh = useCallback(async () => {
    const call = ++latest.current;
    try {
      const data = await fetchNui(event, JSON.parse(key) as NuiRequest<E>);
      if (call === latest.current) setState({ key, data });
    } catch (error) {
      if (call === latest.current) setState({ key, error: errorText(error) });
    }
  }, [event, key]);

  useEffect(() => {
    void refresh();
    const timer = refreshMs ? setInterval(refresh, refreshMs) : undefined;
    return () => {
      latest.current++; // ignore an answer that arrives after leaving the view
      clearInterval(timer);
    };
  }, [refresh, refreshMs]);

  if (state.key !== key) return { status: 'loading', refresh };
  if (state.error !== undefined) return { status: 'error', error: state.error, refresh };
  if (state.data === undefined) return { status: 'loading', refresh };
  return { status: 'ready', data: state.data, refresh };
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}
