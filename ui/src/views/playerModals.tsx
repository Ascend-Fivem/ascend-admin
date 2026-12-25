import { useState } from 'react';
import { Select } from '../components/ui/controls';
import { Loaded } from '../components/ui/feedback';
import { FormField, Modal, PickList } from '../components/ui/Modal';
import { fetchNui } from '../nui/fetchNui';
import { useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';

const HOUR = 3600;
const DAY = 24 * HOUR;

/** The same lengths as the old menu. null is permanent. */
const banLengths: { label: string; seconds: number | null }[] = [
  { label: '1 hour', seconds: HOUR },
  { label: '6 hours', seconds: 6 * HOUR },
  { label: '12 hours', seconds: 12 * HOUR },
  { label: '1 day', seconds: DAY },
  { label: '3 days', seconds: 3 * DAY },
  { label: '1 week', seconds: 7 * DAY },
  { label: '1 month', seconds: 31 * DAY },
  { label: '3 months', seconds: 93 * DAY },
  { label: '6 months', seconds: 186 * DAY },
  { label: '1 year', seconds: 372 * DAY },
  { label: 'Permanent', seconds: null },
];

interface Target {
  source: number;
  name: string;
}

interface ModalProps {
  target: Target;
  onClose: () => void;
  onDone: () => void;
}

function Reason({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <FormField label="Reason" hint="The player sees this.">
      <textarea autoFocus rows={3} maxLength={250} className="control h-auto resize-none py-2" value={value} onChange={(event) => onChange(event.target.value)} />
    </FormField>
  );
}

export function KickModal({ target, onClose, onDone }: ModalProps) {
  const { notify } = useAdmin();
  const [reason, setReason] = useState('');
  return (
    <Modal
      title={`Kick ${target.name}`}
      submitLabel="Kick player"
      danger
      ready={reason.trim() !== ''}
      onClose={onClose}
      onSubmit={async () => {
        await fetchNui('kickPlayer', { source: target.source, reason: reason.trim() });
        notify(`Kicked ${target.name}`);
        onDone();
      }}
    >
      <Reason value={reason} onChange={setReason} />
    </Modal>
  );
}

export function BanModal({ target, onClose, onDone }: ModalProps) {
  const { notify } = useAdmin();
  const [reason, setReason] = useState('');
  const [length, setLength] = useState(3);
  const chosen = banLengths[length];
  return (
    <Modal
      title={`Ban ${target.name}`}
      submitLabel="Ban player"
      danger
      ready={reason.trim() !== '' && chosen !== undefined}
      onClose={onClose}
      onSubmit={async () => {
        if (!chosen) return;
        await fetchNui('banPlayer', { source: target.source, reason: reason.trim(), seconds: chosen.seconds });
        notify(`Banned ${target.name}: ${chosen.label.toLowerCase()}`);
        onDone();
      }}
    >
      <Reason value={reason} onChange={setReason} />
      <FormField label="Length">
        <Select value={length} onChange={(event) => setLength(event.target.selectedIndex)}>
          {banLengths.map(({ label }, index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
        </Select>
      </FormField>
    </Modal>
  );
}

/** Leave out `target` to choose the player here, or `item` to choose the item here. */
export function GiveItemModal({ target, item: givenItem, onClose }: { target?: Target; item?: { name: string; label: string }; onClose: () => void }) {
  const { notify, session } = useAdmin();
  const items = useNuiQuery('getItems', null);
  const players = useNuiQuery('getPlayers', null);
  const [item, setItem] = useState(givenItem?.name ?? null);
  const [source, setSource] = useState(target?.source ?? session.staff.source);
  const [count, setCount] = useState('1');
  const amount = Number(count);

  return (
    <Modal
      title={givenItem ? `Give ${givenItem.label}` : `Give an item to ${target?.name}`}
      submitLabel="Give item"
      ready={item !== null && Number.isInteger(amount) && amount > 0}
      onClose={onClose}
      onSubmit={async () => {
        if (item === null) return;
        await fetchNui('giveItem', { source, item, count: amount });
        notify(`Gave ${amount} × ${item}`);
      }}
    >
      {!givenItem && (
        <Loaded query={items}>
          {(list) => <PickList label="Item" value={item} onChange={setItem} options={list.map(({ name, label }) => ({ value: name, label, detail: name }))} />}
        </Loaded>
      )}
      {!target && (
        <Loaded query={players}>
          {(list) => (
            <PickList
              label="Player"
              value={String(source)}
              onChange={(value) => setSource(Number(value))}
              options={list
                .filter((player) => player.character)
                .map((player) => ({ value: String(player.source), label: player.source === session.staff.source ? `${player.name} (you)` : player.name, detail: `ID ${player.source}` }))}
            />
          )}
        </Loaded>
      )}
      <FormField label="Amount">
        <input type="number" min={1} step={1} className="control font-mono" value={count} onChange={(event) => setCount(event.target.value)} />
      </FormField>
    </Modal>
  );
}

export function SetJobModal({ target, onClose, onDone }: ModalProps) {
  const { notify } = useAdmin();
  const jobs = useNuiQuery('getJobs', null);
  const [key, setKey] = useState<string | null>(null);
  const [level, setLevel] = useState<number | null>(null);
  const job = jobs.status === 'ready' ? jobs.data.find((entry) => entry.key === key) : undefined;

  return (
    <Modal
      title={`Set a job for ${target.name}`}
      submitLabel="Set job"
      ready={job !== undefined && level !== null}
      onClose={onClose}
      onSubmit={async () => {
        if (!job || level === null) return;
        await fetchNui('setJob', { source: target.source, job: job.key, gradeLevel: level });
        notify(`${target.name} is now ${job.label}, ${job.grades.find((grade) => grade.level === level)?.name}`);
        onDone();
      }}
    >
      <Loaded query={jobs}>
        {(list) => (
          <PickList
            label="Job or faction"
            value={key}
            onChange={(next) => {
              setKey(next);
              setLevel(null);
            }}
            options={list.map((entry) => ({ value: entry.key, label: entry.label, detail: entry.key }))}
          />
        )}
      </Loaded>
      {job && (
        <PickList
          key={job.key}
          label="Grade"
          value={level === null ? null : String(level)}
          onChange={(next) => setLevel(Number(next))}
          options={job.grades.map((grade) => ({ value: String(grade.level), label: grade.name, detail: String(grade.level) }))}
        />
      )}
    </Modal>
  );
}
