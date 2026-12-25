import { DataTable } from '../components/ui/DataTable';
import { Badge, SearchInput } from '../components/ui/controls';
import { Loaded } from '../components/ui/feedback';
import { ViewBar } from '../components/ViewBar';
import { matches, useRemembered } from '../lib';
import { useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';
import type { VehicleSummary } from '../types';

export function Vehicles() {
  const { go } = useAdmin();
  const query = useNuiQuery('getVehicles', null);
  const [search, setSearch] = useRemembered('vehicles.search', '');
  const all = query.status === 'ready' ? query.data : [];
  const rows = all.filter(({ owner, make, model, vin, plate }) => matches(search, owner, `${make} ${model}`, vin, plate));
  const hasVins = all.some((vehicle) => vehicle.vin);

  return (
    <>
      <ViewBar title="Vehicles" count={rows.length}>
        <SearchInput value={search} onChange={setSearch} placeholder={`Search owner, model${hasVins ? ', VIN' : ''} or plate`} />
      </ViewBar>
      <Loaded query={query}>
        {() => (
          <DataTable
            label="Vehicles"
            rows={rows}
            rowKey={(vehicle) => vehicle.netId}
            onRowClick={(vehicle) => go({ view: 'vehicle', netId: vehicle.netId })}
            empty={search ? `No vehicle matches "${search}"` : 'No owned vehicles are out right now.'}
            columns={[
              { header: 'Plate', width: '18%', mono: true, sort: (vehicle) => vehicle.plate, cell: (vehicle) => <span className="font-semibold text-ink">{vehicle.plate}</span> },
              { header: 'Make and model', width: '32%', sort: (vehicle) => `${vehicle.make} ${vehicle.model}`, cell: (vehicle) => <span className="font-medium">{`${vehicle.make} ${vehicle.model}`}</span> },
              ...(hasVins ? [{ header: 'VIN', width: '30%', mono: true, sort: (vehicle: VehicleSummary) => vehicle.vin ?? '', cell: (vehicle: VehicleSummary) => vehicle.vin }] : []),
              {
                header: 'Owner',
                width: '20%',
                sort: (vehicle) => vehicle.owner,
                cell: (vehicle) => (vehicle.ownerType === 'job' ? <Badge>{vehicle.owner}</Badge> : <span className="font-mono text-soft">{vehicle.owner}</span>),
              },
            ]}
          />
        )}
      </Loaded>
    </>
  );
}
