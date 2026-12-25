import { useCallback, useEffect, useState } from 'react';
import { alerts, roles, session } from './data';

type Role = keyof typeof roles;
const roleNames = Object.keys(roles) as Role[];

const send = (action: string, data: unknown) => window.postMessage({ action, data });

/** Browser only: a stand-in for the game world, with buttons that do what Lua would do. */
export default function Preview() {
  const [role, setRole] = useState<Role>('God');
  const open = useCallback((as: Role) => send('open', session(as)), []);

  useEffect(() => {
    open('God');
    for (const alert of [...alerts].reverse()) send('alert', alert);
  }, [open]);

  return (
    <div className="fixed inset-0 -z-10 bg-[linear-gradient(#2c3a4d,#6d7482_45%,#a98f78_56%,#3a3d42_56.4%,#1b1d20)]">
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-lg bg-black/70 px-3 py-1.5 text-soft">
        <span>Preview with sample data</span>
        <button type="button" className="rounded-md bg-raised px-2 py-1 text-ink hover:bg-line" onClick={() => open(role)}>
          Open panel
        </button>
        <label className="flex items-center gap-1.5">
          Rank
          <select
            className="rounded-md bg-raised px-1 py-1 text-ink"
            value={role}
            onChange={(event) => {
              const next = roleNames.find((name) => name === event.target.value) ?? 'God';
              setRole(next);
              open(next);
            }}
          >
            {roleNames.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
