// Campaign mode: the city builder (Phaser world + HTML HUD).

import * as Phaser from 'phaser';
import { Simulation } from '../sim/sim';
import { Controller } from './controller';
import { STYLE } from './assets';
import { mountHud } from './hud/hud';
import { BootScene } from './scenes/BootScene';
import { WorldScene } from './scenes/WorldScene';

export function startCampaign(seed: number): void {
  const sim = Simulation.create(seed);
  const ctrl = new Controller(sim);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#1d2a1a',
    scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
    // Crisp pixels for the procedural style (nearest-neighbour sampling, whole-pixel positions).
    pixelArt: STYLE === 'pixel',
    scene: [BootScene, WorldScene],
  });
  game.registry.set('ctrl', ctrl);
  mountHud(document.getElementById('hud')!, ctrl, seed);
  // Back to the scenario menu.
  const back = document.createElement('a');
  back.className = 'sc-btn sc-back';
  back.href = '?';
  back.textContent = 'Menu';
  document.querySelector('#hud .top')?.prepend(back);
  // Debug handle for the console: window.game.sim.state
  (window as unknown as { game: unknown }).game = { sim, ctrl, phaser: game };
}
