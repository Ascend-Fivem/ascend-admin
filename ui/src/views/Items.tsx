import { Crosshair, Gift, Package } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '../components/ui/DataTable';
import { Badge, Button, SearchInput } from '../components/ui/controls';
import { Loaded } from '../components/ui/feedback';
import { ViewBar } from '../components/ViewBar';
import { matches, useRemembered } from '../lib';
import { useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';
import type { Item } from '../types';
import { GiveItemModal } from './playerModals';

export function Items() {
  const { can } = useAdmin();
  const query = useNuiQuery('getItems', null);
  const [search, setSearch] = useRemembered('items.search', '');
  const [giving, setGiving] = useState<Item | null>(null);
  const rows = query.status === 'ready' ? query.data.filter(({ label, name, type }) => matches(search, label, name, type)) : [];

  return (
    <>
      <ViewBar title="Items" count={rows.length}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search label or spawn name" />
      </ViewBar>
      <Loaded query={query}>
        {() => (
          <DataTable
            label="Items"
            rows={rows}
            rowKey={(item) => item.name}
            empty={`No item matches "${search}"`}
            columns={[
              {
                header: 'Label',
                width: '38%',
                sort: (item) => item.label,
                cell: (item) => {
                  const Icon = item.type === 'weapon' ? Crosshair : Package;
                  return (
                    <span className="flex items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-raised text-mute">
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="truncate font-medium">{item.label}</span>
                    </span>
                  );
                },
              },
              { header: 'Spawn name', width: '30%', mono: true, sort: (item) => item.name, cell: (item) => item.name },
              { header: 'Type', width: '16%', sort: (item) => item.type, cell: (item) => <Badge look={item.type === 'weapon' ? 'accent' : 'plain'}>{item.type === 'weapon' ? 'Weapon' : 'Item'}</Badge> },
              {
                header: 'Give',
                width: '16%',
                cell: (item) => (
                  <Button icon={Gift} disabled={!can('giveItem')} aria-label={`Give ${item.label}`} className="h-8 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 disabled:group-hover:opacity-40" onClick={() => setGiving(item)}>
                    Give
                  </Button>
                ),
              },
            ]}
          />
        )}
      </Loaded>
      {giving && <GiveItemModal item={giving} onClose={() => setGiving(null)} />}
    </>
  );
}
