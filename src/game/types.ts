export type Dir = 'N' | 'E' | 'S' | 'W';
export type GearId = 'laptop' | 'smoke' | 'tranq' | 'emp' | 'drill';
/** A move, a wait, or using gear on a target tile: `USE:smoke:4,7`. */
export type Action = Dir | 'WAIT' | `USE:${GearId}:${number},${number}`;
export type Tier = 1 | 2 | 3;
/** What a crew brings: charges and Mk level per item. Shared by the whole crew. */
export type Kit = Partial<Record<GearId, { charges: number; tier: Tier }>>;
export interface Pt { x: number; y: number }

export type CrewId = 'nix' | 'dolores' | 'ray' | 'tomas' | 'june' | 'vic';

export interface Guard { id: string; route: Pt[] }           // closed loop; route[0] is the turn-0 position
export interface Camera { id: string; pos: Pt; dirs: Dir[]; inward: [Dir, Dir] } // hangs on the wall above a room corner tile; sweeps through `dirs`
export interface Laser { id: string; a: Pt; b: Pt; tiles: Pt[]; on: number; off: number; phase: number } // emitters a,b on walls; beam over `tiles`

export type FurnitureKind = 'sofa' | 'table' | 'plant' | 'desk' | 'shelf' | 'bar' | 'slots' | 'counter' | 'monitors' | 'pallet' | 'boxes';
export interface Furniture { pos: Pt; kind: FurnitureKind; rot: Dir }

export interface Room { x0: number; y0: number; x1: number; y1: number; label: string }

export interface Level {
  number: number;          // Heist #N
  dateKey: string;         // YYYY-MM-DD
  name: string;
  district: string;
  w: number;
  h: number;
  walls: boolean[][];      // [y][x] architecture only
  solid: boolean[][];      // walls + furniture + camera mounts: blocks movement and sight
  tier: 1 | 2 | 3;         // 3 = Big Score (lasers, more security, bigger loot)
  rooms: Room[];
  doors: Pt[];
  entry: Pt;
  exit: Pt;
  vault: Pt;
  ledger: Pt | null;
  crates: Pt[];
  guards: Guard[];
  cameras: Camera[];
  lasers: Laser[];
  furniture: Furniture[];
  bags: number;
  bagValue: number;
  ledgerValue: number;
  turns: number;           // base turn budget
  par: number;             // fewest turns for one plain crew member to get one bag out unseen
  difficulty: number;      // 1..5
  kit: GearId[];           // the daily kit: same items for everyone
}

export type EventType =
  | 'blocked' | 'push' | 'vaultProgress' | 'vaultOpen' | 'grab' | 'secure'
  | 'cameraKilled' | 'stall' | 'camera' | 'spotted' | 'alarm' | 'laser' | 'laserKilled' | 'gear' | 'fizzle';

export interface GameEvent { type: EventType; crew?: CrewId; text: string; at?: Pt; gear?: GearId }

export interface CrewState { id: CrewId; pos: Pt; carrying: 'bag' | null; ledger?: boolean }
export interface GuardState { idx: number; stall: number; asleep?: boolean }

export interface SimState {
  turn: number;
  crew: CrewState[];
  guards: GuardState[];
  camerasOff: boolean[];
  lasersOff: boolean[];
  camOffUntil: number[];   // laptop: disabled while turn < value
  laserOffUntil: number[];
  smoke: { x: number; y: number; until: number }[];
  kit: Partial<Record<GearId, number>>; // charges left
  crates: Pt[];
  vaultProgress: number;
  vaultOpen: boolean;
  bagsLeft: number;
  ledgerTaken: boolean;
  securedBags: number;
  securedLedger: boolean;
  heat: number;
  busted: boolean;
  stallUsed: boolean;
}

export interface Frame { turn: number; state: SimState; events: GameEvent[]; hot: boolean }

export type Outcome = 'clean' | 'hot' | 'empty' | 'busted';

export interface SimResult {
  frames: Frame[];
  outcome: Outcome;
  take: number;
  turnsUsed: number;
  budget: number;
  heat: number;
  securedBags: number;
  securedLedger: boolean;
  bustedTurn: number | null;
  bustedReason: string | null;
  squares: ('used' | 'hot' | 'empty')[];
}
