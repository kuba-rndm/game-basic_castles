// Colour ramps of the procedural style (G5 board): OKLCH ramps for living things, fixed ramps for materials.

import { hex, oklch, ramp, type RGB } from './pixel';

const h = (list: string[]) => list.map(hex);

export const R = {
  grass: [ramp(0.46, 0.92, 0.13, 168, 108), ramp(0.38, 0.88, 0.17, 178, 112), ramp(0.4, 0.86, 0.11, 125, 78), [...ramp(0.66, 0.94, 0.045, 290, 240, 5), oklch(0.965, 0.03, 55), oklch(0.99, 0.018, 80)]],
  forestFloor: [ramp(0.32, 0.62, 0.1, 175, 125, 5), ramp(0.28, 0.58, 0.12, 180, 130, 5), ramp(0.32, 0.6, 0.09, 110, 70, 5), ramp(0.6, 0.88, 0.04, 290, 250, 5)],
  leafSpring: ramp(0.5, 0.93, 0.15, 160, 112, 5),
  blossom: ramp(0.66, 0.96, 0.09, 345, 385, 5),
  leafSummer: ramp(0.3, 0.82, 0.16, 182, 122, 6),
  leafAutumn: ramp(0.42, 0.86, 0.17, 28, 82, 6),
  conifer: ramp(0.24, 0.62, 0.08, 205, 150, 5),
  bark: ramp(0.24, 0.56, 0.05, 300, 410, 5),
  water: ramp(0.46, 0.95, 0.11, 232, 195, 6),
  ice: ramp(0.74, 0.97, 0.045, 232, 205, 5),
  path: ramp(0.55, 0.86, 0.06, 40, 75, 6),
  pathSnow: ramp(0.58, 0.86, 0.035, 285, 250, 5),
  stone: h(['#4f4f78', '#7d7b9c', '#aaa6bc', '#d4cfd8', '#f6f1ea']),
  soil: h(['#4f3a5c', '#7f5560', '#b07a5c', '#d6a46a', '#f0ca8a']),
  wheat: h(['#8f5f3c', '#c08f3a', '#e6bd48', '#f5df78', '#fff4b4']),
  wall: h(['#6a6690', '#9893b6', '#c4bfd2', '#e8e1dc', '#fff7e8']),
  wood: h(['#46344f', '#77484c', '#a7674b', '#d08f50', '#edb96c']),
  red: h(['#552a50', '#8b2f46', '#c6403f', '#ec6a45', '#ffa262']),
  slate: h(['#2c335e', '#41508a', '#5c77b0', '#88a6d6', '#c6daf2']),
  thatch: h(['#8f5f3c', '#c08f3a', '#e6bd48', '#f5df78', '#fff4b4']),
  moss: h(['#163a4f', '#277a50', '#4fb04b', '#83cd45', '#c8e86a']),
};

export const SNOW: RGB[] = R.grass[3];
export const WIN: RGB = hex('#ffd36b');
export const DOOR: RGB = hex('#3a2a3e');
export const GOLD: RGB = hex('#ffc94a');
export const LORD: RGB = hex('#3f6fc4');
export const SKIN: RGB = hex('#f2c6a0');
export const FLOWERS: RGB[][] = [
  [[255, 182, 214], [255, 255, 255], [255, 232, 120], [190, 170, 255]],
  [[255, 140, 190], [110, 180, 255], [255, 226, 90], [255, 255, 255]],
  [[255, 196, 120], [235, 120, 80]],
  [],
];

/** Shadow length per season (low winter sun casts the longest shadows). */
export const SUN_LEN = [0.55, 0.3, 0.8, 1.15];
