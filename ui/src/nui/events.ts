import type {
  Alert,
  CharacterEntry,
  Disconnect,
  Door,
  DoorLeaves,
  Item,
  Job,
  NewDoor,
  Overview,
  PlayerAction,
  PlayerDetail,
  PlayerSummary,
  Session,
  Toggle,
  Toggles,
  VehicleAction,
  VehicleDetail,
  VehicleSummary,
} from '../types';

interface Call<Request, Response> {
  request: Request;
  response: Response;
}

/**
 * Every call the page makes to Lua, by RegisterNUICallback name.
 * The sample answers in src/mocks/handlers.ts must cover this whole list or the build fails.
 */
export interface NuiCalls {
  close: Call<null, null>;

  getOverview: Call<null, Overview>;
  getPlayers: Call<null, PlayerSummary[]>;
  getPlayer: Call<{ source: number }, PlayerDetail | null>;
  getDisconnects: Call<null, Disconnect[]>;
  getCharacters: Call<null, CharacterEntry[]>;
  getVehicles: Call<null, VehicleSummary[]>;
  /** netId null means the vehicle you are in, or the one you are looking at. */
  getVehicle: Call<{ netId: number | null }, VehicleDetail | null>;
  getDoors: Call<null, Door[]>;
  getItems: Call<null, Item[]>;
  getJobs: Call<null, Job[]>;

  playerAction: Call<{ source: number; action: PlayerAction }, null>;
  kickPlayer: Call<{ source: number; reason: string }, null>;
  /** seconds null means permanent. */
  banPlayer: Call<{ source: number; reason: string; seconds: number | null }, null>;
  giveItem: Call<{ source: number; item: string; count: number }, null>;
  setJob: Call<{ source: number; job: string; gradeLevel: number }, null>;
  removeJob: Call<{ source: number; job: string }, null>;

  vehicleAction: Call<{ netId: number; action: VehicleAction }, null>;

  createDoor: Call<NewDoor, null>;
  updateDoor: Call<Door, null>;
  deleteDoor: Call<{ id: Door['id'] }, null>;
  teleportToDoor: Call<{ id: Door['id'] }, null>;
  /** The page hides itself. Release the NUI focus, let the admin aim at a door, or at both halves of a double one, take the focus back, then answer. null when they cancel. */
  pickDoor: Call<{ double: boolean }, DoorLeaves | null>;

  /** Answers with the state it really ended up in. */
  setToggle: Call<{ toggle: Toggle; on: boolean }, { on: boolean }>;
  healSelf: Call<null, null>;
  stopSpectating: Call<null, null>;
}

export type NuiEvent = keyof NuiCalls;
export type NuiRequest<E extends NuiEvent> = NuiCalls[E]['request'];
export type NuiResponse<E extends NuiEvent> = NuiCalls[E]['response'];

/** What Lua sends back through the callback's cb(). */
export type NuiReply<T> = { ok: true; data: T } | { ok: false; error: string };

/** What Lua sends with SendNUIMessage({ action = '...', data = ... }). */
export interface NuiMessages {
  open: Session;
  close: undefined;
  toggles: Partial<Toggles>;
  spectating: { name: string | null };
  alert: Alert;
}
