import { cx, timeAgo } from '../lib';
import type { Alert } from '../types';

const marks: Record<Alert['kind'], string> = { disconnect: 'bg-accent-bright', report: 'bg-good', warning: 'bg-warn' };

export function AlertList({ alerts, empty }: { alerts: Alert[]; empty: string }) {
  if (alerts.length === 0) return <p className="px-2.5 py-2 text-mute">{empty}</p>;

  return (
    <ul>
      {alerts.map((alert) => (
        <li key={alert.id} className="flex gap-2.5 rounded-lg px-2.5 py-2">
          <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', marks[alert.kind])} />
          <div className="min-w-0 flex-1">
            <p className="flex justify-between gap-2 font-medium">
              <span className="truncate">{alert.title}</span>
              <span className="shrink-0 text-label font-normal text-mute">{timeAgo(alert.time)}</span>
            </p>
            <p className="break-words text-mute">{alert.detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
