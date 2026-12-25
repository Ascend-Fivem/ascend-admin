import { useState } from 'react';
import type { Vec3 } from './types';

export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

export const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export const vector3 = ({ x, y, z }: Vec3) => `vector3(${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`;

export const clockTime = (unixSeconds: number) =>
  new Date(unixSeconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

export function timeAgo(unixSeconds: number): string {
  const minutes = Math.floor((Date.now() / 1000 - unixSeconds) / 60);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

/** The game's browser blocks navigator.clipboard, so this uses the older copy command. */
export function copyText(text: string) {
  const box = document.createElement('textarea');
  box.value = text;
  box.style.cssText = 'position:fixed;opacity:0';
  (document.querySelector('dialog[open]') ?? document.body).append(box);
  box.select();
  document.execCommand('copy');
  box.remove();
}

/** true when any of the values contains the search text. */
export function matches(search: string, ...values: (string | number | null | undefined)[]): boolean {
  const wanted = search.trim().toLowerCase();
  return wanted === '' || values.some((value) => value != null && String(value).toLowerCase().includes(wanted));
}

const remembered = new Map<string, unknown>();

/** useState that survives leaving a view, so a search is still there when you come back from a detail page. */
export function useRemembered<T>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => (remembered.has(key) ? (remembered.get(key) as T) : initial));
  return [
    value,
    (next) => {
      remembered.set(key, next);
      setValue(next);
    },
  ];
}
