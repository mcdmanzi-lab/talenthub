import * as THREE from 'three';
import { ARENA } from './constants.js';

export class Player {
  constructor(scene, colliders) {
    this.scene = scene;
    this.colliders = colliders;

    this.radius = 0.52;
    this.height = 1.85;
    this.walkSpeed = 7.2;
    this.sprintMultiplier = 1.55;
    this.jumpForce = 8.4;
    this.gravity = 22.0;

    // Health system
    this.maxHealth = 100;
    this.health = 100;
    this.isAlive = true;
    this.damageFlash = 0;

    this.position = new THREE.Vector3(0, 0, 10);
    this.velocity = new THREE.Vector3();
    this.isGrounded = true;
    this.facingYaw = 0;
    this.isSprinting = false;
    this.isMoving = false;
    this.walkCycle = 0;

    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
      jump: false
    };

    this._moveDir = new THREE.Vector3();
    this._forwardVec = new THREE.Vector3();
    this._rightVec = new THREE.Vector3();

    this._buildMesh();
    this._bindInputs();
  }

  _buildMesh() {
    this.mesh = new THREE.Group();

    const suitMat = new THREE.MeshStandardMaterial({
      color: 0x262c34,
      roughness: 0.78,
      metalness: 0.2
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x161a20,
      roughness: 0.42,
      metalness: 0.65
    });
    const gearMat = new THREE.MeshStandardMaterial({
      color: 0x3b424c,
      roughness: 0.6,
      metalness: 0.45
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xe87a2e,
      roughness: 0.25,
      metalness: 0.4,
      emissive: 0xe87a2e,
      emissiveIntensity: 0.9
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0x8f99a3,
      roughness: 0.55,
      metalness: 0.35
    });

    // Legs (hip pivots for natural swing)
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.17, 0.78, 0);
    const thighGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.38, 10);
    const shinGeo = new THREE.CylinderGeometry(0.09, 0.075, 0.36, 10);
    const kneeGeo = new THREE.SphereGeometry(0.095, 10, 8);
    const bootGeo = new THREE.BoxGeometry(0.18, 0.14, 0.3);

    const buildLeg = (group) => {
      const thigh = new THREE.Mesh(thighGeo, suitMat);
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      group.add(thigh);
      const knee = new THREE.Mesh(kneeGeo, armorMat);
      knee.position.set(0, -0.38, -0.02);
      group.add(knee);
      const shin = new THREE.Mesh(shinGeo, gearMat);
      shin.position.y = -0.56;
      shin.castShadow = true;
      group.add(shin);
      const boot = new THREE.Mesh(bootGeo, armorMat);
      boot.position.set(0, -0.71, -0.04);
      boot.castShadow = true;
      group.add(boot);
    };
    buildLeg(this.leftLeg);
    this.mesh.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.17, 0.78, 0);
    buildLeg(this.rightLeg);
    this.mesh.add(this.rightLeg);

    // Waist / tactical belt & pouches
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.2, 12), armorMat);
    pelvis.position.set(0, 0.82, 0);
    pelvis.castShadow = true;
    this.mesh.add(pelvis);

    const pouchGeo = new THREE.BoxGeometry(0.12, 0.14, 0.1);
    const pouchL = new THREE.Mesh(pouchGeo, gearMat);
    pouchL.position.set(-0.26, 0.84, 0);
    this.mesh.add(pouchL);
    const pouchR = new THREE.Mesh(pouchGeo, gearMat);
    pouchR.position.set(0.26, 0.84, 0);
    this.mesh.add(pouchR);

    // Torso & armored chest rig
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.56, 12), suitMat);
    torso.position.set(0, 1.18, 0);
    torso.castShadow = true;
    this.mesh.add(torso);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.34), armorMat);
    chestPlate.position.set(0, 1.22, -0.04);
    chestPlate.castShadow = true;
    this.mesh.add(chestPlate);

    // Shoulder pauldrons
    const pauldronGeo = new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65);
    const pauldronL = new THREE.Mesh(pauldronGeo, armorMat);
    pauldronL.position.set(-0.37, 1.37, 0);
    pauldronL.rotation.z = 0.4;
    this.mesh.add(pauldronL);
    const pauldronR = new THREE.Mesh(pauldronGeo, armorMat);
    pauldronR.position.set(0.37, 1.37, 0);
    pauldronR.rotation.z = -0.4;
    this.mesh.add(pauldronR);

    // Backpack with orange status beacon
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.2), gearMat);
    pack.position.set(0, 1.22, 0.22);
    pack.castShadow = true;
    this.mesh.add(pack);
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.05), accentMat);
    beacon.position.set(0, 1.34, 0.33);
    this.mesh.add(beacon);

    // Neck & sculpted helmet
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 10), armorMat);
    neck.position.set(0, 1.5, 0);
    this.mesh.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), skinMat);
    head.position.set(0, 1.66, 0);
    head.castShadow = true;
    this.mesh.add(head);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      armorMat
    );
    helmet.position.set(0, 1.67, 0.01);
    helmet.castShadow = true;
    this.mesh.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.085, 0.1), accentMat);
    visor.position.set(0, 1.66, -0.17);
    this.mesh.add(visor);

    // Arms (shoulder pivots)
    const armUpperGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.32, 8);
    const armLowerGeo = new THREE.CylinderGeometry(0.068, 0.06, 0.28, 8);

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.39, 1.36, 0);
    const lUpper = new THREE.Mesh(armUpperGeo, suitMat);
    lUpper.position.y = -0.16;
    lUpper.castShadow = true;
    this.leftArm.add(lUpper);
    const lLower = new THREE.Mesh(armLowerGeo, armorMat);
    lLower.position.set(0, -0.4, -0.06);
    lLower.rotation.x = 0.35;
    this.leftArm.add(lLower);
    this.mesh.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.39, 1.36, -0.04);
    this.rightArm.rotation.x = Math.PI * 0.38;
    const rUpper = new THREE.Mesh(armUpperGeo, suitMat);
    rUpper.position.y = -0.16;
    rUpper.castShadow = true;
    this.rightArm.add(rUpper);
    const rLower = new THREE.Mesh(armLowerGeo, armorMat);
    rLower.position.y = -0.4;
    this.rightArm.add(rLower);
    this.mesh.add(this.rightArm);

    this.mesh.position.copy(this.position);
    this.scene.add(this.mesh);
  }

  _bindInputs() {
    this._onKeyDown = (e) => {
      switch (e.code) {
        case 'KeyW': this.keys.forward = true; break;
        case 'KeyS': this.keys.backward = true; break;
        case 'KeyA': this.keys.left = true; break;
        case 'KeyD': this.keys.right = true; break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.keys.sprint = true;
          break;
        case 'Space':
          this.keys.jump = true;
          break;
      }
    };

    this._onKeyUp = (e) => {
      switch (e.code) {
        case 'KeyW': this.keys.forward = false; break;
        case 'KeyS': this.keys.backward = false; break;
        case 'KeyA': this.keys.left = false; break;
        case 'KeyD': this.keys.right = false; break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.keys.sprint = false;
          break;
        case 'Space':
          this.keys.jump = false;
          break;
      }
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }

  takeDamage(amount) {
    if (!this.isAlive) return;
    this.health = Math.max(0, this.health - amount);
    this.damageFlash = 1.0;
    if (this.health <= 0) {
      this.isAlive = false;
    }
  }

  heal(amount) {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  reset() {
    this.position.set(0, 0, 10);
    this.velocity.set(0, 0, 0);
    this.isGrounded = true;
    this.health = this.maxHealth;
    this.isAlive = true;
    this.damageFlash = 0;
    this.mesh.position.copy(this.position);
  }

  update(dt, cameraYaw) {
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 3.5);
    }
    // Camera-relative horizontal directions
    this._forwardVec.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    this._rightVec.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));

    this._moveDir.set(0, 0, 0);
    if (this.keys.forward) this._moveDir.add(this._forwardVec);
    if (this.keys.backward) this._moveDir.sub(this._forwardVec);
    if (this.keys.right) this._moveDir.add(this._rightVec);
    if (this.keys.left) this._moveDir.sub(this._rightVec);

    this.isMoving = this._moveDir.lengthSq() > 0;
    this.isSprinting = this.isMoving && this.keys.sprint && this.isGrounded;

    const targetSpeed = this.walkSpeed * (this.isSprinting ? this.sprintMultiplier : 1);
    if (this.isMoving) {
      this._moveDir.normalize();
      this.velocity.x = this._moveDir.x * targetSpeed;
      this.velocity.z = this._moveDir.z * targetSpeed;
    } else {
      const damping = Math.min(1, dt * 14);
      this.velocity.x *= 1 - damping;
      this.velocity.z *= 1 - damping;
    }

    // Smoothly orient player toward camera yaw
    this.facingYaw = cameraYaw;
    this.mesh.rotation.y = this.facingYaw;

    // Jump & gravity
    if (this.keys.jump && this.isGrounded) {
      this.velocity.y = this.jumpForce;
      this.isGrounded = false;
    }
    this.velocity.y -= this.gravity * dt;

    // Move X and resolve collisions
    this.position.x += this.velocity.x * dt;
    this._resolveHorizontalCollisions('x');

    // Move Z and resolve collisions
    this.position.z += this.velocity.z * dt;
    this._resolveHorizontalCollisions('z');

    // Clamp to arena bounds
    const maxW = ARENA.WIDTH / 2 - this.radius;
    const maxD = ARENA.DEPTH / 2 - this.radius;
    this.position.x = THREE.MathUtils.clamp(this.position.x, -maxW, maxW);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -maxD, maxD);

    // Move Y and clamp to ground
    this.position.y += this.velocity.y * dt;
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.velocity.y = 0;
      this.isGrounded = true;
    }

    // Update mesh transform & limb animation
    this.mesh.position.copy(this.position);
    this._animateLimbs(dt);
  }

  _resolveHorizontalCollisions(axis) {
    const pMinY = this.position.y + 0.05;
    const pMaxY = this.position.y + this.height;

    for (const box of this.colliders) {
      // Skip if vertically clear of obstacle
      if (pMaxY <= box.min.y || pMinY >= box.max.y) continue;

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
          if (this.velocity.x > 0) this.position.x = minX;
          else if (this.velocity.x < 0) this.position.x = maxX;
          this.velocity.x = 0;
        } else {
          if (this.velocity.z > 0) this.position.z = minZ;
          else if (this.velocity.z < 0) this.position.z = maxZ;
          this.velocity.z = 0;
        }
      }
    }
  }

  _animateLimbs(dt) {
    if (this.isMoving && this.isGrounded) {
      const rate = this.isSprinting ? 14 : 9.5;
      this.walkCycle += dt * rate;
      const swing = Math.sin(this.walkCycle) * (this.isSprinting ? 0.68 : 0.48);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.65;
    } else {
      const lerp = Math.min(1, dt * 10);
      this.leftLeg.rotation.x *= 1 - lerp;
      this.rightLeg.rotation.x *= 1 - lerp;
      this.leftArm.rotation.x *= 1 - lerp;
    }
  }
}
