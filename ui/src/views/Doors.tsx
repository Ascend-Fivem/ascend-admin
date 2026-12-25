import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '../components/ui/DataTable';
import { Badge, Button, IconButton, SearchInput, Select } from '../components/ui/controls';
import { Loaded } from '../components/ui/feedback';
import { Modal } from '../components/ui/Modal';
import { ViewBar } from '../components/ViewBar';
import { matches, useRemembered } from '../lib';
import { fetchNui } from '../nui/fetchNui';
import { useNuiQuery } from '../nui/useNui';
import { useAdmin } from '../state';
import type { Door } from '../types';
import { DoorModal, typeLabels } from './DoorModal';

type OpenModal = { kind: 'add' } | { kind: 'edit' | 'delete'; door: Door } | null;

export function Doors() {
  const { can, run, notify } = useAdmin();
  const query = useNuiQuery('getDoors', null);
  const [search, setSearch] = useRemembered('doors.search', '');
  const [category, setCategory] = useRemembered('doors.category', '');
  const [modal, setModal] = useState<OpenModal>(null);

  const all = query.status === 'ready' ? query.data : [];
  const categories = [...new Set(all.map((door) => door.category))].sort();
  const rows = all.filter((door) => (category === '' || door.category === category) && matches(search, door.label, door.identifier));
  const allowed = can('doors');

  return (
    <>
      <ViewBar title="Doors" count={rows.length}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search label or identifier" />
        <Select aria-label="Category" className="!w-40 shrink-0 capitalize" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">All categories</option>
          {categories.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </Select>
        <Button look="primary" icon={Plus} disabled={!allowed} onClick={() => setModal({ kind: 'add' })}>
          Add door
        </Button>
      </ViewBar>
      <Loaded query={query}>
        {() => (
          <DataTable
            label="Doors"
            rows={rows}
            rowKey={(door) => door.id}
            empty={search || category ? 'No door matches that.' : 'No doors yet. Add the first one.'}
            columns={[
              {
                header: 'Label',
                width: '34%',
                sort: (door) => door.label,
                cell: (door) => (
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-medium">{door.label}</span>
                    {door.leaves.length === 2 && <Badge>DOUBLE</Badge>}
                    {door.keyfob && <Badge look="accent">KEYFOB</Badge>}
                  </span>
                ),
              },
              { header: 'Identifier', width: '24%', mono: true, sort: (door) => door.identifier, cell: (door) => door.identifier },
              { header: 'Category', width: '14%', sort: (door) => door.category, cell: (door) => <span className="capitalize text-soft">{door.category}</span> },
              { header: 'Type', width: '12%', sort: (door) => door.type, cell: (door) => <span className="text-soft">{typeLabels[door.type]}</span> },
              {
                header: 'Actions',
                width: '16%',
                cell: (door) => (
                  <span className="-ml-2 flex">
                    <IconButton icon={MapPin} label={`Teleport to ${door.label}`} disabled={!can('goto')} onClick={() => run('teleportToDoor', { id: door.id }, `Teleported to ${door.label}`)} />
                    <IconButton icon={Pencil} label={`Edit ${door.label}`} disabled={!allowed} onClick={() => setModal({ kind: 'edit', door })} />
                    <IconButton icon={Trash2} label={`Delete ${door.label}`} danger disabled={!allowed} onClick={() => setModal({ kind: 'delete', door })} />
                  </span>
                ),
              },
            ]}
          />
        )}
      </Loaded>

      {modal?.kind === 'add' && <DoorModal categories={categories} onClose={() => setModal(null)} onDone={query.refresh} />}
      {modal?.kind === 'edit' && <DoorModal door={modal.door} categories={categories} onClose={() => setModal(null)} onDone={query.refresh} />}
      {modal?.kind === 'delete' && (
        <Modal
          title={`Delete ${modal.door.label}?`}
          submitLabel="Delete door"
          danger
          onClose={() => setModal(null)}
          onSubmit={async () => {
            await fetchNui('deleteDoor', { id: modal.door.id });
            notify(`Deleted ${modal.door.label}`);
            query.refresh();
          }}
        >
          <p className="text-soft">The door stays in the world but can no longer be locked. Scripts that use this identifier will stop working.</p>
          <p className="select-text font-mono text-soft">{modal.door.identifier}</p>
        </Modal>
      )}
    </>
  );
}
