import * as THREE from 'three';
import { Enemy } from './Enemy.js';

const SPAWN_POINTS = [
  new THREE.Vector3(0, 0, -14),
  new THREE.Vector3(-12, 0, -10),
  new THREE.Vector3(12, 0, -10),
  new THREE.Vector3(-22, 0, -14),
  new THREE.Vector3(22, 0, -14),
  new THREE.Vector3(-22, 0, 12),
  new THREE.Vector3(22, 0, 12),
  new THREE.Vector3(0, 0, 26),
  new THREE.Vector3(-12, 0, 26),
  new THREE.Vector3(12, 0, 26)
];

export class WaveManager {
  constructor(scene) {
    this.scene = scene;
    this.wave = 0;
    this.enemies = [];
    this.projectiles = [];
    this.transitionTimer = 0;
  }

  get enemyCount() {
    return this.enemies.length;
  }

  clear() {
    for (const enemy of this.enemies) {
      if (enemy.isAlive) enemy.die();
    }
    for (const proj of this.projectiles) {
      proj.destroy();
    }
    this.enemies = [];
    this.projectiles = [];
  }

  reset() {
    this.clear();
    this.wave = 0;
    this.transitionTimer = 0;
  }

  spawnNextWave() {
    this.wave += 1;
    const total = 5 + (this.wave - 1) * 2;
    const waveScale = 1 + (this.wave - 1) * 0.14;

    for (let i = 0; i < total; i++) {
      let type = 'runner';
      const roll = Math.random();
      if (this.wave >= 3 && roll > 0.72) {
        type = 'brute';
      } else if (this.wave >= 2 && roll > 0.48) {
        type = 'hunter';
      }

      const base = SPAWN_POINTS[i % SPAWN_POINTS.length];
      const spawnPos = new THREE.Vector3(
        base.x + (Math.random() - 0.5) * 3.5,
        0,
        base.z + (Math.random() - 0.5) * 3.5
      );
      this.enemies.push(new Enemy(this.scene, type, spawnPos, waveScale));
    }
  }
}
