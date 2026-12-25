import { ArrowDownToLine, Ban, Briefcase, Eye, Gift, HeartPulse, LogOut, MapPin, Navigation, Trash2, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Fact, Segmented } from '../components/ui/controls';
import { Empty, Loaded } from '../components/ui/feedback';
import { Modal } from '../components/ui/Modal';
import { Panel, SideCard } from '../components/ui/Panel';
import { DetailBar } from '../components/ViewBar';
import { duration, vector3 } from '../lib';
import { fetchNui } from '../nui/fetchNui';
import { useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';
import type { Permission, PlayerAction, PlayerDetail, PlayerJob } from '../types';
import { BanModal, GiveItemModal, KickModal, SetJobModal } from './playerModals';

const quickActions: { action: PlayerAction; label: string; icon: LucideIcon; needs: Permission; done: (name: string) => string; onSelf?: boolean; anyone?: boolean }[] = [
  { action: 'goto', label: 'Goto', icon: Navigation, needs: 'goto', done: (name) => `Teleported to ${name}` },
  { action: 'bring', label: 'Bring', icon: ArrowDownToLine, needs: 'bring', done: (name) => `Brought ${name} to you` },
  { action: 'spectate', label: 'Spectate', icon: Eye, needs: 'spectate', done: (name) => `Spectating ${name}`, anyone: true },
  { action: 'marker', label: 'GPS marker', icon: MapPin, needs: 'goto', done: (name) => `Marked ${name} on your map` },
  { action: 'heal', label: 'Heal', icon: HeartPulse, needs: 'heal', done: (name) => `Healed ${name}`, onSelf: true },
];

type Tab = 'info' | 'jobs';
type OpenModal = 'kick' | 'ban' | 'item' | 'job' | PlayerJob | null;

export function Player({ source }: { source: number }) {
  const { go } = useAdmin();
  const query = useNuiQuery('getPlayer', { source });

  return (
    <>
      <DetailBar back={{ label: 'All players', onClick: () => go({ view: 'players' }) }} onRefresh={query.refresh} />
      <Loaded query={query}>
        {(player) =>
          player ? (
            <Detail player={player} refresh={query.refresh} />
          ) : (
            <Empty title="That player has left the server.">
              <Button onClick={() => go({ view: 'disconnects' })}>See who disconnected</Button>
            </Empty>
          )
        }
      </Loaded>
    </>
  );
}

function Detail({ player, refresh }: { player: PlayerDetail; refresh: () => void }) {
  const { session, can, run, go, notify } = useAdmin();
  const [modal, setModal] = useState<OpenModal>(null);
  const [tab, setTab] = useState<Tab>('info');
  const { source, name, character } = player;
  const jobs = character?.jobs ?? [];
  const self = source === session.staff.source;
  const closeModal = () => setModal(null);
  const target = { source, name };

  return (
    <div className="flex min-h-0 flex-1 gap-3">
      <SideCard>
        <div>
          <h1 className="truncate text-lg font-semibold">{name}</h1>
          <p className="truncate text-soft">{character?.name ?? 'Still choosing a character'}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Badge>
              <span className="font-mono">ID {source}</span>
            </Badge>
            {self && <Badge>You</Badge>}
            {player.staffGroup && <Badge look="accent">{player.staffGroup}</Badge>}
            {jobs.some((job) => job.onDuty) && (
              <Badge look="good" dot>
                On duty
              </Badge>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {quickActions.map(({ action, label, icon, needs, done, onSelf, anyone }) => (
            <Button
              key={action}
              icon={icon}
              className="!justify-start"
              disabled={!can(needs) || (self && !onSelf) || (!character && !anyone)}
              onClick={() => run('playerAction', { source, action }, done(name))}
            >
              {label}
            </Button>
          ))}
          <Button icon={Gift} className="!justify-start" disabled={!can('giveItem') || !character} onClick={() => setModal('item')}>
            Give item
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-line pt-4">
          <Button look="danger" icon={LogOut} disabled={!can('kick') || self} onClick={() => setModal('kick')}>
            Kick
          </Button>
          <Button look="danger" icon={Ban} disabled={!can('ban') || self} onClick={() => setModal('ban')}>
            Ban
          </Button>
        </div>
      </SideCard>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex shrink-0 items-center justify-between">
          <Segmented
            label="What to show"
            value={tab}
            options={[
              { value: 'info', label: 'Info' },
              { value: 'jobs', label: `Jobs (${jobs.length})` },
            ]}
            onChange={setTab}
          />
          {tab === 'jobs' && (
            <Button look="primary" icon={Briefcase} disabled={!can('setJob') || !character} onClick={() => setModal('job')}>
              Set job
            </Button>
          )}
        </div>
        <div className="scroll-page flex flex-col gap-3">
          {tab === 'info' ? <Info player={player} /> : <Jobs jobs={jobs} canRemove={can('setJob')} onRemove={setModal} />}
        </div>
      </div>

      {modal === 'kick' && <KickModal target={target} onClose={closeModal} onDone={() => go({ view: 'players' })} />}
      {modal === 'ban' && <BanModal target={target} onClose={closeModal} onDone={() => go({ view: 'players' })} />}
      {modal === 'item' && <GiveItemModal target={target} onClose={closeModal} />}
      {modal === 'job' && <SetJobModal target={target} onClose={closeModal} onDone={refresh} />}
      {modal !== null && typeof modal === 'object' && (
        <Modal
          title={`Remove ${name} from ${modal.label}?`}
          submitLabel="Remove job"
          danger
          onClose={closeModal}
          onSubmit={async () => {
            await fetchNui('removeJob', { source, job: modal.key });
            notify(`Removed ${name} from ${modal.label}`);
            refresh();
          }}
        >
          <p className="text-soft">
            They lose the {modal.grade} grade{modal.onDuty ? ' and are taken off duty' : ''}.
          </p>
        </Modal>
      )}
    </div>
  );
}

function Info({ player: { accountId, staffGroup, identifier, character } }: { player: PlayerDetail }) {
  return (
    <>
      <Panel title="Character" className="shrink-0">
        {character ? (
          <dl>
            <Fact label="Name">{character.name}</Fact>
            <Fact label="State ID" mono copy={character.stateId}>
              {character.stateId}
            </Fact>
            <Fact label="Date of birth" mono>
              {character.dob}
            </Fact>
            <Fact label="Phone" mono>
              {character.phone}
            </Fact>
            <Fact label="Coordinates" mono copy={vector3(character.coords)}>
              {vector3(character.coords)}
            </Fact>
          </dl>
        ) : (
          <p className="text-mute">They have not picked one yet.</p>
        )}
      </Panel>
      <Panel title="Account" className="shrink-0">
        <dl>
          <Fact label="Account ID" mono copy={String(accountId)}>
            {accountId}
          </Fact>
          <Fact label="Identifier" mono copy={identifier}>
            {identifier}
          </Fact>
          <Fact label="Staff group">{staffGroup ?? <span className="text-mute">None</span>}</Fact>
        </dl>
      </Panel>
    </>
  );
}

function Jobs({ jobs, canRemove, onRemove }: { jobs: PlayerJob[]; canRemove: boolean; onRemove: (job: PlayerJob) => void }) {
  if (jobs.length === 0) return <Empty title="No jobs yet." />;

  return (
    <>
      {jobs.map((job) => (
        <div key={job.key} className="flex shrink-0 items-center gap-4 rounded-xl border border-line bg-card px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 font-medium">
              <span className="truncate">{job.label}</span>
              {job.onDuty ? (
                <Badge look="good" dot>
                  On duty
                </Badge>
              ) : (
                <Badge>{job.onDuty == null ? 'Faction' : 'Off duty'}</Badge>
              )}
            </p>
            <p className="text-mute">
              {job.grade} <span className="font-mono">(grade {job.gradeLevel})</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-label text-mute">{job.onDuty == null ? 'Time played' : 'Time on duty'}</p>
            <p className="font-mono">{duration(job.minutes)}</p>
          </div>
          <Button icon={Trash2} look="danger" disabled={!canRemove} onClick={() => onRemove(job)}>
            Remove
          </Button>
        </div>
      ))}
    </>
  );
}
