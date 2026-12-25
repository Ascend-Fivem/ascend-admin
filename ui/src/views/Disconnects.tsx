import { DataTable } from '../components/ui/DataTable';
import { Badge, SearchInput } from '../components/ui/controls';
import { Loaded } from '../components/ui/feedback';
import { ViewBar } from '../components/ViewBar';
import { matches, timeAgo, useRemembered } from '../lib';
import { useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';

const REFRESH_MS = 30_000;

export function Disconnects() {
  const { go } = useAdmin();
  const query = useNuiQuery('getDisconnects', null, REFRESH_MS);
  const [search, setSearch] = useRemembered('disconnects.search', '');
  const rows =
    query.status === 'ready' ? query.data.filter(({ accountId, name, character, reason }) => matches(search, accountId, name, character?.name, character?.stateId, reason)) : [];

  return (
    <>
      <ViewBar title="Disconnected" count={rows.length}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, state ID or reason" />
      </ViewBar>
      <Loaded query={query}>
        {() => (
          <DataTable
            label="Disconnected players"
            rows={rows}
            rowKey={(entry) => entry.id}
            canClick={(entry) => entry.source != null}
            onRowClick={(entry) => entry.source != null && go({ view: 'player', source: entry.source })}
            empty={search ? `Nothing matches "${search}"` : 'Nobody has left since the server started.'}
            columns={[
              { header: 'Account ID', width: '12%', mono: true, sort: (entry) => entry.accountId, cell: (entry) => entry.accountId },
              { header: 'Player', width: '18%', sort: (entry) => entry.name, cell: (entry) => <span className="font-medium">{entry.name}</span> },
              {
                header: 'Character',
                width: '20%',
                sort: (entry) => entry.character?.name ?? '~',
                cell: ({ character }) =>
                  character ? (
                    <TwoLines top={character.name} bottom={character.stateId} mono />
                  ) : (
                    <span className="text-mute">Never picked one</span>
                  ),
              },
              { header: 'Reason', width: '19%', sort: (entry) => entry.reason, cell: (entry) => <span className="text-soft">{entry.reason}</span> },
              {
                header: 'Status',
                width: '15%',
                sort: (entry) => (entry.source == null ? 0 : 1),
                cell: (entry) => <ConnectionBadge back={entry.source != null} />,
              },
              {
                header: 'Left',
                width: '16%',
                sort: (entry) => -entry.time,
                cell: (entry) => (
                  <TwoLines top={timeAgo(entry.time)} bottom={entry.reconnects === 0 ? 'Has not come back' : `Came back ${entry.reconnects} ${entry.reconnects === 1 ? 'time' : 'times'}`} />
                ),
              },
            ]}
          />
        )}
      </Loaded>
    </>
  );
}

/** `back` is true when they are online again. */
export function ConnectionBadge({ back }: { back: boolean }) {
  return (
    <Badge look={back ? 'good' : 'accent'} dot>
      {back ? 'Reconnected' : 'Disconnected'}
    </Badge>
  );
}

function TwoLines({ top, bottom, mono }: { top: string; bottom: string; mono?: boolean }) {
  return (
    <span className="block leading-tight">
      <span className="block truncate">{top}</span>
      <span className={mono ? 'block truncate font-mono text-label text-mute' : 'block truncate text-label text-mute'}>{bottom}</span>
    </span>
  );
}
