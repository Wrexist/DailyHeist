// Rendered props (tools/props.py) and floor textures (tools/textures.py).
import sofa from '../assets/props/sofa.webp';
import table from '../assets/props/table.webp';
import plant from '../assets/props/plant.webp';
import desk from '../assets/props/desk.webp';
import shelf from '../assets/props/shelf.webp';
import bar from '../assets/props/bar.webp';
import slots from '../assets/props/slots.webp';
import counter from '../assets/props/counter.webp';
import monitors from '../assets/props/monitors.webp';
import pallet from '../assets/props/pallet.webp';
import boxes from '../assets/props/boxes.webp';
import crate from '../assets/props/crate.webp';
import vault from '../assets/props/vault.webp';
import van from '../assets/props/van.webp';
import camera from '../assets/props/camera.webp';
import rugPersian from '../assets/props/rug_persian.webp';
import rugModern from '../assets/props/rug_modern.webp';
import guard from '../assets/props/guard.webp';
import laptop from '../assets/props/laptop.webp';
import smokeG from '../assets/props/smoke.webp';
import tranq from '../assets/props/tranq.webp';
import emp from '../assets/props/emp.webp';
import drill from '../assets/props/drill.webp';
import cash from '../assets/props/cash.webp';
import asphalt from '../assets/tex/asphalt.jpg';
import concrete from '../assets/tex/concrete.jpg';
import marble from '../assets/tex/marble.jpg';
import wood from '../assets/tex/wood.jpg';
import woodlight from '../assets/tex/woodlight.jpg';
import carpet from '../assets/tex/carpet.jpg';
import steel from '../assets/tex/steel.jpg';
import tile from '../assets/tex/tile.jpg';
import rubber from '../assets/tex/rubber.jpg';

export const PROP: Record<string, string> = { sofa, table, plant, desk, shelf, bar, slots, counter, monitors, pallet, boxes, crate, vault, van, camera, rugPersian, rugModern, guard, laptop, smoke: smokeG, tranq, emp, drill, cash };
export const GEAR_ICON: Record<string, string> = { laptop, smoke: smokeG, tranq, emp, drill };
export const TEX: Record<string, string> = { asphalt, concrete, marble, wood, woodlight, carpet, steel, tile, rubber };

/** Floor material per room type. */
export const FLOOR: Record<string, string> = {
  LOBBY: 'marble', HALL: 'marble', LOUNGE: 'carpet', BAR: 'wood', OFFICE: 'woodlight', VAULT: 'steel',
  LOADING: 'concrete', STOCK: 'concrete', ARCHIVE: 'tile', STAFF: 'tile', SECURITY: 'rubber', KITCHEN: 'tile',
};

/** Icon ids used across the UI that have a rendered prop. */
export const ICON_PROP: Record<string, string> = {
  'f-sofa': sofa, 'f-table': table, 'f-plant': plant, 'f-desk': desk, 'f-shelf': shelf, 'f-bar': bar, 'f-slots': slots,
  'f-counter': counter, 'f-monitors': monitors, 'f-pallet': pallet, 'f-boxes': boxes, 'o-crate': crate, 'i-vault': vault,
  'o-van': van, 'o-camera': camera, 'o-guard': guard,
  'g-laptop': laptop, 'g-smoke': smokeG, 'g-tranq': tranq, 'g-emp': emp, 'g-drill': drill, 'o-cash': cash,
};
