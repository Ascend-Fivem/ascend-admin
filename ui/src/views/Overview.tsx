import { RefreshCw } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertList } from '../components/AlertList';
import { Badge, IconButton } from '../components/ui/controls';
import { Empty, Loaded } from '../components/ui/feedback';
import { Panel } from '../components/ui/Panel';
import { ViewBar } from '../components/ViewBar';
import { clockTime, cx, timeAgo } from '../lib';
import { useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';
import type { Disconnect, Overview as OverviewData } from '../types';
import { ConnectionBadge } from './Disconnects';

const REFRESH_MS = 60_000;
const MOST_DISCONNECTS = 20;
const MOST_SLOT_CELLS = 96;

export function Overview() {
  const { alerts, go } = useAdmin();
  const overview = useNuiQuery('getOverview', null, REFRESH_MS);
  const disconnects = useNuiQuery('getDisconnects', null, REFRESH_MS);
  const messages = alerts.filter((alert) => alert.kind !== 'disconnect'); // those are in the list next to it

  return (
    <>
      <ViewBar title="Overview">
        <IconButton
          icon={RefreshCw}
          label="Refresh"
          onClick={() => {
            overview.refresh();
            disconnects.refresh();
          }}
        />
      </ViewBar>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_17rem] gap-3">
        <div className="flex min-h-0 flex-col gap-3">
          <Panel title="Players" className="flex-[3]">
            <Loaded query={overview}>{(data) => <Population {...data} />}</Loaded>
          </Panel>
          <Panel
            title="Recently left"
            className="flex-[2]"
            side={
              <button type="button" className="rounded px-1 text-soft transition-colors hover:text-ink" onClick={() => go({ view: 'disconnects' })}>
                See all
              </button>
            }
          >
            <Loaded query={disconnects}>{(list) => <RecentlyLeft list={list} />}</Loaded>
          </Panel>
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <Panel title="Staff online" className="max-h-[55%] shrink-0">
            <Loaded query={overview}>{(data) => <StaffOnline staff={data.staff} />}</Loaded>
          </Panel>
          <Panel title="Reports and warnings" className="flex-1">
            <div className="-mx-2.5">
              <AlertList alerts={messages} empty="None since you joined." />
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}

function StaffOnline({ staff }: Pick<OverviewData, 'staff'>) {
  const { go, session } = useAdmin();
  return (
    <ul className="-mx-2">
      {staff.map(({ source, name, role }) => (
        <li key={source}>
          <button type="button" onClick={() => go({ view: 'player', source })} className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left transition-colors hover:bg-raised">
            <span className="truncate font-medium">{name}</span>
            {source === session.staff.source && <span className="text-mute">You</span>}
            <span className="ml-auto font-mono text-label text-mute">ID {source}</span>
            <Badge look={role === 'God' ? 'accent' : 'plain'}>{role}</Badge>
          </button>
        </li>
      ))}
    </ul>
  );
}

function RecentlyLeft({ list }: { list: Disconnect[] }) {
  const { go } = useAdmin();
  if (list.length === 0) return <Empty title="Nobody has left yet." />;

  return (
    <ul className="-mx-2">
      {list.slice(0, MOST_DISCONNECTS).map(({ id, name, character, reason, time, source }) => (
        <li key={id}>
          <button
            type="button"
            disabled={source == null}
            onClick={() => source != null && go({ view: 'player', source })}
            className="grid h-10 w-full grid-cols-[minmax(0,3fr)_minmax(0,3fr)_7.5rem_4.5rem] items-center gap-3 rounded-lg px-2 text-left transition-colors enabled:hover:bg-raised"
          >
            <span className="truncate">
              <span className="font-medium">{name}</span> <span className="text-mute">{character?.name}</span>
            </span>
            <span className="truncate text-soft">{reason}</span>
            <span>
              <ConnectionBadge back={source != null} />
            </span>
            <span className="text-right text-mute">{timeAgo(time)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** One cell for every player slot. A very big server shares them out over fewer cells. */
function Slots({ online, capacity }: Pick<OverviewData, 'online' | 'capacity'>) {
  const cells = Math.min(capacity, MOST_SLOT_CELLS);
  const taken = capacity > 0 ? Math.ceil((online / capacity) * cells) : 0;
  return (
    <div role="meter" aria-label="Slots taken" aria-valuenow={online} aria-valuemin={0} aria-valuemax={capacity} className="flex h-3 gap-0.5">
      {Array.from({ length: cells }, (_, index) => (
        <span key={index} className={cx('flex-1 rounded-[2px] transition-colors duration-500', index < taken ? 'bg-accent' : 'bg-raised')} />
      ))}
    </div>
  );
}

function Population({ online, queue, capacity, history }: OverviewData) {
  return (
    <>
      <div className="mb-3 flex shrink-0 items-baseline gap-6">
        <p className="text-soft">
          <span className="font-mono text-3xl font-semibold text-ink">{online}</span> of {capacity} online
        </p>
        <p className="text-soft">
          <span className="font-mono text-ink">{queue}</span> in queue
        </p>
        <Peak history={history} />
      </div>
      <Slots online={online} capacity={capacity} />
      <History history={history} />
    </>
  );
}

function Peak({ history }: Pick<OverviewData, 'history'>) {
  if (history.length < 2) return null;
  const { count, time } = history.reduce((best, point) => (point.count > best.count ? point : best));
  return (
    <p className="ml-auto text-soft">
      Peak <span className="font-mono text-ink">{count}</span> at <span className="font-mono text-ink">{clockTime(time)}</span>
    </p>
  );
}

function History({ history }: Pick<OverviewData, 'history'>) {
  if (history.length < 2) return <Empty title="The graph appears once the server has recorded a few player counts." />;

  const tick = { fill: 'rgb(var(--mute))', fontSize: '0.6875rem', fontFamily: '"JetBrains Mono Variable", monospace' };

  return (
    <figure className="mt-4 flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1" aria-hidden>
        <ResponsiveContainer>
          <AreaChart data={history} margin={{ top: 8, right: 22, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="population" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="rgb(var(--accent))" stopOpacity={0.38} />
                <stop offset="1" stopColor="rgb(var(--accent-muted))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="rgb(var(--line))" />
            <XAxis
              dataKey="time"
              type="number"
              domain={['dataMin', 'dataMax']}
              ticks={hourTicks(history)}
              tickFormatter={clockTime}
              tick={tick}
              tickLine={false}
              axisLine={false}
              interval="equidistantPreserveStart"
              minTickGap={24}
              tickMargin={10}
              height={32}
            />
            <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
            <Tooltip content={ChartTip} cursor={{ stroke: 'rgb(var(--accent-bright))', strokeOpacity: 0.5 }} isAnimationActive={false} />
            <Area
              type="monotone"
              dataKey="count"
              stroke="rgb(var(--accent-bright))"
              strokeWidth={2}
              fill="url(#population)"
              isAnimationActive={false}
              activeDot={{ r: 5, fill: 'rgb(var(--accent-bright))', stroke: 'rgb(var(--card))', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Players over time</caption>
        <tbody>
          {history.map((point) => (
            <tr key={point.time}>
              <th scope="row">{clockTime(point.time)}</th>
              <td>{point.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Times on the whole hour, at most eight. undefined lets the chart choose, for a server that just started. */
function hourTicks(history: OverviewData['history']): number[] | undefined {
  const from = history[0]?.time ?? 0;
  const to = history[history.length - 1]?.time ?? 0;
  const step = Math.max(1, Math.ceil((to - from) / 8 / 3600)) * 3600;

  const ticks: number[] = [];
  for (let time = Math.ceil(from / step) * step; time <= to; time += step) ticks.push(time);
  return ticks.length > 1 ? ticks : undefined;
}

function ChartTip({ active, payload }: { active?: boolean; payload?: { payload?: OverviewData['history'][number] }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-accent-muted bg-raised px-3 py-2 shadow-[0_0_1.25rem_rgb(var(--accent)/0.35)]">
      <p className="font-mono text-label text-soft">{clockTime(point.time)}</p>
      <p>
        <span className="font-mono text-base font-semibold">{point.count}</span> <span className="text-soft">{point.count === 1 ? 'player' : 'players'}</span>
      </p>
    </div>
  );
}
