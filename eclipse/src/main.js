import * as THREE from 'three';
import { Ashenvale } from './world/Ashenvale.js';
import { ThirdPersonCamera } from './core/ThirdPersonCamera.js';
import { Kaelen } from './player/Kaelen.js';
import { Hollowed } from './enemies/Hollowed.js';

const STATE = {
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  VICTORY: 'VICTORY',
  DEAD: 'DEAD'
};

const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const vignetteEl = document.getElementById('damage-vignette');
const hpFillEl = document.getElementById('hp-fill');
const hpValEl = document.getElementById('hp-val');
const stmFillEl = document.getElementById('stm-fill');
const stmValEl = document.getElementById('stm-val');
const voidFillEl = document.getElementById('void-fill');
const voidValEl = document.getElementById('void-val');
const comboDots = document.querySelectorAll('#combo-indicator span');
const actionBannerEl = document.getElementById('action-banner');

const menuOverlay = document.getElementById('menu-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const endOverlay = document.getElementById('end-overlay');
const endEyebrowEl = document.getElementById('end-eyebrow');
const endHeadingEl = document.getElementById('end-heading');
const endSubEl = document.getElementById('end-sub');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 180);

const world = new Ashenvale(scene);
const player = new Kaelen(scene, world.colliders, world.arenaRadius);
const tpCamera = new ThirdPersonCamera(camera, canvas);

let enemies = [];
let gameState = STATE.MENU;
let bannerTimer = 0;

function showBanner(text, duration = 2.0) {
  actionBannerEl.textContent = text;
  actionBannerEl.classList.remove('hidden');
  bannerTimer = duration;
}

function setState(next) {
  gameState = next;
  hudEl.classList.toggle('hidden', next !== STATE.PLAYING);
  menuOverlay.classList.toggle('hidden', next !== STATE.MENU);
  pauseOverlay.classList.toggle('hidden', next !== STATE.PAUSED);
  endOverlay.classList.toggle('hidden', next !== STATE.VICTORY && next !== STATE.DEAD);
}

function clearEnemies() {
  for (const e of enemies) {
    if (e.isAlive) scene.remove(e.mesh);
  }
  enemies = [];
}

function startGame() {
  clearEnemies();
  player.reset();
  tpCamera.yaw = 0;
  enemies = [new Hollowed(scene, new THREE.Vector3(0, 0, -4))];
  showBanner('HOLLOWED SENTINEL', 2.2);
  setState(STATE.PLAYING);
  try {
    const p = canvas.requestPointerLock?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {
    // Fallback drag/arrow camera look stays active
  }
}

document.getElementById('btn-play').addEventListener('click', startGame);
document.getElementById('btn-restart').addEventListener('click', startGame);
document.getElementById('btn-restart-pause').addEventListener('click', startGame);
document.getElementById('btn-resume').addEventListener('click', () => setState(STATE.PLAYING));

window.addEventListener('mousedown', (e) => {
  if (gameState !== STATE.PLAYING) return;
  if (e.button === 0) player.tryAttack(false);
  if (e.button === 2) player.tryAttack(true);
});

window.addEventListener('contextmenu', (e) => {
  if (gameState === STATE.PLAYING) e.preventDefault();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (gameState === STATE.PLAYING) {
      setState(STATE.PAUSED);
      document.exitPointerLock?.();
    } else if (gameState === STATE.PAUSED) {
      setState(STATE.PLAYING);
    }
    return;
  }
  if (gameState !== STATE.PLAYING) return;
  if (e.code === 'Space') {
    e.preventDefault();
    player.tryDodge(tpCamera.yaw);
  }
  if (e.code === 'KeyE') {
    player.tryAttack(true);
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  world.update(dt, elapsed);

  if (gameState === STATE.MENU) {
    // Frame Kaelen & the black Eclipse moon cleanly
    camera.position.set(
      Math.sin(elapsed * 0.18) * 10,
      5.2 + Math.sin(elapsed * 0.3) * 0.6,
      19.5
    );
    camera.lookAt(0, 3.6, -12);
    renderer.render(scene, camera);
    return;
  }

  if (gameState === STATE.PLAYING) {
    player.update(dt, tpCamera.yaw, enemies);
    tpCamera.update(dt, player);

    let aliveCount = 0;
    for (const enemy of enemies) {
      if (!enemy.isAlive) continue;
      aliveCount++;
      enemy.update(dt, player, camera);
    }

    if (!player.isAlive) {
      document.exitPointerLock?.();
      endEyebrowEl.textContent = 'FALLEN IN ASHENVALE';
      endHeadingEl.textContent = 'YOU DIED';
      endSubEl.textContent = 'The Eclipse deepens across Eryndor.';
      setState(STATE.DEAD);
    } else if (aliveCount === 0) {
      document.exitPointerLock?.();
      endEyebrowEl.textContent = 'MILESTONE 1 COMPLETE';
      endHeadingEl.textContent = 'FOE VANQUISHED';
      endSubEl.textContent = 'You absorbed a fragment of the Hollowed. The path to Seraphine opens.';
      setState(STATE.VICTORY);
    }

    // HUD updates
    hpFillEl.style.width = `${(player.health / player.maxHealth) * 100}%`;
    hpValEl.textContent = String(Math.ceil(player.health));
    stmFillEl.style.width = `${(player.stamina / player.maxStamina) * 100}%`;
    stmValEl.textContent = String(Math.ceil(player.stamina));
    voidFillEl.style.width = `${(player.voidEnergy / player.maxVoid) * 100}%`;
    voidValEl.textContent = String(Math.floor(player.voidEnergy));
    vignetteEl.style.opacity = String(player.damageFlash * 0.85);

    comboDots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx < player.comboStep);
    });

    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) actionBannerEl.classList.add('hidden');
    }
  }

  renderer.render(scene, camera);
}

setState(STATE.MENU);
animate();
