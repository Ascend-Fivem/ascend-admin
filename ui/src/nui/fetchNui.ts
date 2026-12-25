import type { NuiEvent, NuiReply, NuiRequest, NuiResponse } from './events';

declare global {
  interface Window {
    GetParentResourceName?: () => string;
  }
}

/** true in a normal browser, false inside the game. */
export const inBrowser = typeof window.GetParentResourceName !== 'function';

const TIMEOUT_MS = 10_000;
const AIMING_TIMEOUT_MS = 120_000;

function isReply(value: unknown): value is NuiReply<unknown> {
  if (typeof value !== 'object' || value === null || !('ok' in value)) return false;
  return value.ok === true || (value.ok === false && 'error' in value && typeof value.error === 'string');
}

/**
 * Calls a Lua NUI callback. In a normal browser the sample answers are used instead.
 * In game a failed call always throws, so the page can never report a ban or kick that did not happen.
 */
export async function fetchNui<E extends NuiEvent>(event: E, request: NuiRequest<E>): Promise<NuiResponse<E>> {
  if (inBrowser) {
    const { answer } = await import('../mocks/handlers');
    return answer(event, request);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), event === 'pickDoor' ? AIMING_TIMEOUT_MS : TIMEOUT_MS);
  let reply: unknown;
  try {
    const response = await fetch(`https://${window.GetParentResourceName?.()}/${event}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
    reply = await response.json();
  } catch {
    throw new Error(`The server did not answer "${event}".`);
  } finally {
    clearTimeout(timer);
  }

  if (!isReply(reply)) throw new Error(`The answer to "${event}" was not in the expected format.`);
  if (!reply.ok) throw new Error(reply.error);
  return (reply.data ?? null) as NuiResponse<E>;
}
