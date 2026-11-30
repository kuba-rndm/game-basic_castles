// Asset manifest: id -> file, size, anchor. Entries without a file get a placeholder drawn in code,
// so swapping in real art is a manifest edit only.

import manifestJson from '../../assets/manifest.json';
import { BUILDINGS, type BuildingId } from '../config/buildings';
import { RESOURCES, type ResourceId } from '../config/resources';
import { TERRAIN, type TerrainId } from '../config/terrain';
import { procCanvas } from './procgen/runtime';
import { pixelEntries } from './procgen/sprites';

export interface SpriteEntry {
  kind: 'terrain' | 'building' | 'unit' | 'icon' | 'decal';
  file: string | null;
  w: number;
  h: number;
  anchor: [number, number];
  sheet?: { cols: number; rows: number; rowOrder: string[] };
}

/** Visual style: 'pixel' (procedural, default) or 'kronika2' (SVG sprites from the manifest). URL: ?style=kronika2 */
export const STYLE: 'pixel' | 'kronika2' =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('style') === 'kronika2' ? 'kronika2' : 'pixel';

export const MANIFEST = manifestJson as unknown as { tileSize: number; sprites: Record<string, SpriteEntry> };
// The procedural style generates its own textures: its sizes and anchors replace the manifest entries.
if (STYLE === 'pixel') Object.assign(MANIFEST.sprites, pixelEntries());
export const TILE = MANIFEST.tileSize;

// Every svg/png under design/ and assets/ is bundled; the manifest picks by path.
const FILES = import.meta.glob(['/design/**/*.{svg,png}', '/assets/**/*.{svg,png}'], {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export function fileUrl(file: string): string | null {
  return FILES['/' + file.replace(/^\/+/, '')] ?? null;
}

/** Texture keys for a terrain: the base id plus its _vN variants from the manifest. */
export function terrainVariants(id: string): string[] {
  const out = [id];
  for (let i = 1; MANIFEST.sprites[`${id}_v${i}`]; i++) out.push(`${id}_v${i}`);
  return out;
}

// ---------- placeholders ----------

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size = 11): void {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, x, y);
}

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function drawTerrain(ctx: CanvasRenderingContext2D, id: TerrainId): void {
  const col = TERRAIN[id].color;
  ctx.fillStyle = col;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = shade(col, 0.9);
  // Deterministic speckle so tiles read as texture, not flat squares.
  for (let i = 0; i < 9; i++) ctx.fillRect((i * 23) % 60, (i * 37) % 60, 3, 3);
  if (id === 'forest') {
    for (const [x, y] of [[18, 22], [44, 18], [30, 44], [52, 46]]) {
      ctx.fillStyle = '#2b4a24';
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4f7f3f';
      ctx.beginPath();
      ctx.arc(x - 3, y - 3, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'rock') {
    ctx.fillStyle = '#6f6c63';
    ctx.beginPath();
    ctx.moveTo(10, 50); ctx.lineTo(24, 18); ctx.lineTo(40, 30); ctx.lineTo(54, 14); ctx.lineTo(58, 52);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'fertile') {
    ctx.strokeStyle = shade(col, 0.8);
    ctx.lineWidth = 2;
    for (let y = 8; y < 64; y += 12) {
      ctx.beginPath(); ctx.moveTo(4, y); ctx.lineTo(60, y); ctx.stroke();
    }
  } else if (id === 'water') {
    ctx.strokeStyle = '#7fb0dd';
    ctx.lineWidth = 2;
    for (const y of [18, 40]) {
      ctx.beginPath(); ctx.moveTo(10, y); ctx.quadraticCurveTo(20, y - 5, 30, y); ctx.quadraticCurveTo(40, y + 5, 50, y); ctx.stroke();
    }
  }
}

function drawBuilding(ctx: CanvasRenderingContext2D, id: BuildingId, w: number, h: number): void {
  const def = BUILDINGS[id];
  const col = def.color;
  const fw = def.w * TILE;
  const fh = def.h * TILE;
  const top = h - fh; // footprint starts here; above is overhang
  // Footprint shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(4, top + 6, fw - 4, fh - 6);
  ctx.fillStyle = col;
  ctx.strokeStyle = shade(col, 0.55);
  ctx.lineWidth = 3;
  const pad = 6;
  const bx = pad;
  const bw = fw - pad * 2;
  const wallTop = top + fh * 0.35;
  const wallBottom = h - pad;
  const roof = (peak: number, color = shade(col, 0.75)) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(bx - 3, wallTop);
    ctx.lineTo(w / 2, peak);
    ctx.lineTo(bx + bw + 3, wallTop);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  const walls = () => {
    ctx.fillStyle = col;
    ctx.fillRect(bx, wallTop, bw, wallBottom - wallTop);
    ctx.strokeRect(bx, wallTop, bw, wallBottom - wallTop);
  };
  switch (id) {
    case 'keep': {
      walls();
      ctx.fillStyle = shade(col, 1.15);
      for (const tx of [bx, bx + bw - 40]) {
        ctx.fillRect(tx, 14, 40, wallBottom - 14);
        ctx.strokeRect(tx, 14, 40, wallBottom - 14);
        for (let k = 0; k < 3; k++) ctx.fillRect(tx + k * 15, 4, 10, 12);
      }
      ctx.fillStyle = shade(col, 0.4);
      ctx.fillRect(w / 2 - 16, wallBottom - 44, 32, 44);
      break;
    }
    case 'stockpile':
      ctx.fillStyle = shade(col, 1.2);
      ctx.fillRect(bx, top + 24, bw, fh - 30);
      ctx.strokeRect(bx, top + 24, bw, fh - 30);
      ctx.fillStyle = shade(col, 0.8);
      for (let k = 0; k < 4; k++) ctx.fillRect(bx + 14 + k * 40, top + 70 + (k % 2) * 30, 30, 30);
      break;
    case 'granary':
      walls();
      ctx.fillStyle = shade(col, 0.7);
      ctx.beginPath();
      ctx.ellipse(w / 2, wallTop, bw / 2 + 4, 56, 0, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      break;
    case 'campfire':
      ctx.fillStyle = '#5a3a1e';
      ctx.fillRect(14, h - 22, 36, 8);
      ctx.fillStyle = '#f2a03a';
      ctx.beginPath(); ctx.moveTo(18, h - 20); ctx.lineTo(32, h - 62); ctx.lineTo(46, h - 20); ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath(); ctx.moveTo(26, h - 20); ctx.lineTo(32, h - 44); ctx.lineTo(38, h - 20); ctx.fill();
      break;
    case 'woodcutter':
    case 'barracks':
      walls();
      roof(top + 4, '#3d4f7a');
      ctx.fillStyle = '#2d4a8a';
      ctx.fillRect(w / 2 + 20, top - 30, 18, 12);
      ctx.fillStyle = '#4a2e1a';
      ctx.fillRect(w / 2 + 18, top - 30, 3, 50);
      ctx.fillStyle = shade(col, 0.4);
      ctx.fillRect(w / 2 - 9, wallBottom - 24, 18, 24);
      break;
    case 'hovel':
      walls();
      roof(id === 'hovel' ? top + 4 : 10);
      ctx.fillStyle = shade(col, 0.4);
      ctx.fillRect(w / 2 - 7, wallBottom - 20, 14, 20);
      break;
    case 'hunter_lodge':
      walls();
      roof(top - 30, '#4a5a2c');
      // Antlers over the door: the lodge's silhouette mark.
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w / 2, wallTop + 8); ctx.lineTo(w / 2 - 12, wallTop - 6); ctx.moveTo(w / 2 - 6, wallTop + 1); ctx.lineTo(w / 2 - 14, wallTop + 2);
      ctx.moveTo(w / 2, wallTop + 8); ctx.lineTo(w / 2 + 12, wallTop - 6); ctx.moveTo(w / 2 + 6, wallTop + 1); ctx.lineTo(w / 2 + 14, wallTop + 2);
      ctx.stroke();
      ctx.fillStyle = shade(col, 0.4);
      ctx.fillRect(w / 2 - 7, wallBottom - 20, 14, 20);
      break;
    case 'quarry':
      ctx.fillStyle = '#5c5a54';
      ctx.fillRect(bx, top + 30, bw, fh - 36);
      ctx.fillStyle = '#b9b6ad';
      for (let k = 0; k < 5; k++) ctx.fillRect(bx + 10 + (k % 3) * 36, top + 44 + Math.floor(k / 3) * 36, 28, 22);
      ctx.strokeStyle = '#7a5a34';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(bx + bw - 20, top + 30); ctx.lineTo(bx + bw - 40, top - 30); ctx.lineTo(bx + bw - 70, top + 20); ctx.stroke();
      break;
    case 'orchard':
      ctx.fillStyle = '#86a85a';
      ctx.fillRect(bx, top + 10, bw, fh - 16);
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++) {
          const x = bx + 30 + c * 60;
          const y = top + 34 + r * 58;
          ctx.fillStyle = '#4b3220';
          ctx.fillRect(x - 3, y, 6, 18);
          ctx.fillStyle = '#3f7a32';
          ctx.beginPath(); ctx.arc(x, y - 4, 18, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#c8402f';
          ctx.beginPath(); ctx.arc(x + 7, y - 2, 4, 0, Math.PI * 2); ctx.fill();
        }
      break;
    case 'wheat_farm':
      ctx.fillStyle = '#8a6c3a';
      ctx.fillRect(bx, top + 10, bw, fh - 16);
      ctx.strokeStyle = '#e8cc62';
      ctx.lineWidth = 7;
      for (let x = bx + 12; x < bx + bw; x += 16) {
        ctx.beginPath(); ctx.moveTo(x, top + 18); ctx.lineTo(x, h - 12); ctx.stroke();
      }
      break;
    case 'mill': {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(bx + 20, wallBottom); ctx.lineTo(bx + 36, 40); ctx.lineTo(bx + bw - 36, 40); ctx.lineTo(bx + bw - 20, wallBottom);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#6a4a2a';
      ctx.lineWidth = 8;
      const cx = w / 2;
      const cy = 48;
      for (const a of [0.6, 2.17, 3.74, 5.31]) {
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50); ctx.stroke();
      }
      break;
    }
    case 'bakery':
      walls();
      roof(top + 2);
      ctx.fillStyle = '#6a4636';
      ctx.fillRect(bx + bw - 34, top - 20, 18, 50);
      ctx.fillStyle = '#f2a03a';
      ctx.fillRect(w / 2 - 14, wallBottom - 22, 28, 14);
      break;
  }
  label(ctx, id, w / 2, h - 12, 12);
}

function drawPeasantSheet(ctx: CanvasRenderingContext2D, fw: number, fh: number, rows: string[], tunic = '#7d5f3d', hood?: string): void {
  rows.forEach((dir, r) => {
    for (let f = 0; f < 4; f++) {
      const ox = f * fw;
      const oy = r * fh;
      const swing = [0, 3, 0, -3][f];
      ctx.fillStyle = '#4a3a2a';
      ctx.fillRect(ox + fw / 2 - 5 + swing, oy + fh - 9, 4, 8);
      ctx.fillRect(ox + fw / 2 + 1 - swing, oy + fh - 9, 4, 8);
      ctx.fillStyle = tunic;
      ctx.fillRect(ox + fw / 2 - 7, oy + 12, 14, 13);
      if (hood) {
        // Bow on the back: a thin arc, the hunter's tell at any zoom.
        ctx.strokeStyle = '#3a2614';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ox + fw / 2 + (dir === 'e' ? -6 : 6), oy + 18, 9, -1.2, 1.2); ctx.stroke();
      }
      ctx.fillStyle = '#e2b98f';
      ctx.beginPath(); ctx.arc(ox + fw / 2, oy + 8, 6, 0, Math.PI * 2); ctx.fill();
      // Facing marker: a darker dot on the side the peasant looks at.
      ctx.fillStyle = '#2a1e14';
      const mx = dir === 'w' ? -4 : dir === 'e' ? 4 : 0;
      const my = dir === 'n' ? -3 : 1;
      if (dir !== 'n') { ctx.beginPath(); ctx.arc(ox + fw / 2 + mx, oy + 8 + my, 1.6, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.fillStyle = hood ?? '#6b4a2a'; ctx.beginPath(); ctx.arc(ox + fw / 2, oy + 7, 5, 0, Math.PI * 2); ctx.fill(); }
      if (hood && dir !== 'n') { ctx.fillStyle = hood; ctx.fillRect(ox + fw / 2 - 6, oy + 1, 12, 4); }
    }
  });
}

function drawIcon(ctx: CanvasRenderingContext2D, id: ResourceId): void {
  const col = RESOURCES[id].color;
  ctx.fillStyle = col;
  ctx.strokeStyle = shade(col, 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(16, 16, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  label(ctx, id.slice(0, 2), 16, 16, 11);
}

/** Draws a placeholder for one manifest id into a fresh canvas. */
export function drawPlaceholder(id: string, e: SpriteEntry): HTMLCanvasElement {
  if (STYLE === 'pixel') {
    const c = procCanvas(id);
    if (c) return c;
  }
  const cols = e.sheet?.cols ?? 1;
  const rows = e.sheet?.rows ?? 1;
  const c = document.createElement('canvas');
  c.width = e.w * cols;
  c.height = e.h * rows;
  const ctx = c.getContext('2d')!;
  if (e.kind === 'terrain') drawTerrain(ctx, id.replace(/_v\d+$/, '') as TerrainId);
  else if (e.kind === 'building') drawBuilding(ctx, id as BuildingId, e.w, e.h);
  else if (e.kind === 'unit') {
    const rows = e.sheet?.rowOrder ?? ['s', 'w', 'e', 'n'];
    if (id === 'hunter') drawPeasantSheet(ctx, e.w, e.h, rows, '#4f6b2f', '#3d5222');
    else if (id === 'soldier') drawPeasantSheet(ctx, e.w, e.h, rows, '#2d4a8a', '#9aa0a8');
    else drawPeasantSheet(ctx, e.w, e.h, rows);
  }
  else if (e.kind === 'decal') {
    ctx.fillStyle = id.includes('boulder') ? '#9d978a' : id.includes('patch') ? 'rgba(255,255,255,0.08)' : '#3e6b35';
    ctx.beginPath();
    ctx.ellipse(e.w / 2, e.h / 2, e.w / 2 - 1, e.h / 2 - 1, 0, 0, Math.PI * 2);
    ctx.fill();
  } else drawIcon(ctx, id as ResourceId);
  return c;
}
