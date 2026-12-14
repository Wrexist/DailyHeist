import type { Level, Pt } from '../game/types';
import { eq, key } from '../game/geometry';
import { CAMERA_RANGE, GUARD_RANGE } from '../game/sim';
import { FURN_NAME } from './components/Sprites';

export interface LegendItem { icon: string; title: string; text: string }

/** What sits on a tile, in plain words. Used by tap-to-inspect on the briefing board. */
export function describeTile(level: Level, p: Pt): { icon: string; text: string } | null {
  if (eq(p, level.vault)) return { icon: 'i-vault', text: `Vault: ${level.bags} bags inside. 3 turns to crack, 1 with Dolores.` };
  if (eq(p, level.exit)) return { icon: 'o-van', text: 'Getaway van. Carry bags here to secure them.' };
  if (eq(p, level.entry)) return { icon: 'o-door', text: 'Side door. Everyone starts here. Nobody sees you on this tile.' };
  if (level.ledger && eq(p, level.ledger)) return { icon: 'o-ledger', text: 'The ledger. Pocket it and bring it to the van for a bonus.' };
  if (level.crates.some((c) => eq(c, p))) return { icon: 'o-crate', text: 'Crate. Blocks movement and sight. Tomas can shove it.' };
  const cam = level.cameras.find((c) => eq(c.pos, p));
  if (cam) return { icon: 'o-camera', text: cam.dirs.length > 1 ? 'Wall camera in the corner. Sweeps between two directions every 2 turns. Seen = +1 heat. A laptop or EMP shuts it off.' : `Wall camera in the corner, ${CAMERA_RANGE} tiles of sight. Seen = +1 heat. A laptop or EMP shuts it off.` };
  const laser = level.lasers.find((l) => l.tiles.some((t) => eq(t, p)) || eq(l.a, p) || eq(l.b, p));
  if (laser) return { icon: 'i-laser', text: `Laser gate: on ${laser.on} turns, off ${laser.off}. Standing in a live beam trips the alarm.` };
  const f = level.furniture.find((x) => eq(x.pos, p));
  if (f) return { icon: `f-${f.kind}`, text: `${FURN_NAME[f.kind]}. Blocks movement and sight. Good cover.` };
  const g = level.guards.find((x) => x.route.some((t) => key(t) === key(p)));
  if (g) return { icon: 'o-guard', text: `Guard. Sees ${GUARD_RANGE} tiles ahead in a widening cone. The numbers are the turn it reaches each tile.` };
  return null;
}

export function legendFor(level: Level): LegendItem[] {
  const items: LegendItem[] = [
    { icon: 'o-guard', title: 'Guard', text: `Walks a fixed loop and sees ${GUARD_RANGE} tiles ahead. Being seen means you're busted.` },
    { icon: 'o-camera', title: 'Camera', text: 'Watches a cone from a room corner. Being seen adds 1 heat; 3 heat sets off the alarm. Some sweep every 2 turns; a ↻ in a turn slot marks the swing.' },
  ];
  if (level.lasers.length) items.push({ icon: 'i-laser', title: 'Laser gate', text: 'Blinks on and off on a fixed cycle. Standing in a live beam trips the alarm. Nix can cut it. Amber bars in the top corner of each turn slot show when it is live.' });
  items.push(
    { icon: 'o-guard', title: 'Guard next step', text: 'The small amber arrow is where each guard steps next turn. Tap a guard while planning to see its whole route, numbered by turn.' },
    { icon: 'g-smoke', title: 'Smoke', text: 'A cloud covers 3x3 tiles for a few turns. Guards and cameras cannot see through it.' },
    { icon: 'g-laptop', title: 'Laptop', text: 'Hacks a camera or laser gate in range for a few turns. With Nix the hack is permanent.' },
    { icon: 'g-tranq', title: 'Tranq pistol', text: 'Puts a guard to sleep. Needs a clear line of fire. Sleeping guards see nothing.' },
    { icon: 'g-emp', title: 'EMP', text: 'Kills every camera and laser gate around the user for the rest of the job.' },
    { icon: 'g-drill', title: 'Thermal drill', text: 'Use next to the vault to skip turns of cracking.' },
    { icon: 'i-vault', title: 'Vault', text: `Holds ${level.bags} bags. Stand on it 3 turns to crack it, 1 with Dolores. Then each crew member can carry one bag.` },
    { icon: 'o-bag', title: 'Bag', text: 'Carried one per person. Only counts once it reaches the van.' },
    { icon: 'o-van', title: 'Getaway van', text: 'Bring bags and the ledger here. Nobody is seen on this tile.' },
    { icon: 'o-ledger', title: 'Ledger', text: 'Bonus loot. Goes in a pocket, so the carrier can still take a bag.' },
    { icon: 'o-crate', title: 'Crate', text: 'Blocks movement and sight. Only Tomas can push one.' },
    { icon: 'f-sofa', title: 'Furniture', text: 'Blocks movement and sight. Hide behind it.' },
  );
  return items;
}
