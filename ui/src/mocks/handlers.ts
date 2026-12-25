import type { NuiEvent, NuiRequest, NuiResponse } from '../nui/events';
import type { DoorPlacement, PlayerDetail, VehicleAction, VehicleDetail } from '../types';
import * as sample from './data';

/** Stands in for the game's Lua in a normal browser. Changes last until the page is reloaded. */

let players = sample.players;
let disconnects = sample.disconnects;
let vehicles = sample.vehicles;
let doors = sample.doors;

function playerOrFail(source: number): PlayerDetail {
  const player = players.find((entry) => entry.source === source);
  if (!player) throw new Error('That player is no longer online.');
  return player;
}

function characterOrFail(source: number) {
  const { character } = playerOrFail(source);
  if (!character) throw new Error('That player has not picked a character yet.');
  return character;
}

function leave(source: number, reason: string) {
  const { accountId, name, character } = playerOrFail(source);
  players = players.filter((entry) => entry.source !== source);
  const id = Math.max(0, ...disconnects.map((entry) => entry.id)) + 1;
  const earlier = disconnects.map((entry) => (entry.source === source ? { ...entry, source: null } : entry));
  disconnects = [{ id, accountId, name, character, reason, time: Date.now() / 1000, reconnects: 0, source: null }, ...earlier];
  window.postMessage({ action: 'spectating', data: { name: null } });
}

function changeVehicle(netId: number, action: VehicleAction) {
  const vehicle = vehicles.find((entry) => entry.netId === netId);
  if (!vehicle) throw new Error('That vehicle no longer exists.');
  const change: Partial<VehicleDetail> = {};
  if (action === 'repair') Object.assign(change, { engine: Math.max(vehicle.engine, 80), body: 100 });
  if (action === 'repairFull') {
    Object.assign(change, { engine: 100, body: 100, parts: Object.fromEntries(Object.keys(vehicle.parts).map((part) => [part, 100])) });
  }
  if (action === 'repairEngine') change.engine = 100;
  if (action === 'fuel') change.fuel = 100;
  vehicles = action === 'explode' ? vehicles.filter((entry) => entry !== vehicle) : vehicles.map((entry) => (entry === vehicle ? { ...entry, ...change } : entry));
}

const handlers: { [E in NuiEvent]: (request: NuiRequest<E>) => NuiResponse<E> } = {
  close: () => null,

  getOverview: () => ({ ...sample.overview, online: players.length }),
  getPlayers: () => players.map(({ accountId, source, name, character }) => ({ accountId, source, name, character })),
  getPlayer: ({ source }) => players.find((player) => player.source === source) ?? null,
  getDisconnects: () => disconnects,
  getCharacters: () => [
    ...players.flatMap(({ character, name, source }) => (character ? [{ stateId: character.stateId, name: character.name, user: name, source }] : [])),
    ...sample.offlineCharacters.map(([stateId, name, user]) => ({ stateId, name, user, source: null })),
  ],
  getVehicles: () => vehicles,
  getVehicle: ({ netId }) => {
    if (netId !== null) return vehicles.find((vehicle) => vehicle.netId === netId) ?? null;
    const current = vehicles.find((vehicle) => vehicle.owner === 'VLE48210');
    return current ? { ...current, seat: 'Driver' } : null;
  },
  getDoors: () => doors,
  getItems: () => sample.items,
  getJobs: () =>
    sample.jobs.map((job) => ({
      ...job,
      members: [
        ...players.flatMap(({ character }) =>
          (character?.jobs ?? [])
            .filter((held) => held.key === job.key)
            .map((held) => ({ stateId: character?.stateId ?? '', name: character?.name ?? '', gradeLevel: held.gradeLevel, online: true, onDuty: held.onDuty ?? false })),
        ),
        ...job.members,
      ],
    })),

  playerAction: ({ source, action }) => {
    if (action === 'spectate') window.postMessage({ action: 'spectating', data: { name: playerOrFail(source).name } });
    else characterOrFail(source);
    return null;
  },
  kickPlayer: ({ source, reason }) => {
    leave(source, `Kicked: ${reason}`);
    return null;
  },
  banPlayer: ({ source, reason }) => {
    leave(source, `Banned: ${reason}`);
    return null;
  },
  giveItem: ({ source }) => {
    characterOrFail(source);
    return null;
  },
  setJob: ({ source, job: key, gradeLevel }) => {
    const character = characterOrFail(source);
    const job = sample.jobs.find((entry) => entry.key === key);
    const grade = job?.grades.find((entry) => entry.level === gradeLevel);
    if (!job || !grade) throw new Error('That job or grade does not exist.');
    const held = { key, label: job.label, grade: grade.name, gradeLevel, onDuty: job.kind === 'faction' ? null : false, minutes: 0 };
    character.jobs = [held, ...character.jobs.filter((entry) => entry.key !== key)];
    return null;
  },
  removeJob: ({ source, job: key }) => {
    const character = characterOrFail(source);
    character.jobs = character.jobs.filter((entry) => entry.key !== key);
    return null;
  },

  vehicleAction: ({ netId, action }) => {
    changeVehicle(netId, action);
    return null;
  },

  createDoor: (door) => {
    if (doors.some((entry) => entry.identifier === door.identifier)) throw new Error('Another door already uses that identifier.');
    doors = [...doors, { ...door, id: door.identifier }];
    return null;
  },
  updateDoor: (door) => {
    doors = doors.map((entry) => (entry.id === door.id ? door : entry));
    return null;
  },
  deleteDoor: ({ id }) => {
    doors = doors.filter((entry) => entry.id !== id);
    return null;
  },
  teleportToDoor: () => null,
  pickDoor: ({ double }) => {
    const left: DoorPlacement = { modelHash: -1033001619, coords: { x: 1855.68, y: 3683.93, z: 34.59 }, heading: 210 };
    return double ? [left, { modelHash: 1286535678, coords: { x: 1854.42, y: 3683.21, z: 34.59 }, heading: 30 }] : [left];
  },

  setToggle: ({ on }) => ({ on }),
  healSelf: () => null,
  stopSpectating: () => {
    window.postMessage({ action: 'spectating', data: { name: null } });
    return null;
  },
};

export async function answer<E extends NuiEvent>(event: E, request: NuiRequest<E>): Promise<NuiResponse<E>> {
  await new Promise((done) => setTimeout(done, 120));
  // A copy, like the game sends, so a view can never edit the sample data by accident.
  return structuredClone(handlers[event](request));
}
