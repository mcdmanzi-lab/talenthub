import * as THREE from 'three';
import { Environment } from './game/Environment.js';
import { Player } from './game/Player.js';
import { ThirdPersonCamera } from './game/ThirdPersonCamera.js';
import { Weapon } from './game/Weapon.js';
import { WaveManager } from './game/WaveManager.js';
import { pickRandomUpgrades } from './game/Upgrades.js';
import { AudioManager } from './game/AudioManager.js';

const STATE = {
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  WAVE_TRANSITION: 'WAVE_TRANSITION',
  UPGRADE: 'UPGRADE',
  GAME_OVER: 'GAME_OVER'
};

// DOM references
const canvas = document.getElementById('game-canvas');
const crosshairEl = document.getElementById('crosshair');
const hudLayerEl = document.getElementById('hud-layer');
const damageVignetteEl = document.getElementById('damage-vignette');
const waveTextEl = document.getElementById('wave-text');
const enemyCountEl = document.getElementById('enemy-count-text');
const scoreTextEl = document.getElementById('score-text');
const waveBannerEl = document.getElementById('wave-banner');
const toastEl = document.getElementById('toast');
const healthFillEl = document.getElementById('health-bar-fill');
const healthTextEl = document.getElementById('health-text');
const ammoTextEl = document.getElementById('ammo-text');
const reloadHintEl = document.getElementById('reload-hint');

const menuOverlay = document.getElementById('menu-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const upgradeOverlay = document.getElementById('upgrade-overlay');
const upgradeOptionsEl = document.getElementById('upgrade-options');
const gameoverOverlay = document.getElementById('gameover-overlay');
const goWaveEl = document.getElementById('go-wave');
const goScoreEl = document.getElementById('go-score');

// Three.js setup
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
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 200);

const environment = new Environment(scene);
const player = new Player(scene, environment.colliders);
const tpCamera = new ThirdPersonCamera(camera, canvas);
const weapon = new Weapon(scene, camera, player);
const waveManager = new WaveManager(scene);
const audio = new AudioManager();

let gameState = STATE.MENU;
let score = 0;
let crosshairKickTimer = 0;
let hitmarkerTimer = 0;
let waveBannerTimer = 0;
let toastTimer = 0;
let lastHealth = player.health;

function showOverlay(target) {
  menuOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  upgradeOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  if (target) target.classList.remove('hidden');
}

function showBanner(text, duration = 2.0) {
  waveBannerEl.textContent = text;
  waveBannerEl.classList.remove('hidden');
  waveBannerTimer = duration;
}

function showToast(text, duration = 2.4) {
  toastEl.textContent = text;
  toastEl.classList.remove('hidden');
  toastTimer = duration;
}

function setState(nextState) {
  gameState = nextState;
  const inAction = nextState === STATE.PLAYING || nextState === STATE.WAVE_TRANSITION;
  hudLayerEl.classList.toggle('hidden', !inAction);
  crosshairEl.classList.toggle('hidden', !inAction);

  if (nextState === STATE.MENU) showOverlay(menuOverlay);
  else if (nextState === STATE.PAUSED) showOverlay(pauseOverlay);
  else if (nextState === STATE.UPGRADE) showOverlay(upgradeOverlay);
  else if (nextState === STATE.GAME_OVER) showOverlay(gameoverOverlay);
  else showOverlay(null);
}

function safeRequestPointerLock() {
  try {
    const p = canvas.requestPointerLock?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {
    // Fallback drag-to-look / arrow keys remain active.
  }
}

function startGame() {
  audio.unlock();
  audio.startAmbience();
  score = 0;
  player.maxHealth = 100;
  player.walkSpeed = 7.2;
  player.reset();
  lastHealth = player.health;

  weapon.damage = 28;
  weapon.maxAmmo = 24;
  weapon.reloadDuration = 1.4;
  weapon.reset();

  waveManager.reset();
  waveManager.spawnNextWave();
  showBanner(`WAVE ${waveManager.wave}`, 2.0);
  setState(STATE.PLAYING);
  safeRequestPointerLock();
}

function openUpgradeSelection() {
  document.exitPointerLock?.();
  audio.playWaveClear();
  const options = pickRandomUpgrades(3);
  upgradeOptionsEl.innerHTML = '';

  for (const upg of options) {
    const btn = document.createElement('button');
    btn.className = 'upgrade-card';
    btn.innerHTML = `<h3>${upg.name}</h3><p>${upg.desc}</p>`;
    btn.addEventListener('click', () => {
      upg.apply(player, weapon);
      audio.playUpgrade();
      showToast(`UPGRADED: ${upg.name}`);
      waveManager.transitionTimer = 1.8;
      setState(STATE.WAVE_TRANSITION);
      showBanner(`NEXT WAVE IN 2...`, 1.8);
      safeRequestPointerLock();
    });
    upgradeOptionsEl.appendChild(btn);
  }

  setState(STATE.UPGRADE);
}

// UI buttons
document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-restart').addEventListener('click', startGame);
document.getElementById('btn-restart-pause').addEventListener('click', startGame);
document.getElementById('btn-resume').addEventListener('click', () => {
  setState(STATE.PLAYING);
  safeRequestPointerLock();
});

// Pause on ESC
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (gameState === STATE.PLAYING || gameState === STATE.WAVE_TRANSITION) {
      setState(STATE.PAUSED);
      document.exitPointerLock?.();
    } else if (gameState === STATE.PAUSED) {
      setState(STATE.PLAYING);
      safeRequestPointerLock();
    }
  }
  if (e.code === 'KeyR' && gameState === STATE.PLAYING) {
    audio.playReload();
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

  environment.update(elapsed);

  if (gameState === STATE.MENU) {
    const radius = 30;
    camera.position.x = Math.sin(elapsed * 0.14) * radius;
    camera.position.z = Math.cos(elapsed * 0.14) * radius;
    camera.position.y = 14 + Math.sin(elapsed * 0.25) * 2.5;
    camera.lookAt(0, 1.8, 0);
    renderer.render(scene, camera);
    return;
  }

  if (gameState === STATE.PLAYING || gameState === STATE.WAVE_TRANSITION) {
    player.update(dt, tpCamera.yaw);
    tpCamera.update(dt, player);

    const shot = weapon.update(
      dt,
      gameState === STATE.PLAYING,
      environment.colliders,
      waveManager.enemies
    );
    if (shot.fired) {
      audio.playShot();
      crosshairKickTimer = 0.08;
      if (shot.hitEnemy) {
        audio.playHit();
        hitmarkerTimer = 0.1;
        if (!shot.hitEnemy.isAlive) {
          audio.playEnemyDeath();
          score += shot.hitEnemy.scoreValue;
        }
      }
    }

    if (player.health < lastHealth) {
      audio.playPlayerDamage();
    }
    lastHealth = player.health;

    // Update enemies & Hunter projectiles
    for (let i = waveManager.enemies.length - 1; i >= 0; i--) {
      const enemy = waveManager.enemies[i];
      if (!enemy.isAlive) {
        waveManager.enemies.splice(i, 1);
        continue;
      }
      enemy.update(
        dt,
        player,
        waveManager.enemies,
        environment.colliders,
        camera,
        waveManager.projectiles
      );
    }

    for (let i = waveManager.projectiles.length - 1; i >= 0; i--) {
      const proj = waveManager.projectiles[i];
      proj.update(dt, player, environment.colliders);
      if (!proj.alive) {
        waveManager.projectiles.splice(i, 1);
      }
    }

    // Check game over
    if (!player.isAlive) {
      audio.playGameOver();
      document.exitPointerLock?.();
      goWaveEl.textContent = String(waveManager.wave);
      goScoreEl.textContent = String(score);
      setState(STATE.GAME_OVER);
    } else if (gameState === STATE.PLAYING && waveManager.enemyCount === 0) {
      openUpgradeSelection();
    } else if (gameState === STATE.WAVE_TRANSITION) {
      waveManager.transitionTimer -= dt;
      if (waveManager.transitionTimer <= 0) {
        waveManager.spawnNextWave();
        showBanner(`WAVE ${waveManager.wave}`, 2.0);
        setState(STATE.PLAYING);
      }
    }

    // Crosshair & HUD updates
    if (crosshairKickTimer > 0) {
      crosshairKickTimer -= dt;
      crosshairEl.classList.add('firing');
    } else {
      crosshairEl.classList.remove('firing');
    }
    if (hitmarkerTimer > 0) {
      hitmarkerTimer -= dt;
      crosshairEl.classList.add('hit');
    } else {
      crosshairEl.classList.remove('hit');
    }
    crosshairEl.classList.toggle('reloading', weapon.isReloading);

    if (waveBannerTimer > 0) {
      waveBannerTimer -= dt;
      if (waveBannerTimer <= 0) waveBannerEl.classList.add('hidden');
    }
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.add('hidden');
    }

    damageVignetteEl.style.opacity = String(player.damageFlash * 0.85);
    waveTextEl.textContent = String(waveManager.wave);
    enemyCountEl.textContent = String(waveManager.enemyCount);
    scoreTextEl.textContent = String(score);

    const hpPct = (player.health / player.maxHealth) * 100;
    healthFillEl.style.width = `${hpPct}%`;
    healthTextEl.textContent = `${Math.ceil(player.health)} / ${player.maxHealth}`;

    if (weapon.isReloading) {
      ammoTextEl.textContent = 'RLD';
      reloadHintEl.textContent = `RELOADING... ${weapon.reloadTimer.toFixed(1)}s`;
    } else {
      ammoTextEl.innerHTML = `${weapon.ammo} <span>/ ${weapon.maxAmmo}</span>`;
      reloadHintEl.textContent = weapon.ammo <= 6 ? 'LOW AMMO · R TO RELOAD' : 'R TO RELOAD';
    }
  }

  renderer.render(scene, camera);
}

setState(STATE.MENU);
animate();
