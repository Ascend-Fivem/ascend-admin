/*
 * "null" fields: Lua leaves nil out of a table it sends, so they can arrive missing instead of null.
 * Check them with `== null` or `?.`, never with `=== null`.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Things a staff member may do. The server must check these again on every call. */
export type Permission =
  | 'goto'
  | 'bring'
  | 'heal'
  | 'spectate'
  | 'kick'
  | 'ban'
  | 'giveItem'
  | 'setJob'
  | 'vehicles'
  | 'explode'
  | 'doors';

export interface Staff {
  source: number;
  name: string;
  role: string;
  permissions: Permission[];
}

export type Toggle = 'noclip' | 'invisible' | 'nametags' | 'godmode' | 'blips';
export type Toggles = Record<Toggle, boolean>;
export type QuickToggle = Extract<Toggle, 'noclip' | 'invisible' | 'nametags'>;

export interface Session {
  staff: Staff;
  toggles: Toggles;
  /** Name of the player being spectated. */
  spectating: string | null;
  /** Key for each quick switch. Works while the panel is open and no text box is in use. */
  keybinds: Record<QuickToggle, string>;
}

export interface Overview {
  online: number;
  queue: number;
  capacity: number;
  /** Oldest first. `time` is a unix time in seconds. */
  history: { time: number; count: number }[];
  /** Everyone online with a staff rank, highest first. */
  staff: Pick<Staff, 'source' | 'name' | 'role'>[];
}

export interface CharacterRef {
  stateId: string;
  name: string;
}

export interface PlayerSummary {
  accountId: number;
  source: number;
  name: string;
  /** null while the player is still on the character screen. */
  character: CharacterRef | null;
}

export interface PlayerJob {
  key: string;
  label: string;
  grade: string;
  gradeLevel: number;
  /** null for a faction, which has no duty. */
  onDuty: boolean | null;
  /** Total time on duty in minutes. For a faction, the time played as a member. */
  minutes: number;
}

export interface PlayerDetail {
  accountId: number;
  source: number;
  name: string;
  identifier: string;
  staffGroup: string | null;
  character: (CharacterRef & { dob: string; phone: string; coords: Vec3; jobs: PlayerJob[] }) | null;
}

export type PlayerAction = 'goto' | 'bring' | 'heal' | 'spectate' | 'marker';

export interface Disconnect {
  id: number;
  accountId: number;
  name: string;
  character: CharacterRef | null;
  reason: string;
  /** Unix time in seconds. */
  time: number;
  /** How many times they have come back since. */
  reconnects: number;
  /** Server id if they are online again. */
  source: number | null;
}

export interface CharacterEntry extends CharacterRef {
  user: string;
  /** Server id if this character is being played now. */
  source: number | null;
}

export interface VehicleSummary {
  netId: number;
  /** A state id, a job name such as "police", or "Nobody". */
  owner: string;
  ownerType: 'character' | 'job' | 'none';
  make: string;
  model: string;
  /** null when the server does not use VINs. */
  vin: string | null;
  plate: string;
}

export type VehiclePart = 'axle' | 'radiator' | 'transmission' | 'fuelInjectors' | 'brakes' | 'clutch' | 'electronics';

export interface VehicleDetail extends VehicleSummary {
  modelHash: number;
  value: number;
  coords: Vec3;
  heading: number;
  /** The seat you are in, or null when you are outside it. */
  seat: string | null;
  /** null when nothing has measured it yet. */
  fuel: number | null;
  engine: number;
  body: number;
  /** 0 to 100, only for the parts the server keeps track of. */
  parts: Partial<Record<VehiclePart, number>>;
}

export type VehicleAction = 'repair' | 'repairFull' | 'repairEngine' | 'fuel' | 'alarm' | 'explode' | 'customs';

export type DoorType = 'door' | 'sliding' | 'garage';

export interface DoorPlacement {
  modelHash: number;
  coords: Vec3;
  heading: number;
}

/** Two for a double door. */
export type DoorLeaves = [DoorPlacement] | [DoorPlacement, DoorPlacement];

/** A job or faction that can open a door, from this grade up. The group "*" is everyone. */
export interface DoorAccess {
  group: string;
  gradeLevel: number;
}

export interface NewDoor {
  label: string;
  identifier: string;
  category: string;
  type: DoorType;
  keyfob: boolean;
  /** Whether it is locked after a server restart. */
  locked: boolean;
  distance: number;
  access: DoorAccess[];
  leaves: DoorLeaves;
}

export interface Door extends NewDoor {
  id: number | string;
}

export interface Item {
  name: string;
  label: string;
  type: 'item' | 'weapon';
}

export interface JobGrade {
  level: number;
  name: string;
  payment: number;
  boss: boolean;
}

export interface JobMember {
  stateId: string;
  name: string;
  gradeLevel: number;
  online: boolean;
  onDuty: boolean;
}

export interface Job {
  key: string;
  label: string;
  kind: 'job' | 'faction';
  grades: JobGrade[];
  members: JobMember[];
}

export interface Alert {
  id: number;
  kind: 'disconnect' | 'report' | 'warning';
  title: string;
  detail: string;
  /** Unix time in seconds. */
  time: number;
}
