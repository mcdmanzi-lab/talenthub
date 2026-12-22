import * as THREE from 'three';
import { ARENA } from './constants.js';

export const ENEMY_TYPES = {
  runner: {
    label: 'RUNNER',
    color: 0xd93b30,
    accent: 0xff7849,
    maxHealth: 48,
    speed: 6.4,
    damage: 10,
    attackRange: 1.85,
    attackCooldown: 0.75,
    radius: 0.45,
    height: 1.65,
    score: 100
  },
  brute: {
    label: 'BRUTE',
    color: 0x3b2a2a,
    accent: 0xd93b30,
    maxHealth: 190,
    speed: 2.9,
    damage: 26,
    attackRange: 2.4,
    attackCooldown: 1.35,
    radius: 0.85,
    height: 2.45,
    score: 250
  },
  hunter: {
    label: 'HUNTER',
    color: 0x2c3b47,
    accent: 0xf59e0b,
    maxHealth: 85,
    speed: 4.3,
    damage: 14,
    attackRange: 18,
    preferredMinDist: 10,
    preferredMaxDist: 16,
    attackCooldown: 2.1,
    radius: 0.52,
    height: 1.85,
    score: 175
  }
};

export class EnemyProjectile {
  constructor(scene, origin, direction, speed, damage) {
    this.scene = scene;
    this.damage = damage;
    this.velocity = direction.clone().normalize().multiplyScalar(speed);
    this.life = 4.0;
    this.alive = true;
    this.radius = 0.22;

    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(this.radius, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff9f2e })
    );
    this.mesh.position.copy(origin);
    this.scene.add(this.mesh);
  }

  update(dt, player, colliders) {
    if (!this.alive) return;
    this.life -= dt;
    if (this.life <= 0) {
      this.destroy();
      return;
    }

    this.mesh.position.addScaledVector(this.velocity, dt);

    // Hit obstacle
    for (const box of colliders) {
      if (box.containsPoint(this.mesh.position)) {
        this.destroy();
        return;
      }
    }

    // Hit player
    const dx = this.mesh.position.x - player.position.x;
    const dz = this.mesh.position.z - player.position.z;
    const dy = this.mesh.position.y - (player.position.y + 1.0);
    if (dx * dx + dz * dz < (player.radius + this.radius) ** 2 && Math.abs(dy) < 1.1) {
      player.takeDamage(this.damage);
      this.destroy();
    }
  }

  destroy() {
    if (!this.alive) return;
    this.alive = false;
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

export class Enemy {
  constructor(scene, typeKey, spawnPos, waveScale = 1) {
    this.scene = scene;
    this.typeKey = typeKey;
    const cfg = ENEMY_TYPES[typeKey];

    this.label = cfg.label;
    this.maxHealth = Math.round(cfg.maxHealth * waveScale);
    this.health = this.maxHealth;
    this.speed = cfg.speed * (1 + (waveScale - 1) * 0.12);
    this.damage = Math.round(cfg.damage * (1 + (waveScale - 1) * 0.18));
    this.attackRange = cfg.attackRange;
    this.preferredMinDist = cfg.preferredMinDist || 0;
    this.preferredMaxDist = cfg.preferredMaxDist || 0;
    this.attackCooldown = cfg.attackCooldown;
    this.attackTimer = 0.5 + Math.random() * 0.6;
    this.radius = cfg.radius;
    this.height = cfg.height;
    this.scoreValue = cfg.score;

    this.position = spawnPos.clone();
    this.isAlive = true;
    this.hitFlashTimer = 0;
    this.walkCycle = Math.random() * Math.PI * 2;

    this._baseColor = new THREE.Color(cfg.color);
    this._flashColor = new THREE.Color(0xffffff);

    this._buildMesh(cfg);
  }

  _buildMesh(cfg) {
    this.mesh = new THREE.Group();

    this.bodyMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      roughness: 0.52,
      metalness: 0.42
    });
    const darkArmorMat = new THREE.MeshStandardMaterial({
      color: 0x181b20,
      roughness: 0.45,
      metalness: 0.68
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: cfg.accent,
      emissive: cfg.accent,
      emissiveIntensity: 1.0,
      roughness: 0.25
    });

    if (this.typeKey === 'brute') {
      // Heavy juggernaut silhouette
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.52, 1.12, 12), this.bodyMat);
      torso.position.y = 1.48;
      torso.castShadow = true;
      this.mesh.add(torso);

      const chestArmor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.78, 0.68), darkArmorMat);
      chestArmor.position.set(0, 1.56, -0.1);
      chestArmor.castShadow = true;
      this.mesh.add(chestArmor);

      // Glowing core vent
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), accentMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, 1.58, -0.45);
      this.mesh.add(core);

      // Massive domed shoulder pauldrons
      const pauldronGeo = new THREE.SphereGeometry(0.38, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65);
      const pL = new THREE.Mesh(pauldronGeo, darkArmorMat);
      pL.position.set(-0.74, 1.88, 0);
      pL.rotation.z = 0.35;
      pL.castShadow = true;
      this.mesh.add(pL);
      const pR = new THREE.Mesh(pauldronGeo, darkArmorMat);
      pR.position.set(0.74, 1.88, 0);
      pR.rotation.z = -0.35;
      pR.castShadow = true;
      this.mesh.add(pR);

      // Heavy arms
      const armGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.92, 10);
      const armL = new THREE.Mesh(armGeo, this.bodyMat);
      armL.position.set(-0.78, 1.32, -0.12);
      armL.rotation.x = 0.25;
      armL.castShadow = true;
      this.mesh.add(armL);
      const armR = new THREE.Mesh(armGeo, this.bodyMat);
      armR.position.set(0.78, 1.32, -0.12);
      armR.rotation.x = 0.25;
      armR.castShadow = true;
      this.mesh.add(armR);

      // Armored helmet & slit visor
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), darkArmorMat);
      head.position.set(0, 2.22, -0.06);
      head.castShadow = true;
      this.mesh.add(head);
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.1), accentMat);
      eyes.position.set(0, 2.22, -0.34);
      this.mesh.add(eyes);

      // Hip-pivoted thick legs
      const makeBruteLeg = (x) => {
        const g = new THREE.Group();
        g.position.set(x, 0.9, 0);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.78, 10), this.bodyMat);
        leg.position.y = -0.39;
        leg.castShadow = true;
        g.add(leg);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.52), darkArmorMat);
        boot.position.set(0, -0.8, -0.06);
        g.add(boot);
        return g;
      };
      this.leftLeg = makeBruteLeg(-0.34);
      this.rightLeg = makeBruteLeg(0.34);
      this.mesh.add(this.leftLeg, this.rightLeg);
    } else if (this.typeKey === 'hunter') {
      // Tactical sniper / marksman unit
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.68, 10), this.bodyMat);
      torso.position.y = 1.18;
      torso.castShadow = true;
      this.mesh.add(torso);

      const rig = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.36), darkArmorMat);
      rig.position.set(0, 1.24, -0.02);
      this.mesh.add(rig);

      // Shoulder antennae
      const antGeo = new THREE.CylinderGeometry(0.018, 0.025, 0.5, 6);
      const antL = new THREE.Mesh(antGeo, darkArmorMat);
      antL.position.set(-0.26, 1.72, 0.14);
      this.mesh.add(antL);
      const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), accentMat);
      antTip.position.set(-0.26, 1.98, 0.14);
      this.mesh.add(antTip);

      // Sculpted helmet with glowing optic lens
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), darkArmorMat);
      head.position.set(0, 1.72, 0);
      head.castShadow = true;
      this.mesh.add(head);
      const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 10), accentMat);
      optic.rotation.x = Math.PI / 2;
      optic.position.set(0, 1.72, -0.2);
      this.mesh.add(optic);

      // Energy rifle pointed forward
      const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.92), darkArmorMat);
      rifle.position.set(0.34, 1.22, -0.45);
      rifle.castShadow = true;
      this.mesh.add(rifle);
      const barrelGlow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.35), accentMat);
      barrelGlow.position.set(0.34, 1.24, -0.78);
      this.mesh.add(barrelGlow);

      const makeHunterLeg = (x) => {
        const g = new THREE.Group();
        g.position.set(x, 0.82, 0);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.72, 8), this.bodyMat);
        leg.position.y = -0.36;
        leg.castShadow = true;
        g.add(leg);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), darkArmorMat);
        boot.position.set(0, -0.75, -0.04);
        g.add(boot);
        return g;
      };
      this.leftLeg = makeHunterLeg(-0.18);
      this.rightLeg = makeHunterLeg(0.18);
      this.mesh.add(this.leftLeg, this.rightLeg);
    } else {
      // Runner: sleek hunched stalker silhouette
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.64, 10), this.bodyMat);
      torso.position.set(0, 1.0, -0.05);
      torso.rotation.x = 0.28;
      torso.castShadow = true;
      this.mesh.add(torso);

      // Spine blades
      const bladeGeo = new THREE.ConeGeometry(0.055, 0.22, 4);
      for (let i = 0; i < 3; i++) {
        const blade = new THREE.Mesh(bladeGeo, darkArmorMat);
        blade.position.set(0, 1.18 - i * 0.16, 0.14 + i * 0.05);
        blade.rotation.x = 0.9;
        this.mesh.add(blade);
      }

      // Angular stalker head
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.36, 8), darkArmorMat);
      head.rotation.x = -Math.PI * 0.42;
      head.position.set(0, 1.44, -0.2);
      head.castShadow = true;
      this.mesh.add(head);

      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), accentMat);
      eyeL.position.set(-0.08, 1.45, -0.31);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.08;
      this.mesh.add(eyeL, eyeR);

      // Clawed arms reaching forward
      const armGeo = new THREE.CylinderGeometry(0.055, 0.04, 0.56, 8);
      const armL = new THREE.Mesh(armGeo, this.bodyMat);
      armL.position.set(-0.3, 1.02, -0.22);
      armL.rotation.x = 0.95;
      this.mesh.add(armL);
      const armR = new THREE.Mesh(armGeo, this.bodyMat);
      armR.position.set(0.3, 1.02, -0.22);
      armR.rotation.x = 0.95;
      this.mesh.add(armR);

      const makeRunnerLeg = (x) => {
        const g = new THREE.Group();
        g.position.set(x, 0.72, 0);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.68, 8), this.bodyMat);
        leg.position.y = -0.34;
        leg.castShadow = true;
        g.add(leg);
        return g;
      };
      this.leftLeg = makeRunnerLeg(-0.15);
      this.rightLeg = makeRunnerLeg(0.15);
      this.mesh.add(this.leftLeg, this.rightLeg);
    }

    // Floating health bar (shown when damaged)
    this.hpBarBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide })
    );
    this.hpBarBg.position.set(0, this.height + 0.35, 0);
    this.hpBarBg.visible = false;
    this.mesh.add(this.hpBarBg);

    this.hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.08),
      new THREE.MeshBasicMaterial({ color: cfg.accent, side: THREE.DoubleSide })
    );
    this.hpBarFill.position.set(0, 0, 0.01);
    this.hpBarBg.add(this.hpBarFill);

    this.mesh.position.copy(this.position);
    this.scene.add(this.mesh);
  }

  takeDamage(amount) {
    if (!this.isAlive) return false;
    this.health -= amount;
    this.hitFlashTimer = 0.09;
    this.hpBarBg.visible = true;
    const pct = Math.max(0, this.health / this.maxHealth);
    this.hpBarFill.scale.x = Math.max(0.001, pct);
    this.hpBarFill.position.x = -0.48 * (1 - pct);

    if (this.health <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  die() {
    this.isAlive = false;
    this.scene.remove(this.mesh);
  }

  update(dt, player, enemies, colliders, camera, projectiles) {
    if (!this.isAlive) return;

    // Hit flash
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.bodyMat.color.copy(this._flashColor);
    } else {
      this.bodyMat.color.copy(this._baseColor);
    }

    // Billboard health bar toward camera
    if (this.hpBarBg.visible && camera) {
      this.hpBarBg.lookAt(camera.position);
    }

    const toPlayerX = player.position.x - this.position.x;
    const toPlayerZ = player.position.z - this.position.z;
    const dist = Math.hypot(toPlayerX, toPlayerZ) || 0.001;
    const dirX = toPlayerX / dist;
    const dirZ = toPlayerZ / dist;

    // Face player
    this.mesh.rotation.y = Math.atan2(-dirX, -dirZ);

    // Movement intent based on enemy archetype
    let moveX = 0;
    let moveZ = 0;

    if (this.typeKey === 'hunter') {
      if (dist > this.preferredMaxDist) {
        moveX = dirX;
        moveZ = dirZ;
      } else if (dist < this.preferredMinDist) {
        moveX = -dirX * 0.85;
        moveZ = -dirZ * 0.85;
      } else {
        // Strafe slowly at optimal range
        moveX = -dirZ * 0.5;
        moveZ = dirX * 0.5;
      }
    } else if (dist > this.attackRange * 0.85) {
      moveX = dirX;
      moveZ = dirZ;
    }

    // Soft separation from other enemies
    for (const other of enemies) {
      if (other === this || !other.isAlive) continue;
      const sx = this.position.x - other.position.x;
      const sz = this.position.z - other.position.z;
      const sDist = Math.hypot(sx, sz);
      const minSep = this.radius + other.radius + 0.35;
      if (sDist > 0.001 && sDist < minSep) {
        const push = (minSep - sDist) / minSep;
        moveX += (sx / sDist) * push * 1.4;
        moveZ += (sz / sDist) * push * 1.4;
      }
    }

    const mLen = Math.hypot(moveX, moveZ);
    if (mLen > 0.05) {
      const vx = (moveX / mLen) * this.speed;
      const vz = (moveZ / mLen) * this.speed;

      this.position.x += vx * dt;
      this._resolveCollision('x', vx, colliders);
      this.position.z += vz * dt;
      this._resolveCollision('z', vz, colliders);

      // Animate legs
      this.walkCycle += dt * (this.speed * 2.1);
      const swing = Math.sin(this.walkCycle) * 0.5;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    }

    // Clamp to arena
    const maxW = ARENA.WIDTH / 2 - this.radius;
    const maxD = ARENA.DEPTH / 2 - this.radius;
    this.position.x = THREE.MathUtils.clamp(this.position.x, -maxW, maxW);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -maxD, maxD);

    this.mesh.position.copy(this.position);

    // Attack logic
    this.attackTimer -= dt;
    if (this.attackTimer <= 0 && dist <= this.attackRange) {
      if (this.typeKey === 'hunter') {
        const origin = new THREE.Vector3(this.position.x, this.position.y + 1.35, this.position.z);
        const target = new THREE.Vector3(player.position.x, player.position.y + 1.1, player.position.z);
        const dir = target.sub(origin).normalize();
        projectiles.push(new EnemyProjectile(this.scene, origin, dir, 18, this.damage));
        this.attackTimer = this.attackCooldown;
      } else {
        player.takeDamage(this.damage);
        this.attackTimer = this.attackCooldown;
      }
    }
  }

  _resolveCollision(axis, vel, colliders) {
    for (const box of colliders) {
      if (box.min.y >= this.height) continue;
      const minX = box.min.x - this.radius;
      const maxX = box.max.x + this.radius;
      const minZ = box.min.z - this.radius;
      const maxZ = box.max.z + this.radius;

      if (
        this.position.x > minX &&
        this.position.x < maxX &&
        this.position.z > minZ &&
        this.position.z < maxZ
      ) {
        if (axis === 'x') {
          this.position.x = vel > 0 ? minX : maxX;
        } else {
          this.position.z = vel > 0 ? minZ : maxZ;
        }
      }
    }
  }
}
