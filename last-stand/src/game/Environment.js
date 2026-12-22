import * as THREE from 'three';
import { ARENA, COLORS } from './constants.js';

function createConcreteTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Base concrete tone
  ctx.fillStyle = '#3a3e44';
  ctx.fillRect(0, 0, size, size);

  // Subtle aggregate noise
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 42 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Expansion joint grid
  ctx.strokeStyle = 'rgba(18, 20, 24, 0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  // Subtle grime patches
  for (let i = 0; i < 12; i++) {
    const gx = Math.random() * size;
    const gy = Math.random() * size;
    const r = 25 + Math.random() * 65;
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
    grad.addColorStop(0, 'rgba(20, 22, 26, 0.28)');
    grad.addColorStop(1, 'rgba(20, 22, 26, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createCorrugatedTexture(baseHex, ribHex) {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Vertical corrugation ribs
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = ribHex;
    ctx.fillRect(x, 0, 5, h);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x + 6, 0, 3, h);
  }

  // Subtle rust streaks near bottom
  const rust = ctx.createLinearGradient(0, h * 0.65, 0, h);
  rust.addColorStop(0, 'rgba(72, 34, 18, 0)');
  rust.addColorStop(1, 'rgba(72, 34, 18, 0.45)');
  ctx.fillStyle = rust;
  ctx.fillRect(0, h * 0.65, w, h * 0.35);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createHazardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d98a2b';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#1b1d21';
  for (let x = -32; x < 160; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 16, 0);
    ctx.lineTo(x, 32);
    ctx.lineTo(x - 16, 32);
    ctx.closePath();
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class Environment {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.colliders = []; // THREE.Box3[] for player/enemy/projectile collision
    this.flickerLights = [];

    this._setupAtmosphere();
    this._setupLighting();
    this._buildFloor();
    this._buildPerimeterWalls();
    this._buildContainers();
    this._buildBarriers();
    this._buildIndustrialStructures();
    this._buildLightPoles();

    this.scene.add(this.group);
  }

  _setupAtmosphere() {
    this.scene.background = new THREE.Color(COLORS.SKY);
    this.scene.fog = new THREE.FogExp2(COLORS.FOG, 0.0145);
  }

  _setupLighting() {
    const hemi = new THREE.HemisphereLight(COLORS.LIGHT_COOL, 0x262320, 0.55);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xc2d8f0, 1.35);
    dirLight.position.set(28, 46, 22);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 120;
    const d = 44;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    this.scene.add(dirLight);

    // Subtle red-orange industrial bounce from the center floor
    const centerGlow = new THREE.PointLight(COLORS.ACCENT_ORANGE, 12, 24, 1.6);
    centerGlow.position.set(0, 3.5, 0);
    this.scene.add(centerGlow);
  }

  _addCollider(mesh) {
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    this.colliders.push(box);
  }

  _buildFloor() {
    const floorTex = createConcreteTexture();
    const floorGeo = new THREE.PlaneGeometry(ARENA.WIDTH, ARENA.DEPTH);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.88,
      metalness: 0.08
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // Center hazard ring markings
    const ringGeo = new THREE.RingGeometry(4.6, 5.1, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: COLORS.ACCENT_ORANGE,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.group.add(ring);
  }

  _buildPerimeterWalls() {
    const halfW = ARENA.WIDTH / 2;
    const halfD = ARENA.DEPTH / 2;
    const h = ARENA.WALL_HEIGHT;
    const t = ARENA.WALL_THICKNESS;

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x2b2f36,
      roughness: 0.85,
      metalness: 0.25
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      map: createHazardTexture(),
      roughness: 0.65,
      metalness: 0.2
    });

    const configs = [
      { x: 0, z: -halfD - t / 2, w: ARENA.WIDTH + t * 2, d: t },
      { x: 0, z: halfD + t / 2, w: ARENA.WIDTH + t * 2, d: t },
      { x: -halfW - t / 2, z: 0, w: t, d: ARENA.DEPTH },
      { x: halfW + t / 2, z: 0, w: t, d: ARENA.DEPTH }
    ];

    for (const c of configs) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(c.w, h, c.d), wallMat);
      wall.position.set(c.x, h / 2, c.z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.group.add(wall);
      this._addCollider(wall);

      // Inner hazard stripe band near base
      const isZ = c.w > c.d;
      const stripeW = isZ ? ARENA.WIDTH : 0.08;
      const stripeD = isZ ? 0.08 : ARENA.DEPTH;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(stripeW, 0.5, stripeD), hazardMat);
      const offset = 0.05;
      stripe.position.set(
        c.x === 0 ? 0 : c.x > 0 ? halfW - offset : -halfW + offset,
        0.55,
        c.z === 0 ? 0 : c.z > 0 ? halfD - offset : -halfD + offset
      );
      this.group.add(stripe);
    }
  }

  _buildContainers() {
    const palettes = [
      createCorrugatedTexture('#6d2b25', '#4c1c18'), // Rusted red
      createCorrugatedTexture('#2d4354', '#1f303d'), // Industrial slate blue
      createCorrugatedTexture('#474d35', '#323624'), // Olive drab
      createCorrugatedTexture('#7a4b25', '#553318')  // Burnt amber
    ];

    const layouts = [
      { x: -16, z: -14, w: 6.2, h: 2.8, d: 2.6, rot: 0, color: 0 },
      { x: -16, z: -14, w: 6.2, h: 2.8, d: 2.6, rot: 0.08, color: 1, y: 2.8 },
      { x: 17, z: -12, w: 2.6, h: 2.8, d: 6.4, rot: 0, color: 2 },
      { x: -18, z: 15, w: 2.6, h: 2.8, d: 6.4, rot: 0.15, color: 3 },
      { x: 15, z: 16, w: 6.2, h: 2.8, d: 2.6, rot: -0.1, color: 0 },
      { x: 0, z: -22, w: 6.5, h: 2.8, d: 2.6, rot: 0, color: 1 },
      { x: 24, z: 2, w: 2.6, h: 2.8, d: 6.0, rot: 0, color: 3 },
      { x: -24, z: 0, w: 2.6, h: 2.8, d: 6.0, rot: 0, color: 2 }
    ];

    for (const c of layouts) {
      const mat = new THREE.MeshStandardMaterial({
        map: palettes[c.color],
        roughness: 0.72,
        metalness: 0.42
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), mat);
      mesh.position.set(c.x, (c.y || 0) + c.h / 2, c.z);
      mesh.rotation.y = c.rot;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      if (!c.y) {
        this._addCollider(mesh);
      }
    }
  }

  _buildBarriers() {
    const barrierMat = new THREE.MeshStandardMaterial({
      color: 0x5c6066,
      roughness: 0.9,
      metalness: 0.08
    });
    const positions = [
      { x: -7, z: -6, rot: 0.4 },
      { x: 7, z: -6, rot: -0.4 },
      { x: -7, z: 7, rot: -0.35 },
      { x: 7, z: 7, rot: 0.35 },
      { x: 0, z: 13, rot: 0 },
      { x: 11, z: 2, rot: Math.PI / 2 },
      { x: -11, z: 2, rot: Math.PI / 2 }
    ];

    for (const p of positions) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 0.75), barrierMat);
      mesh.position.set(p.x, 0.575, p.z);
      mesh.rotation.y = p.rot;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this._addCollider(mesh);
    }
  }

  _buildIndustrialStructures() {
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x22262b,
      roughness: 0.55,
      metalness: 0.75
    });
    const siloMat = new THREE.MeshStandardMaterial({
      color: 0x454a52,
      roughness: 0.6,
      metalness: 0.55
    });

    // Corner storage silos
    const siloCoords = [
      { x: -30, z: -30 },
      { x: 30, z: -30 },
      { x: -30, z: 30 },
      { x: 30, z: 30 }
    ];

    for (const s of siloCoords) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 11, 16), siloMat);
      silo.position.set(s.x, 5.5, s.z);
      silo.castShadow = true;
      silo.receiveShadow = true;
      this.group.add(silo);
      this._addCollider(silo);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 1.2, 16), steelMat);
      cap.position.set(s.x, 11.6, s.z);
      this.group.add(cap);
    }

    // Overhead steel gantry beam spanning across the arena
    const beamLeft = new THREE.Mesh(new THREE.BoxGeometry(0.9, 12, 0.9), steelMat);
    beamLeft.position.set(-22, 6, -26);
    beamLeft.castShadow = true;
    this.group.add(beamLeft);

    const beamRight = new THREE.Mesh(new THREE.BoxGeometry(0.9, 12, 0.9), steelMat);
    beamRight.position.set(22, 6, -26);
    beamRight.castShadow = true;
    this.group.add(beamRight);

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(45, 1.0, 1.2), steelMat);
    crossBeam.position.set(0, 11.8, -26);
    crossBeam.castShadow = true;
    this.group.add(crossBeam);
  }

  _buildLightPoles() {
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x1e2228,
      roughness: 0.5,
      metalness: 0.8
    });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffb36b });

    const poles = [
      { x: -19, z: -20 },
      { x: 19, z: -20 },
      { x: -19, z: 20 },
      { x: 19, z: 20 }
    ];

    for (const p of poles) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 8.5, 8), poleMat);
      pole.position.set(p.x, 4.25, p.z);
      pole.castShadow = true;
      this.group.add(pole);

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 0.6), bulbMat);
      lamp.position.set(p.x, 8.4, p.z);
      this.group.add(lamp);

      const light = new THREE.PointLight(COLORS.LIGHT_WARM, 26, 30, 1.4);
      light.position.set(p.x, 8.0, p.z);
      this.scene.add(light);
      this.flickerLights.push({
        light,
        baseIntensity: 26,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  update(elapsed) {
    // Subtle industrial light flicker
    for (const item of this.flickerLights) {
      const wave = Math.sin(elapsed * 2.2 + item.phase) * 1.4;
      const glitch = Math.sin(elapsed * 19 + item.phase * 3) > 0.985 ? -7 : 0;
      item.light.intensity = Math.max(8, item.baseIntensity + wave + glitch);
    }
  }
}
