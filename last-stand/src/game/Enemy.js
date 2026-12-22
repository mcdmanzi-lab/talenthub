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
      roughness: 0.6,
      metalness: 0.35
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: cfg.accent,
      emissive: cfg.accent,
      emissiveIntensity: 0.75,
      roughness: 0.35
    });

    if (this.typeKey === 'brute') {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.3, 0.88), this.bodyMat);
      torso.position.y = 1.45;
      torso.castShadow = true;
      this.mesh.add(torso);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.58), this.bodyMat);
      head.position.set(0, 2.25, -0.05);
      head.castShadow = true;
      this.mesh.add(head);

      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), accentMat);
      eyes.position.set(0, 2.28, -0.34);
      this.mesh.add(eyes);

      const legGeo = new THREE.BoxGeometry(0.44, 0.85, 0.44);
      this.leftLeg = new THREE.Mesh(legGeo, this.bodyMat);
      this.leftLeg.position.set(-0.34, 0.425, 0);
      this.mesh.add(this.leftLeg);
      this.rightLeg = new THREE.Mesh(legGeo, this.bodyMat);
      this.rightLeg.position.set(0.34, 0.425, 0);
      this.mesh.add(this.rightLeg);
    } else if (this.typeKey === 'hunter') {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.82, 0.42), this.bodyMat);
      torso.position.y = 1.1;
      torso.castShadow = true;
      this.mesh.add(torso);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), this.bodyMat);
      head.position.set(0, 1.72, 0);
      head.castShadow = true;
      this.mesh.add(head);

      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.08), accentMat);
      visor.position.set(0, 1.74, -0.2);
      this.mesh.add(visor);

      const legGeo = new THREE.BoxGeometry(0.22, 0.72, 0.22);
      this.leftLeg = new THREE.Mesh(legGeo, this.bodyMat);
      this.leftLeg.position.set(-0.17, 0.36, 0);
      this.mesh.add(this.leftLeg);
      this.rightLeg = new THREE.Mesh(legGeo, this.bodyMat);
      this.rightLeg.position.set(0.17, 0.36, 0);
      this.mesh.add(this.rightLeg);
    } else {
      // Runner
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.34), this.bodyMat);
      torso.position.y = 0.96;
      torso.rotation.x = 0.18;
      torso.castShadow = true;
      this.mesh.add(torso);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.34), this.bodyMat);
      head.position.set(0, 1.46, -0.1);
      head.castShadow = true;
      this.mesh.add(head);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.06), accentMat);
      eye.position.set(0, 1.48, -0.28);
      this.mesh.add(eye);

      const legGeo = new THREE.BoxGeometry(0.2, 0.64, 0.2);
      this.leftLeg = new THREE.Mesh(legGeo, this.bodyMat);
      this.leftLeg.position.set(-0.15, 0.32, 0);
      this.mesh.add(this.leftLeg);
      this.rightLeg = new THREE.Mesh(legGeo, this.bodyMat);
      this.rightLeg.position.set(0.15, 0.32, 0);
      this.mesh.add(this.rightLeg);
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
