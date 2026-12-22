import * as THREE from 'three';

export class Kaelen {
  constructor(scene, colliders, arenaRadius) {
    this.scene = scene;
    this.colliders = colliders;
    this.arenaRadius = arenaRadius;

    this.maxHealth = 120;
    this.health = 120;
    this.maxStamina = 100;
    this.stamina = 100;
    this.maxVoid = 100;
    this.voidEnergy = 40;
    this.isAlive = true;

    this.position = new THREE.Vector3(0, 0, 10);
    this.facingYaw = 0;
    this.radius = 0.55;
    this.walkSpeed = 6.8;
    this.sprintMultiplier = 1.5;

    // Combat state
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.attackTimer = 0;
    this.attackDuration = 0.34;
    this.attackHitApplied = false;
    this.isEclipseStrike = false;

    // Void Dodge state
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.dodgeDir = new THREE.Vector3();
    this.invulnTimer = 0;
    this.damageFlash = 0;

    this.walkCycle = 0;
    this.slashArc = null;
    this.slashArcLife = 0;

    this.keys = { w: false, a: false, s: false, d: false, shift: false };
    this._buildMesh();
    this._bindInputs();
  }

  _buildMesh() {
    this.mesh = new THREE.Group();

    const cloakMat = new THREE.MeshStandardMaterial({
      color: 0x16141e,
      roughness: 0.85,
      metalness: 0.15,
      side: THREE.DoubleSide
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x2a2936,
      roughness: 0.4,
      metalness: 0.72
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xc8cdd8,
      roughness: 0.3,
      metalness: 0.88
    });
    const voidMat = new THREE.MeshStandardMaterial({
      color: 0x8d5cff,
      emissive: 0x7f4bff,
      emissiveIntensity: 1.4,
      roughness: 0.2
    });

    // Legs (hip pivots)
    const makeLeg = (x) => {
      const g = new THREE.Group();
      g.position.set(x, 0.8, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.72, 10), armorMat);
      leg.position.y = -0.36;
      leg.castShadow = true;
      g.add(leg);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.3), silverMat);
      boot.position.set(0, -0.73, -0.04);
      g.add(boot);
      return g;
    };
    this.leftLeg = makeLeg(-0.17);
    this.rightLeg = makeLeg(0.17);
    this.mesh.add(this.leftLeg, this.rightLeg);

    // Armored torso & silver trim
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.62, 12), armorMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    this.mesh.add(torso);

    const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.34), silverMat);
    chestTrim.position.set(0, 1.24, -0.04);
    this.mesh.add(chestTrim);

    // Flowing dark cloak
    this.cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 1.18, 10, 1, true, 0, Math.PI), cloakMat);
    this.cloak.position.set(0, 0.9, 0.12);
    this.cloak.rotation.y = Math.PI * 0.5;
    this.cloak.rotation.x = 0.14;
    this.cloak.castShadow = true;
    this.mesh.add(this.cloak);

    // Shoulder pauldrons
    const pGeo = new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6);
    const pL = new THREE.Mesh(pGeo, silverMat);
    pL.position.set(-0.36, 1.38, 0);
    pL.rotation.z = 0.4;
    const pR = new THREE.Mesh(pGeo, silverMat);
    pR.position.set(0.36, 1.38, 0);
    pR.rotation.z = -0.4;
    this.mesh.add(pL, pR);

    // Head & glowing void eyes
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), new THREE.MeshStandardMaterial({ color: 0xc5b8b0, roughness: 0.7 }));
    head.position.set(0, 1.66, 0);
    head.castShadow = true;
    this.mesh.add(head);

    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.68), cloakMat);
    hood.position.set(0, 1.68, 0.02);
    this.mesh.add(hood);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), voidMat);
    eyeL.position.set(-0.07, 1.66, -0.18);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.07;
    this.mesh.add(eyeL, eyeR);

    // Right arm pivot holding ancient sword VESPER
    this.swordPivot = new THREE.Group();
    this.swordPivot.position.set(0.4, 1.32, -0.05);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.56, 8), armorMat);
    arm.position.set(0, -0.22, -0.08);
    arm.rotation.x = 0.5;
    this.swordPivot.add(arm);

    // Vesper blade
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.08), silverMat);
    hilt.position.set(0, -0.34, -0.42);
    this.swordPivot.add(hilt);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 1.65), silverMat);
    blade.position.set(0, -0.34, -1.26);
    blade.castShadow = true;
    this.swordPivot.add(blade);

    const voidEdge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.015, 1.55), voidMat);
    voidEdge.position.set(0, -0.34, -1.24);
    this.swordPivot.add(voidEdge);

    this.mesh.add(this.swordPivot);

    // Slash arc mesh (shown during attacks)
    this.slashArc = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 2.35, 24, 1, -Math.PI * 0.45, Math.PI * 0.9),
      new THREE.MeshBasicMaterial({
        color: 0x9b6dff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide
      })
    );
    this.slashArc.rotation.x = -Math.PI / 2;
    this.slashArc.position.set(0, 1.15, -0.4);
    this.mesh.add(this.slashArc);

    this.mesh.position.copy(this.position);
    this.scene.add(this.mesh);
  }

  _bindInputs() {
    this._onKeyDown = (e) => {
      if (e.code === 'KeyW') this.keys.w = true;
      if (e.code === 'KeyS') this.keys.s = true;
      if (e.code === 'KeyA') this.keys.a = true;
      if (e.code === 'KeyD') this.keys.d = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.shift = true;
    };
    this._onKeyUp = (e) => {
      if (e.code === 'KeyW') this.keys.w = false;
      if (e.code === 'KeyS') this.keys.s = false;
      if (e.code === 'KeyA') this.keys.a = false;
      if (e.code === 'KeyD') this.keys.d = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.keys.shift = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  tryAttack(isHeavy = false) {
    if (!this.isAlive || this.attackTimer > 0 || this.dodgeTimer > 0) return false;
    if (isHeavy) {
      if (this.voidEnergy < 25 || this.stamina < 24) return false;
      this.voidEnergy -= 25;
      this.stamina -= 24;
      this.isEclipseStrike = true;
      this.attackDuration = 0.48;
      this.attackTimer = 0.48;
      this.comboStep = 3;
      this.slashArc.material.color.setHex(0xc9a45c);
    } else {
      if (this.stamina < 12) return false;
      this.stamina -= 12;
      this.isEclipseStrike = false;
      this.comboStep = (this.comboStep % 3) + 1;
      this.attackDuration = this.comboStep === 3 ? 0.42 : 0.3;
      this.attackTimer = this.attackDuration;
      this.slashArc.material.color.setHex(0x9b6dff);
    }
    this.comboResetTimer = 1.1;
    this.attackHitApplied = false;
    this.slashArcLife = 0.22;
    this.slashArc.rotation.z = this.comboStep % 2 === 0 ? Math.PI * 0.25 : -Math.PI * 0.25;
    return true;
  }

  tryDodge(cameraYaw) {
    if (!this.isAlive || this.dodgeTimer > 0 || this.dodgeCooldown > 0 || this.stamina < 22) return false;
    this.stamina -= 22;
    this.dodgeTimer = 0.26;
    this.dodgeCooldown = 0.55;
    this.invulnTimer = 0.34;

    const fwd = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    const right = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    this.dodgeDir.set(0, 0, 0);
    if (this.keys.w) this.dodgeDir.add(fwd);
    if (this.keys.s) this.dodgeDir.sub(fwd);
    if (this.keys.d) this.dodgeDir.add(right);
    if (this.keys.a) this.dodgeDir.sub(right);
    if (this.dodgeDir.lengthSq() === 0) this.dodgeDir.copy(fwd);
    this.dodgeDir.normalize();
    return true;
  }

  takeDamage(amount) {
    if (!this.isAlive || this.invulnTimer > 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.damageFlash = 1.0;
    if (this.health <= 0) this.isAlive = false;
    return true;
  }

  reset() {
    this.position.set(0, 0, 10);
    this.health = this.maxHealth;
    this.stamina = this.maxStamina;
    this.voidEnergy = 40;
    this.isAlive = true;
    this.attackTimer = 0;
    this.dodgeTimer = 0;
    this.comboStep = 0;
    this.damageFlash = 0;
    this.mesh.position.copy(this.position);
  }

  update(dt, cameraYaw, enemies) {
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 3);
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.dodgeCooldown > 0) this.dodgeCooldown -= dt;

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0 && this.attackTimer <= 0) {
        this.comboStep = 0;
      }
    }

    // Regenerate stamina slowly
    if (this.attackTimer <= 0 && this.dodgeTimer <= 0) {
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * 22);
    }

    // Movement
    let speed = 0;
    const move = new THREE.Vector3();

    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      move.copy(this.dodgeDir);
      speed = 16.5;
    } else if (this.attackTimer <= 0) {
      const fwd = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
      const right = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
      if (this.keys.w) move.add(fwd);
      if (this.keys.s) move.sub(fwd);
      if (this.keys.d) move.add(right);
      if (this.keys.a) move.sub(right);
      if (move.lengthSq() > 0) {
        move.normalize();
        const sprinting = this.keys.shift && this.stamina > 5;
        speed = this.walkSpeed * (sprinting ? this.sprintMultiplier : 1);
        if (sprinting) this.stamina = Math.max(0, this.stamina - dt * 14);
        this.facingYaw = Math.atan2(-move.x, -move.z);
      }
    }

    if (speed > 0) {
      this.position.x += move.x * speed * dt;
      this.position.z += move.z * speed * dt;
      this._resolveCollisions();
      this.walkCycle += dt * speed * 1.65;
      const swing = Math.sin(this.walkCycle) * 0.55;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    } else {
      this.leftLeg.rotation.x *= Math.max(0, 1 - dt * 10);
      this.rightLeg.rotation.x *= Math.max(0, 1 - dt * 10);
    }

    // Arena circular boundary
    const r = Math.hypot(this.position.x, this.position.z);
    if (r > this.arenaRadius - 1) {
      const s = (this.arenaRadius - 1) / r;
      this.position.x *= s;
      this.position.z *= s;
    }

    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facingYaw;

    // Attack swing animation & hit detection
    let hitAny = false;
    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      const t = 1 - this.attackTimer / this.attackDuration;
      const swingDir = this.comboStep % 2 === 0 ? -1 : 1;
      this.swordPivot.rotation.y = THREE.MathUtils.lerp(-1.2 * swingDir, 1.3 * swingDir, t);

      if (!this.attackHitApplied && t >= 0.32) {
        this.attackHitApplied = true;
        const dmg = this.isEclipseStrike ? 58 : this.comboStep === 3 ? 38 : 24;
        const range = this.isEclipseStrike ? 4.4 : 3.2;

        for (const enemy of enemies) {
          if (!enemy.isAlive) continue;
          const dist = this.position.distanceTo(enemy.position);
          if (dist <= range) {
            enemy.takeDamage(dmg, this.isEclipseStrike ? 1.2 : 0.4);
            this.voidEnergy = Math.min(this.maxVoid, this.voidEnergy + 14);
            hitAny = true;
          }
        }
      }
    } else {
      this.swordPivot.rotation.y *= Math.max(0, 1 - dt * 12);
    }

    if (this.slashArcLife > 0) {
      this.slashArcLife -= dt;
      this.slashArc.material.opacity = Math.max(0, this.slashArcLife / 0.22) * 0.72;
    } else {
      this.slashArc.material.opacity = 0;
    }

    return hitAny;
  }

  _resolveCollisions() {
    for (const box of this.colliders) {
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
        const dxMin = Math.abs(this.position.x - minX);
        const dxMax = Math.abs(maxX - this.position.x);
        const dzMin = Math.abs(this.position.z - minZ);
        const dzMax = Math.abs(maxZ - this.position.z);
        const m = Math.min(dxMin, dxMax, dzMin, dzMax);
        if (m === dxMin) this.position.x = minX;
        else if (m === dxMax) this.position.x = maxX;
        else if (m === dzMin) this.position.z = minZ;
        else this.position.z = maxZ;
      }
    }
  }
}
