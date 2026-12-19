// Splits the town-wide numbers of a crisis among its quarters for the city map: the trouble starts in one
// quarter and spills over to the next ones (data in config/citymap.ts). Pure and deterministic: the map is
// only another view of the same state, the simulation itself keeps town-wide totals.

import { CITY_MAP, CITY_MAPS, type District } from '../../config/citymap';
import { scenarioOf, type CrisisState } from './crisis';

export interface DistrictLoad {
  /** Share of the town's houses that stand in this quarter (all quarters add up to 1). */
  weight: number;
  /**
   * Share of this quarter in trouble right now (0..1): sick people (plague), houses without fire (frost),
   * hungry households (famine), houses alight (fire), wall of this sector shot down (siege).
   */
  hit: number;
  /** Share of this quarter lost for good (0..1): burned-out houses. Zero outside the fire. */
  lost: number;
}

/** Shares of the town's houses per quarter: given weights first, the rest split by area. */
export function districtWeights(list: District[]): number[] {
  const fixed = list.reduce((a, d) => a + (d.weight ?? 0), 0);
  const area = list.reduce((a, d) => a + (d.weight === undefined ? d.w * d.h : 0), 0);
  return list.map((d) => d.weight ?? ((1 - fixed) * d.w * d.h) / area);
}

/**
 * Pours `total` (share of the whole town) into the quarters: each takes a part by its pull until it is full,
 * the overflow goes to the others. Returns the share of the whole town that landed in each quarter.
 */
export function pour(total: number, caps: number[], pull: number[]): number[] {
  const out = caps.map(() => 0);
  let left = Math.max(0, Math.min(total, caps.reduce((a, b) => a + b, 0)));
  for (let pass = 0; pass < caps.length + 1 && left > 1e-9; pass++) {
    const open = caps.map((c, i) => (c - out[i] > 1e-9 ? pull[i] * caps[i] : 0));
    const sum = open.reduce((a, b) => a + b, 0);
    if (sum <= 0) break;
    let used = 0;
    for (let i = 0; i < caps.length; i++) {
      const add = Math.min(caps[i] - out[i], (left * open[i]) / sum);
      out[i] += add;
      used += add;
    }
    left -= used;
  }
  return out;
}

/** Town-wide share in trouble and share lost, as the map shows them. */
export function townLoad(s: CrisisState): { hit: number; lost: number } {
  const sc = scenarioOf(s);
  const last = s.history[s.history.length - 1];
  const c = (v: number) => Math.max(0, Math.min(1, v));
  if (sc.fire) return { hit: c(s.burning / sc.fire.houses), lost: c(s.burned / sc.fire.houses) };
  if (sc.siege) return { hit: c(1 - s.walls / 100), lost: 0 };
  if (sc.plague) return { hit: c(s.sick / Math.max(1, s.pop)), lost: 0 };
  if (sc.frost) return { hit: c(last?.cold ?? 0), lost: 0 };
  return { hit: c(last?.hunger ?? 0), lost: 0 };
}

/** State of every quarter of the crisis map, keyed by district id. Empty when the crisis has no map. */
export function districtLoad(s: CrisisState): Record<string, DistrictLoad> {
  const def = CITY_MAPS[s.scenario];
  if (!def) return {};
  const w = districtWeights(def.districts);
  const pull = def.districts.map((d) => CITY_MAP.rankPull ** d.rank);
  const town = townLoad(s);
  const lost = pour(town.lost, w, pull);
  const hit = pour(town.hit, w.map((x, i) => x - lost[i]), pull);
  const out: Record<string, DistrictLoad> = {};
  def.districts.forEach((d, i) => (out[d.id] = { weight: w[i], hit: hit[i] / w[i], lost: lost[i] / w[i] }));
  return out;
}
