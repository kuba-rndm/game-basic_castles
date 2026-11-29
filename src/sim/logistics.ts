// Where goods are stored, delivered and fetched from. Storage lives in concrete buildings.

import { BALANCE } from '../config/balance';
import { BUILDINGS } from '../config/buildings';
import { RESOURCES, type ResourceBag, type ResourceId } from '../config/resources';
import { buildingDoorIndex } from './grid';
import type { Building, GameState } from './state';

export function storedTotal(b: Building): number {
  let n = 0;
  for (const v of Object.values(b.store)) n += v ?? 0;
  return n;
}

export function capacityOf(b: Building): number {
  const kind = BUILDINGS[b.type].storage;
  if (kind === 'stockpile') return BALANCE.storage.stockpileCapacity;
  if (kind === 'granary') return BALANCE.storage.granaryCapacity;
  return 0;
}

export function freeSpace(b: Building): number {
  return capacityOf(b) - storedTotal(b);
}

export function isStorageFor(b: Building, res: ResourceId): boolean {
  return BUILDINGS[b.type].storage === RESOURCES[res].storage;
}

/** Batch size of a consumer's input (how much one production run needs). */
export function inputBatch(b: Building): number {
  const jobs = BALANCE.jobs as Record<string, { input?: number }>;
  return jobs[b.type]?.input ?? 0;
}

export function inputBufferMax(b: Building): number {
  return inputBatch(b) * BALANCE.inputBufferBatches;
}

function tileDist(state: GameState, a: number, b: number): number {
  const w = state.map.w;
  return Math.hypot((a % w) - (b % w), Math.floor(a / w) - Math.floor(b / w));
}

function nearest(state: GameState, list: Building[], from: number): Building | null {
  let best: Building | null = null;
  let bestD = Infinity;
  for (const b of list) {
    const d = tileDist(state, from, buildingDoorIndex(state, b));
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/**
 * Where to bring produced goods: the nearest building that consumes them and has room
 * in its input buffer, otherwise the nearest storage of the right kind with room.
 */
export function findDeliveryTarget(state: GameState, res: ResourceId, qty: number, from: number): Building | null {
  const all = Object.values(state.buildings);
  // Goods already on their way count against a consumer's buffer, so producers do not all pile into one mill.
  const incoming = new Map<number, number>();
  for (const p of Object.values(state.peasants)) {
    if (p.task === 'toDeliver' && p.target !== null && p.carry?.res === res) incoming.set(p.target, (incoming.get(p.target) ?? 0) + p.carry.qty);
  }
  const consumers = all.filter((b) => {
    const job = BUILDINGS[b.type].job;
    return job?.kind === 'produce' && job.input === res && (b.store[res] ?? 0) + (incoming.get(b.id) ?? 0) < inputBufferMax(b);
  });
  const c = nearest(state, consumers, from);
  if (c) return c;
  const stores = all.filter((b) => isStorageFor(b, res) && freeSpace(b) >= Math.min(qty, 1));
  return nearest(state, stores, from);
}

/** Nearest storage holding at least one unit of `res`. */
export function findFetchSource(state: GameState, res: ResourceId, from: number): Building | null {
  const stores = Object.values(state.buildings).filter((b) => isStorageFor(b, res) && (b.store[res] ?? 0) > 0);
  return nearest(state, stores, from);
}

/** Puts goods into a building. Returns what did not fit. capInput: producers accept only up to their buffer max. */
export function deposit(b: Building, res: ResourceId, qty: number, capInput = false): number {
  const def = BUILDINGS[b.type];
  let fit = qty;
  if (def.storage) fit = Math.max(0, Math.min(qty, freeSpace(b)));
  else if (capInput) fit = Math.max(0, Math.min(qty, inputBufferMax(b) - (b.store[res] ?? 0)));
  b.store[res] = (b.store[res] ?? 0) + fit;
  return qty - fit;
}

export function take(b: Building, res: ResourceId, qty: number): number {
  const have = b.store[res] ?? 0;
  const got = Math.min(have, qty);
  b.store[res] = have - got;
  return got;
}

/** All goods in storage buildings plus treasury gold. */
export function totals(state: GameState): ResourceBag {
  const out: ResourceBag = { gold: Math.floor(state.gold) };
  for (const b of Object.values(state.buildings)) {
    if (!BUILDINGS[b.type].storage) continue;
    for (const [r, v] of Object.entries(b.store)) {
      const k = r as ResourceId;
      out[k] = (out[k] ?? 0) + (v ?? 0);
    }
  }
  return out;
}

export function canAfford(state: GameState, cost: ResourceBag): boolean {
  const have = totals(state);
  for (const [r, v] of Object.entries(cost)) {
    if ((have[r as ResourceId] ?? 0) < (v ?? 0)) return false;
  }
  return true;
}

/** Removes the cost from storages (in building id order) and the treasury. Assumes canAfford. */
export function pay(state: GameState, cost: ResourceBag): void {
  for (const [r, v] of Object.entries(cost)) {
    const res = r as ResourceId;
    let left = v ?? 0;
    if (res === 'gold') {
      state.gold -= left;
      continue;
    }
    for (const b of Object.values(state.buildings)) {
      if (left <= 0) break;
      if (!isStorageFor(b, res)) continue;
      left -= take(b, res, left);
    }
  }
}

/** Adds goods to the first storages with space. Returns what did not fit anywhere. */
export function refund(state: GameState, bag: ResourceBag): ResourceBag {
  const lost: ResourceBag = {};
  for (const [r, v] of Object.entries(bag)) {
    const res = r as ResourceId;
    let left = Math.floor(v ?? 0);
    if (res === 'gold') {
      state.gold += left;
      continue;
    }
    for (const b of Object.values(state.buildings)) {
      if (left <= 0) break;
      if (!isStorageFor(b, res)) continue;
      left = deposit(b, res, left);
    }
    if (left > 0) lost[res] = left;
  }
  return lost;
}
