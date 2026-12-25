import type {
  Alert,
  Disconnect,
  Door,
  DoorPlacement,
  Item,
  Job,
  Overview,
  Permission,
  PlayerDetail,
  PlayerJob,
  Session,
  VehicleDetail,
} from '../types';

/** Made-up data for the browser preview. The game never loads this file. */

const now = Math.floor(Date.now() / 1000);
const MINUTE = 60;
const HOUR = 60 * MINUTE;

const EVERYTHING: Permission[] = ['goto', 'bring', 'heal', 'spectate', 'kick', 'ban', 'giveItem', 'setJob', 'vehicles', 'explode', 'doors'];

export const roles: Record<'God' | 'Admin' | 'Mod', Permission[]> = {
  God: EVERYTHING,
  Admin: EVERYTHING.filter((permission) => permission !== 'explode' && permission !== 'doors'),
  Mod: ['goto', 'bring', 'spectate', 'kick'],
};

export function session(role: keyof typeof roles): Session {
  return {
    staff: { source: 1, name: 'Vale', role, permissions: roles[role] },
    toggles: { noclip: false, invisible: false, nametags: true, godmode: false, blips: false },
    spectating: null,
    keybinds: { noclip: 'N', invisible: 'I', nametags: 'T' },
  };
}

const job = (key: string, label: string, grade: string, gradeLevel: number, minutes: number, onDuty: boolean | null = false): PlayerJob => ({
  key,
  label,
  grade,
  gradeLevel,
  minutes,
  onDuty,
});

type PlayerRow = [accountId: number, source: number, name: string, staffGroup: string | null, stateId?: string, character?: string, jobs?: PlayerJob[]];

const playerRows: PlayerRow[] = [
  [1, 1, 'Vale', 'God', 'VLE48210', 'Corin Vale', [job('police', 'Law Enforcement', 'Chief', 4, 5230, true)]],
  [14, 4, 'mossback', null, 'MSB20917', 'Harlan Moss', [job('mechanic', 'Mechanic', 'Manager', 3, 1284, true), job('taxi', 'Taxi', 'Driver', 1, 96)]],
  [22, 7, 'Tessellate', 'Admin', 'TSL77304', 'Imogen Tesse', [job('ambulance', 'EMS', 'Surgeon', 3, 2410, true)]],
  [31, 9, 'quietstorm', null],
  [37, 12, 'Bramblewick', null, 'BRW51028', 'Otis Bramwell', [job('police', 'Law Enforcement', 'Officer', 1, 418, true)]],
  [45, 15, 'nightjar', null, 'NJR36641', 'Selene Ortiz', [job('vagos', 'Vagos', 'Enforcer', 2, 1530, null)]],
  [52, 18, 'Caldera_', 'Mod', 'CLD90455', 'Rafe Calder', [job('ambulance', 'EMS', 'Paramedic', 1, 655)]],
  [60, 21, 'pixelpike', null, 'PXP18273', 'Junie Pike', [job('taxi', 'Taxi', 'Recruit', 0, 38, true)]],
  [68, 23, 'Ferrous', null],
  [71, 26, 'lowtide', null, 'LTD64410', 'Marlow Finch', []],
  [79, 28, 'Kestrel', null, 'KST22796', 'Anya Kessler', [job('realestate', 'Real Estate', 'Broker', 3, 872)]],
  [83, 31, 'rustbucket', null, 'RSB70138', 'Dale Rusk', [job('tow', 'Towing', 'Driver', 0, 240, true)]],
  [90, 34, 'Ondine', null, 'OND43359', 'Priya Lund', [job('police', 'Law Enforcement', 'Sergeant', 2, 1903, true)]],
  [97, 36, 'halfpast', null, 'HLF85562', 'Theo Quill', [job('ballas', 'Ballas', 'Recruit', 0, 47, null)]],
];

export const players: PlayerDetail[] = playerRows.map(([accountId, source, name, staffGroup, stateId, character, jobs], index) => ({
  accountId,
  source,
  name,
  staffGroup,
  identifier: `license:sample${String(accountId).padStart(4, '0')}`,
  character:
    stateId && character
      ? {
          stateId,
          name: character,
          dob: `19${78 + index}-0${(index % 9) + 1}-1${index % 9}`,
          phone: `555-01${String(20 + index)}`,
          coords: { x: 215.763 + index * 61.2, y: -810.118 - index * 38.7, z: 30.732 },
          jobs: jobs ?? [],
        }
      : null,
}));

const counts = [24, 21, 17, 13, 9, 7, 5, 4, 6, 8, 11, 13, 12, 15, 18, 17, 21, 25, 28, 30, 27, 22, 17, players.length];

export const overview: Overview = {
  online: players.length,
  queue: 2,
  capacity: 32,
  history: counts.map((count, index) => ({ count, time: now - (counts.length - 1 - index) * HOUR })),
  staff: Object.keys(roles).flatMap((role) => players.filter((player) => player.staffGroup === role).map(({ source, name }) => ({ source, name, role }))),
};

export const disconnects: Disconnect[] = [
  { id: 6, accountId: 104, name: 'gravelpit', character: { stateId: 'GRV11872', name: 'Silas Crane' }, reason: 'Exiting', time: now - 3 * MINUTE, reconnects: 0, source: null },
  { id: 5, accountId: 45, name: 'nightjar', character: { stateId: 'NJR36641', name: 'Selene Ortiz' }, reason: 'Timed out', time: now - 18 * MINUTE, reconnects: 2, source: 15 },
  { id: 4, accountId: 112, name: 'Sablefoot', character: null, reason: 'Exiting', time: now - 41 * MINUTE, reconnects: 0, source: null },
  { id: 3, accountId: 14, name: 'mossback', character: { stateId: 'MSB20917', name: 'Harlan Moss' }, reason: 'Game crashed', time: now - 1.4 * HOUR, reconnects: 1, source: 4 },
  { id: 2, accountId: 119, name: 'oddsocks', character: { stateId: 'ODS57240', name: 'Bea Nyland' }, reason: 'Kicked: AFK', time: now - 2.2 * HOUR, reconnects: 0, source: null },
  { id: 1, accountId: 68, name: 'Ferrous', character: null, reason: 'Timed out', time: now - 5 * HOUR, reconnects: 3, source: 23 },
];

/** Characters that are not being played right now. */
export const offlineCharacters: [stateId: string, name: string, user: string][] = [
  ['GRV11872', 'Silas Crane', 'gravelpit'],
  ['ODS57240', 'Bea Nyland', 'oddsocks'],
  ['VLE48377', 'Marta Vale', 'Vale'],
  ['QTS33019', 'Lena Storm', 'quietstorm'],
  ['FRS80264', 'Gus Ferro', 'Ferrous'],
  ['WRN62951', 'Nell Warren', 'warrenpeace'],
  ['ASH29408', 'Colm Ashby', 'ashfall'],
];

type VehicleRow = [netId: number, owner: string, make: string, model: string, plate: string, value: number, fuel: number, engine: number, body: number];

const vehicleRows: VehicleRow[] = [
  [1042, 'police', 'Vapid', 'Stanier', 'LSPD 014', 38000, 91, 100, 97],
  [1057, 'VLE48210', 'Bravado', 'Buffalo STX', 'VALE 01', 112000, 74, 92, 88],
  [1063, 'MSB20917', 'Karin', 'Sultan RS', 'MOSS 88', 79500, 34, 61, 48],
  [1071, 'ambulance', 'Brute', 'Ambulance', 'EMS 0003', 45000, 83, 97, 100],
  [1088, 'KST22796', 'Pegassi', 'Bati 801', 'KSTRL 2', 15000, 12, 29, 41],
  [1094, 'NJR36641', 'Declasse', 'Tornado', 'NITEJAR', 21000, 58, 79, 66],
  [1103, 'tow', 'MTL', 'Flatbed', 'TOW 0212', 52000, 67, 88, 72],
  [1119, 'OND43359', 'Dinka', 'Blista', 'ONDINE', 12000, 45, 99, 100],
  [1126, 'police', 'Bravado', 'Buffalo S', 'LSPD 022', 64000, 88, 100, 100],
];

export const vehicles: VehicleDetail[] = vehicleRows.map(([netId, owner, make, model, plate, value, fuel, engine, body], index) => ({
  netId,
  owner,
  ownerType: owner === owner.toLowerCase() ? 'job' : 'character',
  make,
  model,
  plate,
  vin: `ASC${netId}${(netId * 7919).toString(36).toUpperCase().padStart(7, '0')}${String(index).padStart(3, '0')}`,
  modelHash: -netId * 91_283,
  value,
  coords: { x: 215.763 + index * 84.5, y: -810.118 - index * 22.4, z: 30.732 },
  heading: (index * 47.3) % 360,
  seat: null,
  fuel,
  engine,
  body,
  parts: {
    axle: Math.min(100, body + 4),
    radiator: Math.max(0, engine - 6),
    transmission: Math.max(0, engine - 11),
    fuelInjectors: engine,
    brakes: Math.max(0, body - 14),
    clutch: Math.max(0, engine - 3),
    electronics: Math.min(100, engine + 5),
  },
}));

const leaf = (modelHash: number, x: number, y: number, z: number, heading: number): DoorPlacement => ({ modelHash, coords: { x, y, z }, heading });

const police = [{ group: 'police', gradeLevel: 0 }];
const medics = [{ group: 'ambulance', gradeLevel: 0 }];

export const doors: Door[] = [
  { id: 1, label: 'Mission Row front doors', identifier: 'mrpd_front', category: 'police', type: 'door', keyfob: false, locked: false, distance: 2, access: police, leaves: [leaf(320433149, 434.74, -981.91, 30.71, 270), leaf(-1215222675, 434.74, -980.61, 30.71, 90)] },
  { id: 2, label: 'Mission Row garage', identifier: 'mrpd_garage', category: 'police', type: 'garage', keyfob: true, locked: true, distance: 8, access: police, leaves: [leaf(-190780785, 431.42, -1000.77, 26.67, 0)] },
  { id: 3, label: 'Cell block', identifier: 'mrpd_cells', category: 'police', type: 'door', keyfob: false, locked: true, distance: 1.5, access: [{ group: 'police', gradeLevel: 1 }], leaves: [leaf(631614199, 463.81, -992.66, 24.91, 0)] },
  { id: 4, label: 'Pillbox storage', identifier: 'pillbox_storage', category: 'medical', type: 'door', keyfob: false, locked: true, distance: 1.5, access: medics, leaves: [leaf(854291622, 309.13, -597.75, 43.29, 160)] },
  { id: 5, label: 'Pillbox theatre', identifier: 'pillbox_theatre', category: 'medical', type: 'door', keyfob: false, locked: false, distance: 2, access: medics, leaves: [leaf(-434783486, 324.24, -589.23, 43.29, 70), leaf(-1700911976, 325.66, -589.74, 43.29, 250)] },
  { id: 6, label: 'Mechanic workshop', identifier: 'mechanic_bay', category: 'business', type: 'garage', keyfob: true, locked: true, distance: 8, access: [{ group: 'mechanic', gradeLevel: 0 }, { group: 'tow', gradeLevel: 0 }], leaves: [leaf(-550347177, -356.09, -134.77, 40.01, 70)] },
  { id: 'pacific-vault', label: 'Vault gate', identifier: 'pacific-vault', category: 'robbery', type: 'sliding', keyfob: false, locked: true, distance: 2, access: [], leaves: [leaf(961976194, 255.22, 223.97, 102.39, 160)] },
];

export const items: Item[] = [
  ...[
    ['water_bottle', 'Bottle of Water'], ['kurkakola', 'Cola'], ['tosti', 'Grilled Cheese Sandwich'], ['sandwich', 'Sandwich'], ['coffee', 'Coffee'], ['bandage', 'Bandage'], ['firstaid', 'First Aid'],
    ['repairkit', 'Repairkit'], ['advancedrepairkit', 'Advanced Repairkit'], ['lockpick', 'Lockpick'], ['advancedlockpick', 'Advanced Lockpick'], ['phone', 'Phone'], ['radio', 'Radio'], ['armor', 'Armor'],
    ['handcuffs', 'Handcuffs'], ['id_card', 'ID Card'], ['driver_license', 'Drivers License'], ['goldbar', 'Gold Bar'], ['jerry_can', 'Jerrycan 20L'], ['nitrous', 'Nitrous'],
  ].map(([name = '', label = '']): Item => ({ name, label, type: 'item' })),
  ...[
    ['weapon_pistol', 'Walther P99'], ['weapon_combatpistol', 'Combat Pistol'], ['weapon_stungun', 'Taser'], ['weapon_nightstick', 'Nightstick'], ['weapon_flashlight', 'Flashlight'],
    ['weapon_pumpshotgun', 'Pump Shotgun'], ['weapon_carbinerifle', 'Carbine Rifle'], ['weapon_bat', 'Bat'], ['weapon_knife', 'Knife'],
  ].map(([name = '', label = '']): Item => ({ name, label, type: 'weapon' })),
];

const grades = (names: string[], pay: number) =>
  names.map((name, level) => ({ level, name, payment: pay + level * 25, boss: names.length > 1 && level === names.length - 1 }));

type JobRow = [key: string, label: string, kind: Job['kind'], gradeNames: string[], pay: number, offline: [string, string, number][]];

const jobRows: JobRow[] = [
  ['police', 'Law Enforcement', 'job', ['Recruit', 'Officer', 'Sergeant', 'Lieutenant', 'Chief'], 50, [['WRN62951', 'Nell Warren', 3], ['ASH29408', 'Colm Ashby', 1]]],
  ['ambulance', 'EMS', 'job', ['Recruit', 'Paramedic', 'Doctor', 'Surgeon', 'Chief'], 50, [['ODS57240', 'Bea Nyland', 2]]],
  ['mechanic', 'Mechanic', 'job', ['Recruit', 'Novice', 'Experienced', 'Manager'], 50, [['GRV11872', 'Silas Crane', 1]]],
  ['taxi', 'Taxi', 'job', ['Recruit', 'Driver', 'Event Driver', 'Manager'], 50, []],
  ['realestate', 'Real Estate', 'job', ['Recruit', 'House Sales', 'Business Sales', 'Broker', 'Manager'], 50, []],
  ['tow', 'Towing', 'job', ['Driver'], 50, []],
  ['reporter', 'Reporter', 'job', ['Journalist'], 50, []],
  ['ballas', 'Ballas', 'faction', ['Recruit', 'Enforcer', 'Shot Caller', 'Boss'], 0, []],
  ['vagos', 'Vagos', 'faction', ['Recruit', 'Runner', 'Enforcer', 'Boss'], 0, [['FRS80264', 'Gus Ferro', 3]]],
];

export const jobs: Job[] = jobRows.map(([key, label, kind, gradeNames, pay, offline]) => ({
  key,
  label,
  kind,
  grades: grades(gradeNames, pay),
  members: offline.map(([stateId, name, gradeLevel]) => ({ stateId, name, gradeLevel, online: false, onDuty: false })),
}));

export const alerts: Alert[] = [
  { id: 3, kind: 'disconnect', title: 'gravelpit left', detail: 'Exiting, while in a police chase', time: now - 3 * MINUTE },
  { id: 2, kind: 'report', title: 'Report from pixelpike', detail: 'Someone is blocking the taxi rank with a truck', time: now - 9 * MINUTE },
  { id: 1, kind: 'warning', title: '2 people in the queue', detail: 'The first has waited 4 minutes', time: now - 14 * MINUTE },
];
