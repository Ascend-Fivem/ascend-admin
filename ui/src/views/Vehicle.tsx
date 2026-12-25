import { Bell, Bomb, Cog, Fuel, RefreshCw, Sparkles, Wrench, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Fact, Meter } from '../components/ui/controls';
import { Empty, Loaded } from '../components/ui/feedback';
import { Modal } from '../components/ui/Modal';
import { Panel, SideCard } from '../components/ui/Panel';
import { DetailBar } from '../components/ViewBar';
import { money, vector3 } from '../lib';
import { fetchNui } from '../nui/fetchNui';
import { useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';
import type { VehicleAction, VehicleDetail, VehiclePart } from '../types';

/** What has its own repair button, next to its health. */
const repairs: { of: 'fuel' | 'engine' | 'body'; label: string; action: VehicleAction; button: string; icon: LucideIcon; done: string }[] = [
  { of: 'fuel', label: 'Fuel', action: 'fuel', button: 'Fill tank', icon: Fuel, done: 'Tank filled' },
  { of: 'engine', label: 'Engine', action: 'repairEngine', button: 'Fix engine', icon: Cog, done: 'Engine repaired' },
  { of: 'body', label: 'Body', action: 'repair', button: 'Fix body', icon: Wrench, done: 'Body repaired' },
];

const partLabels: Record<VehiclePart, string> = {
  axle: 'Axle',
  radiator: 'Radiator',
  transmission: 'Transmission',
  fuelInjectors: 'Fuel injectors',
  brakes: 'Brakes',
  clutch: 'Clutch',
  electronics: 'Electronics',
};
const parts = Object.keys(partLabels) as VehiclePart[];

export function Vehicle({ netId }: { netId: number | null }) {
  const { go } = useAdmin();
  const query = useNuiQuery('getVehicle', { netId });

  return (
    <>
      {netId === null ? (
        <DetailBar note="The vehicle you are in, or the one you are looking at" onRefresh={query.refresh} />
      ) : (
        <DetailBar back={{ label: 'All vehicles', onClick: () => go({ view: 'vehicles' }) }} onRefresh={query.refresh} />
      )}
      <Loaded query={query}>
        {(data) =>
          data ? (
            <Inspector vehicle={data} refresh={query.refresh} />
          ) : (
            <Empty title={netId === null ? 'Get in a vehicle or look at one, then refresh.' : 'That vehicle is no longer in the world.'}>
              <div className="flex gap-2">
                <Button icon={RefreshCw} onClick={query.refresh}>
                  Refresh
                </Button>
                <Button onClick={() => go({ view: 'vehicles' })}>See all vehicles</Button>
              </div>
            </Empty>
          )
        }
      </Loaded>
    </>
  );
}

function Inspector({ vehicle, refresh }: { vehicle: VehicleDetail; refresh: () => void }) {
  const { can, run, notify } = useAdmin();
  const [exploding, setExploding] = useState(false);
  const { netId } = vehicle;
  const allowed = can('vehicles');
  const tracked = parts.filter((part) => vehicle.parts[part] !== undefined);

  const act = async (action: VehicleAction, done: string) => {
    if (await run('vehicleAction', { netId, action }, done)) refresh();
  };

  return (
    <div className="flex min-h-0 flex-1 gap-3">
      <SideCard>
        <div>
          <p className="mb-4 select-text rounded-lg border-2 border-edge bg-ink py-2 text-center font-mono text-2xl font-bold tracking-widest text-canvas">{vehicle.plate}</p>
          <h1 className="truncate text-lg font-semibold">{`${vehicle.make} ${vehicle.model}`}</h1>
          <p className="truncate text-soft">
            Owner <span className="font-mono text-ink">{vehicle.owner}</span>
          </p>
          {vehicle.seat && (
            <div className="mt-2.5">
              <Badge look="good">You are in it: {vehicle.seat}</Badge>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button icon={Sparkles} disabled={!allowed} onClick={() => act('customs', 'Opened customs')}>
            Customs
          </Button>
          <Button icon={Bell} disabled={!allowed} onClick={() => act('alarm', 'Alarm set off')}>
            Alarm
          </Button>
        </div>

        <div className="border-t border-line pt-4">
          <Button look="danger" icon={Bomb} className="w-full" disabled={!can('explode')} onClick={() => setExploding(true)}>
            Explode
          </Button>
        </div>
      </SideCard>

      <div className="scroll-page flex min-w-0 flex-col gap-3">
        <Panel
          title="Condition"
          className="shrink-0"
          side={
            <Button look="primary" icon={Wrench} className="my-2" disabled={!allowed} onClick={() => act('repairFull', 'Vehicle and every part repaired')}>
              Fix everything
            </Button>
          }
        >
          {repairs.map(({ of, label, action, button, icon, done }) => {
            const health = vehicle[of];
            return (
              <div key={of} className="flex items-center gap-5 border-b border-line py-1.5 last:border-0">
                <div className="flex-1">{health == null ? <p className="text-mute">{label} has not been measured yet</p> : <Meter label={label} value={health} />}</div>
                <Button icon={icon} className="w-32 !justify-start" disabled={!allowed} onClick={() => act(action, done)}>
                  {button}
                </Button>
              </div>
            );
          })}
          {tracked.length > 0 && (
            <div className="grid grid-cols-2 gap-x-6 pt-2">
              {tracked.map((part) => (
                <Meter key={part} label={partLabels[part]} value={vehicle.parts[part] ?? 0} />
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Details" className="shrink-0">
          <dl>
            <Fact label="Coordinates" mono copy={vector3(vehicle.coords)}>
              {vector3(vehicle.coords)}
            </Fact>
            <Fact label="Heading" mono>
              {vehicle.heading.toFixed(1)}°
            </Fact>
            <Fact label="Value" mono>
              {money.format(vehicle.value)}
            </Fact>
            {vehicle.vin && (
              <Fact label="VIN" mono copy={vehicle.vin}>
                {vehicle.vin}
              </Fact>
            )}
            <Fact label="Model hash" mono copy={String(vehicle.modelHash)}>
              {vehicle.modelHash}
            </Fact>
          </dl>
        </Panel>
      </div>

      {exploding && (
        <Modal
          title={`Blow up ${vehicle.make} ${vehicle.model}?`}
          submitLabel="Explode"
          danger
          onClose={() => setExploding(false)}
          onSubmit={async () => {
            await fetchNui('vehicleAction', { netId, action: 'explode' });
            notify(`${vehicle.plate} blew up`);
            refresh();
          }}
        >
          <p className="text-soft">Anyone inside or standing close can be killed.{vehicle.seat && ' You are in it right now.'}</p>
        </Modal>
      )}
    </div>
  );
}
