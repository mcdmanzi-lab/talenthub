import * as THREE from 'three';
import { COLORS } from './constants.js';

export class Weapon {
  constructor(scene, camera, player) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;

    // Weapon stats (upgradeable in Stage 6)
    this.damage = 28;
    this.fireRate = 0.12; // seconds between shots
    this.maxAmmo = 24;
    this.ammo = 24;
    this.reloadDuration = 1.4;
    this.range = 95;

    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.isTriggerHeld = false;
    this.recoilOffset = 0;

    this._raycaster = new THREE.Raycaster();
    this._centerNdc = new THREE.Vector2(0, 0);
    this._muzzleWorldPos = new THREE.Vector3();
    this._hitPoint = new THREE.Vector3();

    this._tracers = [];
    this._sparks = [];
    this._sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    this._sparkMat = new THREE.MeshBasicMaterial({ color: 0xffb35c });

    this._buildMesh();
    this._bindInputs();
  }

  _buildMesh() {
    this.mesh = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e24,
      roughness: 0.45,
      metalness: 0.72
    });
    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0x3a404a,
      roughness: 0.35,
      metalness: 0.85
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: COLORS.ACCENT_ORANGE,
      roughness: 0.4,
      metalness: 0.4
    });

    // Rifle body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.62), bodyMat);
    body.position.set(0, 0, -0.2);
    body.castShadow = true;
    this.mesh.add(body);

    // Barrel
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.42, 8), barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.68);
    this.mesh.add(barrel);

    // Magazine
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.11), barrelMat);
    mag.position.set(0, -0.14, -0.24);
    mag.rotation.x = 0.2;
    this.mesh.add(mag);

    // Sight accent
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.14), accentMat);
    sight.position.set(0, 0.1, -0.18);
    this.mesh.add(sight);

    // Muzzle flash
    this.muzzleFlash = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.34, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9 })
    );
    this.muzzleFlash.rotation.x = -Math.PI / 2;
    this.muzzleFlash.position.set(0, 0.03, -0.96);
    this.muzzleFlash.visible = false;
    this.mesh.add(this.muzzleFlash);

    this.muzzleLight = new THREE.PointLight(0xffb454, 0, 8, 2);
    this.muzzleLight.position.set(0, 0.03, -0.95);
    this.mesh.add(this.muzzleLight);

    this.muzzleTip = new THREE.Object3D();
    this.muzzleTip.position.set(0, 0.03, -0.92);
    this.mesh.add(this.muzzleTip);

    // Attach to player's mesh in front of right shoulder
    this.basePos = new THREE.Vector3(0.42, 1.18, -0.35);
    this.mesh.position.copy(this.basePos);
    this.player.mesh.add(this.mesh);
  }

  _bindInputs() {
    this._onMouseDown = (e) => {
      if (e.button === 0) this.isTriggerHeld = true;
    };
    this._onMouseUp = (e) => {
      if (e.button === 0) this.isTriggerHeld = false;
    };
    this._onKeyDown = (e) => {
      if (e.code === 'KeyR') this.startReload();
    };

    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('keydown', this._onKeyDown);
  }

  dispose() {
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('keydown', this._onKeyDown);
  }

  startReload() {
    if (this.isReloading || this.ammo >= this.maxAmmo) return;
    this.isReloading = true;
    this.reloadTimer = this.reloadDuration;
  }

  reset() {
    this.ammo = this.maxAmmo;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.isTriggerHeld = false;
  }

  /**
   * Returns shot info { fired, hitEnemy, hitPoint } if a shot occurred this frame.
   */
  update(dt, canShoot, colliders, enemies = []) {
    // Update timers
    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        this.ammo = this.maxAmmo;
      }
    }

    // Fade muzzle flash & recoil
    this.muzzleFlash.visible = false;
    this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 140);
    this.recoilOffset = THREE.MathUtils.lerp(this.recoilOffset, 0, Math.min(1, dt * 18));
    this.mesh.position.set(this.basePos.x, this.basePos.y, this.basePos.z + this.recoilOffset);

    this._updateEffects(dt);

    let result = { fired: false, hitEnemy: null, hitPoint: null };

    if (canShoot && this.isTriggerHeld && !this.isReloading && this.fireCooldown <= 0) {
      if (this.ammo > 0) {
        result = this._fire(colliders, enemies);
      } else {
        this.startReload();
      }
    }

    return result;
  }

  _fire(colliders, enemies) {
    this.ammo -= 1;
    this.fireCooldown = this.fireRate;
    this.recoilOffset = 0.085;
    this.muzzleFlash.visible = true;
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    this.muzzleLight.intensity = 10;

    if (this.ammo === 0) {
      this.startReload();
    }

    this._raycaster.setFromCamera(this._centerNdc, this.camera);
    const ray = this._raycaster.ray;

    let closestDist = this.range;
    let hitEnemy = null;

    // Intersect environment colliders
    const tempHit = new THREE.Vector3();
    for (const box of colliders) {
      const hit = ray.intersectBox(box, tempHit);
      if (hit) {
        const d = ray.origin.distanceTo(hit);
        if (d < closestDist) {
          closestDist = d;
        }
      }
    }

    // Intersect enemies (using simple bounding box around enemy mesh)
    const enemyBox = new THREE.Box3();
    for (const enemy of enemies) {
      if (!enemy.isAlive) continue;
      enemyBox.setFromCenterAndSize(
        new THREE.Vector3(enemy.position.x, enemy.position.y + enemy.height * 0.5, enemy.position.z),
        new THREE.Vector3(enemy.radius * 2.2, enemy.height, enemy.radius * 2.2)
      );
      const hit = ray.intersectBox(enemyBox, tempHit);
      if (hit) {
        const d = ray.origin.distanceTo(hit);
        if (d < closestDist) {
          closestDist = d;
          hitEnemy = enemy;
        }
      }
    }

    this._hitPoint.copy(ray.origin).addScaledVector(ray.direction, closestDist);
    this.muzzleTip.getWorldPosition(this._muzzleWorldPos);

    this._spawnTracer(this._muzzleWorldPos, this._hitPoint);
    this._spawnSparks(this._hitPoint, hitEnemy ? 0xff4d3b : 0xffb35c, hitEnemy ? 7 : 4);

    if (hitEnemy) {
      hitEnemy.takeDamage(this.damage);
    }

    return {
      fired: true,
      hitEnemy,
      hitPoint: this._hitPoint.clone()
    };
  }

  _spawnTracer(start, end) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.9
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this._tracers.push({ line, life: 0.06, maxLife: 0.06 });
  }

  _spawnSparks(point, colorHex, count) {
    const mat = colorHex === 0xff4d3b
      ? new THREE.MeshBasicMaterial({ color: colorHex })
      : this._sparkMat;

    for (let i = 0; i < count; i++) {
      const spark = new THREE.Mesh(this._sparkGeo, mat);
      spark.position.copy(point);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 6,
        Math.random() * 4 + 1.5,
        (Math.random() - 0.5) * 6
      );
      this.scene.add(spark);
      this._sparks.push({ mesh: spark, vel, life: 0.22 });
    }
  }

  _updateEffects(dt) {
    for (let i = this._tracers.length - 1; i >= 0; i--) {
      const t = this._tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        t.line.material.dispose();
        this._tracers.splice(i, 1);
      } else {
        t.line.material.opacity = t.life / t.maxLife;
      }
    }

    for (let i = this._sparks.length - 1; i >= 0; i--) {
      const s = this._sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this._sparks.splice(i, 1);
      } else {
        s.vel.y -= 16 * dt;
        s.mesh.position.addScaledVector(s.vel, dt);
        const scale = Math.max(0.01, s.life / 0.22);
        s.mesh.scale.setScalar(scale);
      }
    }
  }
}
