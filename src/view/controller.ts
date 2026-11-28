// Glue between the simulation and the view: fixed-step ticking, game speed, input mode, selection.

import type { BuildingId } from '../config/buildings';
import { TICKS_PER_SECOND } from '../config/balance';
import type { Command, CommandResult } from '../sim/commands';
import type { Simulation } from '../sim/sim';

export type Mode = { kind: 'select' } | { kind: 'build'; building: BuildingId } | { kind: 'demolish' };
type Listener = () => void;

const TICK_MS = 1000 / TICKS_PER_SECOND;
const MAX_TICKS_PER_FRAME = 12;

export class Controller {
  sim: Simulation;
  speed = 1;
  mode: Mode = { kind: 'select' };
  selected: number | null = null;
  /** Positions before the last tick, for interpolation. */
  prev = new Map<number, { x: number; y: number }>();
  /** 0..1 progress between the last tick and the next. */
  alpha = 0;
  lastMessage = '';
  private acc = 0;
  private listeners = new Set<Listener>();

  constructor(sim: Simulation) {
    this.sim = sim;
  }

  advance(deltaMs: number): void {
    this.acc += Math.min(deltaMs, 250) * this.speed;
    let n = 0;
    while (this.acc >= TICK_MS && n < MAX_TICKS_PER_FRAME) {
      this.prev.clear();
      for (const p of Object.values(this.sim.state.peasants)) this.prev.set(p.id, { x: p.x, y: p.y });
      this.sim.tick();
      this.acc -= TICK_MS;
      n++;
    }
    if (n === MAX_TICKS_PER_FRAME) this.acc = 0;
    this.alpha = this.speed === 0 ? 1 : Math.min(1, this.acc / TICK_MS);
  }

  dispatch(cmd: Command): CommandResult {
    const r = this.sim.dispatch(cmd);
    if (cmd.type === 'demolish' && r.ok && this.selected === cmd.id) this.selected = null;
    this.emit();
    return r;
  }

  setMode(mode: Mode): void {
    this.mode = mode;
    this.emit();
  }

  select(id: number | null): void {
    this.selected = id;
    this.emit();
  }

  setSpeed(speed: number): void {
    this.speed = speed;
    this.emit();
  }

  flash(msg: string): void {
    this.lastMessage = msg;
    this.emit();
  }

  on(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(): void {
    for (const fn of this.listeners) fn();
  }
}
