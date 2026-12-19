// Small generated pixel portraits (16 x 16) for crisis characters, in the G5 style: flat colours, hard pixels.
// Seeded by the person's id, so the same face comes back every time. Returns a PNG data URL (cached).

import type { PersonLook } from '../../config/people.cs';
import { rng } from './pixel';

const SKIN = ['#e9c4a0', '#d9a77f', '#c48d64', '#f1d2b4'];
const HAIR = ['#3b2618', '#6b4425', '#a87a3d', '#8c8c8c', '#d8d0c0', '#2a1d14'];
const CLOTH: Record<PersonLook, string[]> = {
  burgher: ['#7a2e2a', '#2f4f6b', '#5b4a2e', '#3f5b39'],
  priest: ['#2a2420', '#3a3530'],
  guard: ['#5b4a2e', '#4a3a2a'],
  soldier: ['#6d6f73', '#55595e'],
  noble: ['#2f3f7a', '#6a1f3a', '#1f4a3a'],
  peasant: ['#8a7a5a', '#7a6a4a', '#9a8460'],
  scholar: ['#3b2a4a', '#2a3a4a'],
};
const cache = new Map<string, string>();

export function portrait(seed: string, look: PersonLook): string {
  const key = `${seed}|${look}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = rng(key);
  const one = <T>(a: T[]) => a[Math.floor(r() * a.length)];
  const skin = one(SKIN);
  const hair = one(HAIR);
  const cloth = one(CLOTH[look]);
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  const px = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  px(0, 0, 16, 16, '#e8d6ad'); // parchment backdrop
  // Shoulders and clothes.
  px(2, 12, 12, 4, cloth);
  px(3, 11, 10, 1, cloth);
  if (look === 'priest') px(7, 11, 2, 2, '#f3eee2'); // collar
  if (look === 'noble') px(3, 12, 10, 1, '#c9a24a'); // gold chain
  if (look === 'soldier') px(2, 12, 12, 1, '#8d9096');
  // Neck and face.
  px(6, 10, 4, 2, skin);
  px(4, 4, 8, 7, skin);
  px(5, 11, 6, 0, skin);
  // Hair or headgear.
  const bald = look === 'priest' && r() < 0.5;
  if (!bald) px(4, 3, 8, 2, hair);
  if (!bald && r() < 0.6) px(4, 5, 1, 3, hair);
  if (!bald && r() < 0.6) px(11, 5, 1, 3, hair);
  if (look === 'soldier') { px(3, 2, 10, 3, '#8d9096'); px(4, 1, 8, 1, '#a9adb3'); }
  if (look === 'guard') { px(3, 2, 10, 2, '#5b3a22'); px(2, 4, 12, 1, '#4a2e1a'); }
  if (look === 'noble') { px(4, 1, 8, 2, '#1f1a18'); px(3, 3, 10, 1, '#1f1a18'); px(10, 0, 2, 2, '#c9a24a'); }
  if (look === 'scholar') px(4, 2, 8, 2, '#2a2030');
  if (look === 'peasant' && r() < 0.6) { px(3, 2, 10, 2, '#b89a5a'); px(2, 4, 12, 1, '#a88a4a'); }
  // Eyes, brows, mouth, beard.
  px(6, 6, 1, 1, '#2a1d14');
  px(9, 6, 1, 1, '#2a1d14');
  px(6, 5, 1, 0.5, hair);
  px(7, 9, 2, 1, '#9a5a44');
  if (r() < 0.5 && look !== 'priest') px(5, 8, 6, 2, hair), px(7, 9, 2, 1, '#9a5a44');
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}
