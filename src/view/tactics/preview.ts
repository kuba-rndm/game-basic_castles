// Menu thumbnail of a tactics map: the real map with both armies on it, in the look the battle wears.
import { tacticsById } from '../../config/tacticsMaps';
import { tileAt } from '../../sim/tactics/map';
import { createTactics } from '../../sim/tactics/sim';
import { loadLook, LOOK_OF, put } from './looks';
import { FR } from './people';
import { mkCanvas } from './pix';
import { PAD, T, type Item } from './world';

export async function drawTacticsPreview(id: string): Promise<HTMLCanvasElement> {
  const art = await loadLook(LOOK_OF[id] ?? 'classic');
  const sc = tacticsById(id)!;
  const s = createTactics(sc, 1);
  const world = art.paintWorld(s, { season: sc.season, wood: !!sc.wood, tents: !!sc.tents });
  const [w, h] = [s.w * T, s.h * T];
  const full = mkCanvas(w * art.r, h * art.r);
  const g = full.getContext('2d')!;
  g.scale(art.r, art.r);
  g.imageSmoothingEnabled = art.smooth;
  const wk = world.k ?? 1;
  g.drawImage(world.ground, -PAD * T, -PAD * T, world.ground.width * wk, world.ground.height * wk);
  const list: { z: number; f: () => void }[] = [];
  const items: Item[] = [...world.items, ...world.walls.values(), ...s.links.map((k) => art.link(s, k)).filter((v): v is Item => !!v)];
  for (const it of items) list.push({ z: it.z, f: () => put(g, it, it.x, it.y) });
  for (const q of s.squads) for (const m of s.men) if (m.q === q.id && !(art.sparse && m.id & 1 && !q.engine)) {
    const h = m.l ? art.wallH(s.tiles[tileAt(s, m.x, m.y)]) : 0;
    list.push({ z: m.y + (m.l ? 1.5 : 0), f: () => art.man(g, q.kind, sc.look[q.side], q.side === s.player, m.id, FR.walk, Math.round(m.x), Math.round(m.y - h), Math.cos(m.f) < -0.1, Math.sin(m.f) < -0.45) });
  }
  const fx = (s.flag % s.w) * T + T / 2;
  const fy = Math.floor(s.flag / s.w) * T + T / 2;
  const fl = art.flag(s.player === 'def', 0);
  list.push({ z: fy, f: () => put(g, fl, fx, fy) });
  list.sort((a, b) => a.z - b.z);
  for (const v of list) v.f();
  if (sc.night) { g.fillStyle = 'rgba(24,22,70,.3)'; g.fillRect(0, 0, w, h); }
  art.air?.(g, w, h, 1, 1, { x: 0, y: 0 }, 1);
  const c = mkCanvas(w, h);
  const cg = c.getContext('2d')!;
  cg.imageSmoothingEnabled = true;
  cg.drawImage(full, 0, 0, c.width, c.height);
  return c;
}
