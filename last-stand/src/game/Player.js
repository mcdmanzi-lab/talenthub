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
      color: 0x2f353d,
      roughness: 0.72,
      metalness: 0.18
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x1c2026,
      roughness: 0.5,
      metalness: 0.55
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xe87a2e,
      roughness: 0.4,
      metalness: 0.3,
      emissive: 0x5c2908,
      emissiveIntensity: 0.5
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0x9aa3ad,
      roughness: 0.65,
      metalness: 0.25
    });

    // Legs
    const legGeo = new THREE.BoxGeometry(0.24, 0.72, 0.24);
    this.leftLeg = new THREE.Mesh(legGeo, suitMat);
    this.leftLeg.position.set(-0.16, 0.36, 0);
    this.leftLeg.castShadow = true;
    this.mesh.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, suitMat);
    this.rightLeg.position.set(0.16, 0.36, 0);
    this.rightLeg.castShadow = true;
    this.mesh.add(this.rightLeg);

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.34), suitMat);
    torso.position.set(0, 1.06, 0);
    torso.castShadow = true;
    this.mesh.add(torso);

    // Tactical chest vest
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.48, 0.38), armorMat);
    vest.position.set(0, 1.1, 0);
    vest.castShadow = true;
    this.mesh.add(vest);

    // Orange shoulder strip / back beacon
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.08), accentMat);
    beacon.position.set(0, 1.24, 0.21);
    this.mesh.add(beacon);

    // Head & helmet
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), skinMat);
    head.position.set(0, 1.62, 0);
    head.castShadow = true;
    this.mesh.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.08), accentMat);
    visor.position.set(0, 1.64, -0.18);
    this.mesh.add(visor);

    // Arms
    const armGeo = new THREE.BoxGeometry(0.18, 0.56, 0.18);
    this.leftArm = new THREE.Mesh(armGeo, suitMat);
    this.leftArm.position.set(-0.42, 1.08, 0);
    this.leftArm.castShadow = true;
    this.mesh.add(this.leftArm);

    this.rightArm = new THREE.Mesh(armGeo, suitMat);
    this.rightArm.position.set(0.42, 1.08, -0.16);
    this.rightArm.rotation.x = Math.PI * 0.42;
    this.rightArm.castShadow = true;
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
