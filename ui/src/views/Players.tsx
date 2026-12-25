import { DataTable } from '../components/ui/DataTable';
import { SearchInput, Segmented } from '../components/ui/controls';
import { Loaded } from '../components/ui/feedback';
import { ViewBar } from '../components/ViewBar';
import { matches, useRemembered } from '../lib';
import { useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';

const REFRESH_MS = 30_000;

const filters = [
  { value: 'all', label: 'Show all' },
  { value: 'loggedIn', label: 'Logged in' },
] as const;

export function Players() {
  const { go, session } = useAdmin();
  const query = useNuiQuery('getPlayers', null, REFRESH_MS);
  const [search, setSearch] = useRemembered('players.search', '');
  const [filter, setFilter] = useRemembered<'all' | 'loggedIn'>('players.filter', 'all');

  const rows =
    query.status === 'ready'
      ? query.data.filter(
          ({ accountId, source, name, character }) =>
            (filter === 'all' || character) && matches(search, accountId, source, name, character?.name, character?.stateId),
        )
      : [];

  return (
    <>
      <ViewBar title="Players" count={rows.length}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, account or server ID" />
        <Segmented label="Which players" value={filter} options={filters} onChange={setFilter} />
      </ViewBar>
      <Loaded query={query}>
        {() => (
          <DataTable
            label="Players"
            rows={rows}
            rowKey={(player) => player.source}
            onRowClick={(player) => go({ view: 'player', source: player.source })}
            empty={search ? `No player matches "${search}"` : 'Nobody is online.'}
            columns={[
              { header: 'Server ID', width: '16%', mono: true, sort: (player) => player.source, cell: (player) => <span className="text-ink">{player.source}</span> },
              {
                header: 'Player',
                width: '32%',
                sort: (player) => player.name,
                cell: (player) => (
                  <span className="font-medium">
                    {player.name}
                    {player.source === session.staff.source && <span className="ml-2 font-normal text-mute">You</span>}
                  </span>
                ),
              },
              {
                header: 'Character',
                width: '36%',
                sort: (player) => player.character?.name ?? '~',
                cell: (player) => player.character?.name ?? <span className="text-mute">Choosing a character</span>,
              },
              { header: 'Account ID', width: '16%', mono: true, sort: (player) => player.accountId, cell: (player) => player.accountId },
            ]}
          />
        )}
      </Loaded>
    </>
  );
}
