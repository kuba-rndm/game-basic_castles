// A* on the tile grid, 8 directions without corner cutting, with a route cache.
// The cache is cleared whenever the walkability changes (Pathfinder.invalidate).

import type { Grid } from './grid';

const SQRT2 = Math.SQRT2;
const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DY = [0, 0, 1, -1, 1, -1, 1, -1];

export class Pathfinder {
  private readonly grid: Grid;
  private readonly g: Float64Array;
  private readonly f: Float64Array;
  private readonly parent: Int32Array;
  private readonly stamp: Uint32Array;
  private readonly closed: Uint32Array;
  private gen = 0;
  private heap: number[] = [];
  private cache = new Map<number, number[] | null>();
  private readonly maxCache = 20000;
  /** Counters for perf tests and the debug overlay. */
  stats = { searches: 0, hits: 0 };

  constructor(grid: Grid) {
    this.grid = grid;
    const n = grid.w * grid.h;
    this.g = new Float64Array(n);
    this.f = new Float64Array(n);
    this.parent = new Int32Array(n);
    this.stamp = new Uint32Array(n);
    this.closed = new Uint32Array(n);
  }

  invalidate(): void {
    this.cache.clear();
  }

  /**
   * Route from `from` to `to` (tile indices), excluding the start tile, including the goal.
   * Start and goal may be blocked tiles (a peasant standing in a doorway that just got built over).
   * Returns null when unreachable. The returned array is shared: never mutate it.
   */
  find(from: number, to: number): number[] | null {
    if (from === to) return [];
    const key = from * this.grid.w * this.grid.h + to;
    const hit = this.cache.get(key);
    if (hit !== undefined) {
      this.stats.hits++;
      return hit;
    }
    const path = this.search(from, to);
    if (this.cache.size >= this.maxCache) this.cache.clear();
    this.cache.set(key, path);
    return path;
  }

  private heuristic(a: number, b: number): number {
    const w = this.grid.w;
    const dx = Math.abs((a % w) - (b % w));
    const dy = Math.abs(Math.floor(a / w) - Math.floor(b / w));
    return dx + dy + (SQRT2 - 2) * Math.min(dx, dy);
  }

  private walkable(i: number, to: number): boolean {
    return i === to || this.grid.blocked[i] === 0;
  }

  private search(from: number, to: number): number[] | null {
    this.stats.searches++;
    const { w, h } = this.grid;
    const gen = ++this.gen;
    const heap = this.heap;
    heap.length = 0;
    this.g[from] = 0;
    this.f[from] = this.heuristic(from, to);
    this.parent[from] = -1;
    this.stamp[from] = gen;
    this.push(from);

    while (heap.length > 0) {
      const cur = this.pop();
      if (cur === to) return this.reconstruct(from, to);
      if (this.closed[cur] === gen) continue;
      this.closed[cur] = gen;
      const cx = cur % w;
      const cy = (cur - cx) / w;
      for (let d = 0; d < 8; d++) {
        const nx = cx + DX[d];
        const ny = cy + DY[d];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (!this.walkable(ni, to)) continue;
        if (d >= 4) {
          // No corner cutting: both orthogonal neighbours must be walkable.
          if (!this.walkable(cy * w + nx, to) || !this.walkable(ny * w + cx, to)) continue;
        }
        if (this.closed[ni] === gen) continue;
        const ng = this.g[cur] + (d >= 4 ? SQRT2 : 1);
        if (this.stamp[ni] !== gen || ng < this.g[ni]) {
          this.stamp[ni] = gen;
          this.g[ni] = ng;
          this.f[ni] = ng + this.heuristic(ni, to);
          this.parent[ni] = cur;
          this.push(ni);
        }
      }
    }
    return null;
  }

  private reconstruct(from: number, to: number): number[] {
    const out: number[] = [];
    let cur = to;
    while (cur !== from) {
      out.push(cur);
      cur = this.parent[cur];
    }
    out.reverse();
    return out;
  }

  private push(n: number): void {
    const heap = this.heap;
    const f = this.f;
    heap.push(n);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (f[heap[p]] <= f[n]) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = n;
  }

  private pop(): number {
    const heap = this.heap;
    const f = this.f;
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      let i = 0;
      const n = heap.length;
      while (true) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const r = l + 1;
        const c = r < n && f[heap[r]] < f[heap[l]] ? r : l;
        if (f[heap[c]] >= f[last]) break;
        heap[i] = heap[c];
        i = c;
      }
      heap[i] = last;
    }
    return top;
  }
}
