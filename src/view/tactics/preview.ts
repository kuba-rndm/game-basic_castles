// Menu thumbnail of a tactics map: the real map with both armies on it, at half size.
import { tacticsById } from '../../config/tacticsMaps';
import { tileAt } from '../../sim/tactics/map';
import { createTactics } from '../../sim/tactics/sim';
import { drawMan, FR } from './people';
import { C, mkCanvas } from './pix';
import { flag, linkSprite, PAD, paintWorld, T, wallH, type Item } from './world';

export function drawTacticsPreview(id: string): HTMLCanvasElement {
  const sc = tacticsById(id)!;
  const s = createTactics(sc, 1);
  const world = paintWorld(s, { season: sc.season, wood: !!sc.wood, tents: !!sc.tents });
  const full = mkCanvas(s.w * T, s.h * T);
  const g = full.getContext('2d')!;
  g.drawImage(world.ground, -PAD * T, -PAD * T);
  const list: { z: number; f: () => void }[] = [];
  const items: Item[] = [...world.items, ...world.walls.values(), ...s.links.map((k) => linkSprite(s, k)).filter((v): v is Item => !!v)];
  for (const it of items) list.push({ z: it.z, f: () => g.drawImage(it.cv, it.x - it.ax, it.y - it.ay) });
  for (const q of s.squads) for (const m of s.men) if (m.q === q.id) {
    const h = m.l ? wallH(s.tiles[tileAt(s, m.x, m.y)]) : 0;
    list.push({ z: m.y + (m.l ? 1.5 : 0), f: () => drawMan(g, q.kind, sc.look[q.side], q.side === s.player, m.id, FR.walk, Math.round(m.x), Math.round(m.y - h), Math.cos(m.f) < -0.1, Math.sin(m.f) < -0.45) });
  }
  const fx = (s.flag % s.w) * T + T / 2;
  const fy = Math.floor(s.flag / s.w) * T + T / 2;
  const fl = flag(s.player === 'def' ? C.blue : C.red, 0, true);
  list.push({ z: fy, f: () => g.drawImage(fl.cv, fx - fl.ax, fy - fl.ay) });
  list.sort((a, b) => a.z - b.z);
  for (const v of list) v.f();
  if (sc.night) { g.fillStyle = 'rgba(24,22,70,.42)'; g.fillRect(0, 0, full.width, full.height); }
  const c = mkCanvas(full.width / 2, full.height / 2);
  const cg = c.getContext('2d')!;
  cg.imageSmoothingEnabled = true;
  cg.drawImage(full, 0, 0, c.width, c.height);
  return c;
}
