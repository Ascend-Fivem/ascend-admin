import { DataTable } from '../components/ui/DataTable';
import { Badge, SearchInput } from '../components/ui/controls';
import { Loaded } from '../components/ui/feedback';
import { ViewBar } from '../components/ViewBar';
import { matches, useRemembered } from '../lib';
import { useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';

export function Characters() {
  const { go } = useAdmin();
  const query = useNuiQuery('getCharacters', null);
  const [search, setSearch] = useRemembered('characters.search', '');
  const rows = query.status === 'ready' ? query.data.filter(({ stateId, name, user }) => matches(search, stateId, name, user)) : [];

  return (
    <>
      <ViewBar title="Characters" count={rows.length}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search state ID, character or user" />
      </ViewBar>
      <Loaded query={query}>
        {() => (
          <DataTable
            label="Characters"
            rows={rows}
            rowKey={(character) => character.stateId}
            canClick={(character) => character.source != null}
            onRowClick={(character) => character.source != null && go({ view: 'player', source: character.source })}
            empty={search ? `No character matches "${search}"` : 'No characters have been made yet.'}
            columns={[
              { header: 'State ID', width: '22%', mono: true, sort: (character) => character.stateId, cell: (character) => character.stateId },
              {
                header: 'Character',
                width: '42%',
                sort: (character) => character.name,
                cell: (character) => (
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">{character.name}</span>
                    {character.source != null && (
                      <Badge look="good" dot>
                        Online
                      </Badge>
                    )}
                  </span>
                ),
              },
              { header: 'User', width: '36%', sort: (character) => character.user, cell: (character) => <span className="text-soft">{character.user}</span> },
            ]}
          />
        )}
      </Loaded>
    </>
  );
}
