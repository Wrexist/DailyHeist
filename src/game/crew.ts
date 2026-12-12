import type { CrewId } from './types';

export interface CrewDef { id: CrewId; name: string; role: string; skill: string; detail: string; initial: string }

export const CREW: CrewDef[] = [
  { id: 'nix', name: 'Nix', role: 'HACKER', initial: 'N', skill: 'Kills cameras next to him', detail: 'End a turn on a tile touching a camera and it goes dark for the rest of the job.' },
  { id: 'dolores', name: 'Dolores', role: 'SAFECRACKER', initial: 'D', skill: 'Opens the vault in 1 turn', detail: 'Everyone else needs three turns on the vault tile.' },
  { id: 'ray', name: 'Ray', role: 'DRIVER', initial: 'R', skill: '+2 turns on the clock', detail: 'The van waits two turns longer. Your turn budget grows by 2.' },
  { id: 'tomas', name: 'Tomas', role: 'MUSCLE', initial: 'T', skill: 'Pushes crates', detail: 'Walk into a crate to shove it one tile, if the tile behind it is free. Crates block sight.' },
  { id: 'june', name: 'June', role: 'LOOKOUT', initial: 'J', skill: 'Guards see 1 tile less', detail: 'Every guard cone is one tile shorter while June is on the crew. Cameras are not affected.' },
  { id: 'vic', name: 'Vic', role: 'GRIFTER', initial: 'V', skill: 'Stalls one guard for 2 turns', detail: 'End a turn right next to a guard and he stops to chat: frozen and blind for 2 turns. Once per job.' },
];

export const crewDef = (id: CrewId) => CREW.find((c) => c.id === id)!;
export const CREW_SIZE = 3;
