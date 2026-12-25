import { Crosshair, X } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton, Select } from '../components/ui/controls';
import { ErrorNote, Loaded } from '../components/ui/feedback';
import { Checkbox, FormField, Modal } from '../components/ui/Modal';
import { vector3 } from '../lib';
import { fetchNui } from '../nui/fetchNui';
import { errorText, useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';
import type { Door, DoorAccess, DoorLeaves, DoorType, Job, NewDoor } from '../types';

export const typeLabels: Record<DoorType, string> = { door: 'Door', sliding: 'Sliding', garage: 'Garage' };
const types = Object.keys(typeLabels) as DoorType[];

const EVERYONE = '*';

interface DoorModalProps {
  /** Leave out to add a new door. */
  door?: Door;
  categories: string[];
  onClose: () => void;
  onDone: () => void;
}

export function DoorModal({ door, categories, onClose, onDone }: DoorModalProps) {
  const { notify } = useAdmin();
  const [form, setForm] = useState({
    label: door?.label ?? '',
    identifier: door?.identifier ?? '',
    category: door?.category ?? '',
    type: door?.type ?? 'door',
    keyfob: door?.keyfob ?? false,
    locked: door?.locked ?? true,
    distance: String(door?.distance ?? 2),
    access: door?.access ?? [],
  });
  const [double, setDouble] = useState(door?.leaves.length === 2);
  const [picked, setPicked] = useState<DoorLeaves | null>(door?.leaves ?? null);
  const [picking, setPicking] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const change = (part: Partial<typeof form>) => setForm({ ...form, ...part });

  const leaves = picked && (picked.length === 2) === double ? picked : null;
  const badIdentifier = !door && form.identifier !== '' && !/^[a-z0-9_]+$/.test(form.identifier);
  const distance = Number(form.distance);
  const ready = form.label.trim() !== '' && form.identifier !== '' && !badIdentifier && form.category.trim() !== '' && distance > 0 && leaves !== null && !picking;

  const pick = async () => {
    setPicking(true);
    setPickError(null);
    document.body.classList.add('aiming'); // hides the panel, so the world is visible while aiming
    try {
      const chosen = await fetchNui('pickDoor', { double });
      if (chosen) setPicked(chosen);
    } catch (error) {
      setPickError(errorText(error));
    } finally {
      document.body.classList.remove('aiming');
      setPicking(false);
    }
  };

  return (
    <Modal
      title={door ? `Edit ${door.label}` : 'Add a door'}
      submitLabel={door ? 'Save door' : 'Add door'}
      wide
      ready={ready}
      onClose={onClose}
      onSubmit={async () => {
        if (!leaves) return;
        const next: NewDoor = { ...form, label: form.label.trim(), category: form.category.trim().toLowerCase(), distance, leaves };
        if (door) await fetchNui('updateDoor', { ...next, id: door.id });
        else await fetchNui('createDoor', next);
        notify(door ? `Saved ${next.label}` : `Added ${next.label}`);
        onDone();
      }}
    >
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Label" hint="Shown at the door and in this list">
          <input autoFocus maxLength={60} className="control" value={form.label} onChange={(event) => change({ label: event.target.value })} />
        </FormField>
        <FormField label="Identifier" hint={door ? 'Scripts use this, so it cannot change' : badIdentifier ? 'Only small letters, numbers and _' : 'What scripts use, like mrpd_front'}>
          <input
            className="control font-mono disabled:opacity-60"
            spellCheck={false}
            maxLength={50}
            disabled={!!door}
            aria-invalid={badIdentifier}
            value={form.identifier}
            onChange={(event) => change({ identifier: event.target.value })}
          />
        </FormField>
        <FormField label="Category" hint={categories.length > 0 ? `In use: ${categories.join(', ')}` : undefined}>
          <input className="control" maxLength={30} value={form.category} onChange={(event) => change({ category: event.target.value })} />
        </FormField>
        <FormField label="Type">
          <Select
            value={form.type}
            onChange={(event) => {
              const type = types.find((entry) => entry === event.target.value) ?? 'door';
              change({ type });
              if (type === 'garage') setDouble(false); // a garage door is always one piece
            }}
          >
            {types.map((type) => (
              <option key={type} value={type}>
                {typeLabels[type]}
              </option>
            ))}
          </Select>
        </FormField>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {form.type !== 'garage' && <Checkbox label="Double door" checked={double} onChange={setDouble} />}
        <Checkbox label="Opens with a keyfob" checked={form.keyfob} onChange={(keyfob) => change({ keyfob })} />
        <Checkbox label="Locked on restart" checked={form.locked} onChange={(locked) => change({ locked })} />
        <label className="ml-auto flex items-center gap-2 text-soft">
          Use distance
          <input type="number" min={0.5} max={50} step={0.5} className="control !w-20 font-mono" value={form.distance} onChange={(event) => change({ distance: event.target.value })} />
        </label>
      </div>
      <AccessEditor access={form.access} onChange={(access) => change({ access })} />
      <div className="flex items-center gap-4 rounded-lg border border-line bg-card p-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-soft">Door in the world</p>
          {leaves ? (
            leaves.map((leaf, index) => <p key={index} className="truncate font-mono text-mute">{`${leaf.modelHash} at ${vector3(leaf.coords)}`}</p>)
          ) : (
            <p className="text-mute">{double ? 'Pick both halves' : 'Not picked yet'}</p>
          )}
        </div>
        <Button icon={Crosshair} disabled={picking} onClick={pick}>
          {leaves ? 'Pick again' : 'Pick in world'}
        </Button>
      </div>
      {pickError && <ErrorNote>{pickError}</ErrorNote>}
    </Modal>
  );
}

function AccessEditor({ access, onChange }: { access: DoorAccess[]; onChange: (access: DoorAccess[]) => void }) {
  const jobs = useNuiQuery('getJobs', null);
  const everyone = access.some((entry) => entry.group === EVERYONE);

  return (
    <fieldset className="rounded-lg border border-line bg-card p-3">
      <div className="flex items-center justify-between">
        <span className="font-medium text-soft">Who can open it</span>
        <Checkbox label="Everyone" checked={everyone} onChange={(on) => onChange(on ? [{ group: EVERYONE, gradeLevel: 0 }] : [])} />
      </div>
      {!everyone && <Loaded query={jobs}>{(list) => <AccessRows access={access} jobs={list} onChange={onChange} />}</Loaded>}
    </fieldset>
  );
}

function AccessRows({ access, jobs, onChange }: { access: DoorAccess[]; jobs: Job[]; onChange: (access: DoorAccess[]) => void }) {
  return (
    <div className="mt-2 flex flex-col gap-2">
      {access.length === 0 && <p className="text-warn">Nobody can open this door until you add a job or faction.</p>}
      {access.map((entry) => {
        const job = jobs.find(({ key }) => key === entry.group);
        const name = job?.label ?? entry.group;
        return (
          <div key={entry.group} className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate">{name}</span>
            {job && (
              <Select
                aria-label={`Lowest grade for ${name}`}
                className="!w-52"
                value={entry.gradeLevel}
                onChange={(event) => onChange(access.map((other) => (other === entry ? { ...entry, gradeLevel: Number(event.target.value) } : other)))}
              >
                {job.grades.map((grade) => (
                  <option key={grade.level} value={grade.level}>
                    {grade.name}
                    {grade.level < Math.max(...job.grades.map(({ level }) => level)) && ' and up'}
                  </option>
                ))}
              </Select>
            )}
            <IconButton icon={X} label={`Remove ${name}`} danger onClick={() => onChange(access.filter((other) => other !== entry))} />
          </div>
        );
      })}
      <Select aria-label="Add a job or faction" value="" onChange={(event) => onChange([...access, { group: event.target.value, gradeLevel: 0 }])}>
        <option value="" disabled>
          Add a job or faction
        </option>
        {jobs
          .filter(({ key }) => !access.some((entry) => entry.group === key))
          .map(({ key, label }) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
      </Select>
    </div>
  );
}
