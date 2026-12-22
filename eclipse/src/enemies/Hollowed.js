import * as THREE from 'three';

export class Hollowed {
  constructor(scene, spawnPos) {
    this.scene = scene;
    this.name = 'HOLLOWED SENTINEL';
    this.maxHealth = 140;
    this.health = 140;
    this.isAlive = true;

    this.position = spawnPos.clone();
    this.speed = 3.6;
    this.attackRange = 2.6;
    this.state = 'CHASE'; // CHASE | WINDUP | ATTACK | RECOVER | STAGGER
    this.stateTimer = 0;
    this.hitFlash = 0;
    this.walkCycle = 0;

    this._baseColor = new THREE.Color(0x2a252d);
    this._flashColor = new THREE.Color(0xd93b30);

    this._buildMesh();
  }

  _buildMesh() {
    this.mesh = new THREE.Group();

    this.armorMat = new THREE.MeshStandardMaterial({
      color: this._baseColor,
      roughness: 0.58,
      metalness: 0.52
    });
    const rustMat = new THREE.MeshStandardMaterial({
      color: 0x4b2a24,
      roughness: 0.78,
      metalness: 0.35
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b4e });

    // Legs
    const makeLeg = (x) => {
      const g = new THREE.Group();
      g.position.set(x, 0.84, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.78, 8), this.armorMat);
      leg.position.y = -0.39;
      leg.castShadow = true;
      g.add(leg);
      return g;
    };
    this.leftLeg = makeLeg(-0.22);
    this.rightLeg = makeLeg(0.22);
    this.mesh.add(this.leftLeg, this.rightLeg);

    // Torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.78, 10), this.armorMat);
    torso.position.y = 1.28;
    torso.castShadow = true;
    this.mesh.add(torso);

    // Broken crown helmet
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), rustMat);
    head.position.set(0, 1.84, 0);
    head.castShadow = true;
    this.mesh.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), eyeMat);
    visor.position.set(0, 1.84, -0.2);
    this.mesh.add(visor);

    // Sword arm
    this.swordArm = new THREE.Group();
    this.swordArm.position.set(0.48, 1.42, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 1.75), rustMat);
    blade.position.set(0, -0.22, -0.95);
    blade.castShadow = true;
    this.swordArm.add(blade);
    this.mesh.add(this.swordArm);

    // Overhead health bar
    this.hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x0a080e, side: THREE.DoubleSide })
    );
    this.hpBg.position.set(0, 2.55, 0);
    this.mesh.add(this.hpBg);

    this.hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.34, 0.09),
      new THREE.MeshBasicMaterial({ color: 0xc92d3e, side: THREE.DoubleSide })
    );
    this.hpFill.position.z = 0.01;
    this.hpBg.add(this.hpFill);

    this.mesh.position.copy(this.position);
    this.scene.add(this.mesh);
  }

  takeDamage(amount, staggerPower = 0.4) {
    if (!this.isAlive) return;
    this.health = Math.max(0, this.health - amount);
    this.hitFlash = 0.14;
    const pct = this.health / this.maxHealth;
    this.hpFill.scale.x = Math.max(0.001, pct);
    this.hpFill.position.x = -0.67 * (1 - pct);

    if (staggerPower >= 1.0 && this.state !== 'WINDUP') {
      this.state = 'STAGGER';
      this.stateTimer = 0.55;
    }

    if (this.health <= 0) {
      this.isAlive = false;
      this.scene.remove(this.mesh);
    }
  }

  update(dt, player, camera) {
    if (!this.isAlive) return;

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      this.armorMat.color.copy(this._flashColor);
    } else {
      this.armorMat.color.copy(this._baseColor);
    }

    this.hpBg.lookAt(camera.position);

    const dx = player.position.x - this.position.x;
    const dz = player.position.z - this.position.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const dirX = dx / dist;
    const dirZ = dz / dist;

    this.mesh.rotation.y = Math.atan2(-dirX, -dirZ);

    if (this.state === 'STAGGER') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) this.state = 'CHASE';
    } else if (this.state === 'CHASE') {
      if (dist > this.attackRange) {
        this.position.x += dirX * this.speed * dt;
        this.position.z += dirZ * this.speed * dt;
        this.walkCycle += dt * 7;
        const swing = Math.sin(this.walkCycle) * 0.45;
        this.leftLeg.rotation.x = swing;
        this.rightLeg.rotation.x = -swing;
        this.swordArm.rotation.x *= Math.max(0, 1 - dt * 8);
      } else {
        this.state = 'WINDUP';
        this.stateTimer = 0.65; // clear telegraph before strike
      }
    } else if (this.state === 'WINDUP') {
      this.stateTimer -= dt;
      this.swordArm.rotation.x = THREE.MathUtils.lerp(this.swordArm.rotation.x, -1.25, dt * 8);
      if (this.stateTimer <= 0) {
        this.state = 'ATTACK';
        this.stateTimer = 0.22;
        if (dist <= this.attackRange + 0.85) {
          player.takeDamage(22);
        }
      }
    } else if (this.state === 'ATTACK') {
      this.stateTimer -= dt;
      this.swordArm.rotation.x = THREE.MathUtils.lerp(this.swordArm.rotation.x, 1.1, dt * 20);
      if (this.stateTimer <= 0) {
        this.state = 'RECOVER';
        this.stateTimer = 0.85;
      }
    } else if (this.state === 'RECOVER') {
      this.stateTimer -= dt;
      this.swordArm.rotation.x *= Math.max(0, 1 - dt * 6);
      if (this.stateTimer <= 0) this.state = 'CHASE';
    }

    this.mesh.position.copy(this.position);
  }
}
