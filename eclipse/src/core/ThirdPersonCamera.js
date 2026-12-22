import * as THREE from 'three';

export class ThirdPersonCamera {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.yaw = 0;
    this.pitch = 0.28;
    this.distance = 6.8;
    this.heightOffset = 2.3;
    this.sensitivity = 0.0024;

    this.isLocked = false;
    this.isDragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.arrows = { left: false, right: false, up: false, down: false };

    this._currentPos = new THREE.Vector3();
    this._desiredPos = new THREE.Vector3();
    this._lookTarget = new THREE.Vector3();

    this._bindEvents();
  }

  _bindEvents() {
    this._onClick = () => {
      if (!this.isLocked && this.domElement.requestPointerLock) {
        try {
          const p = this.domElement.requestPointerLock();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch {
          // Drag/arrow fallback stays active in iframes
        }
      }
    };

    this._onLockChange = () => {
      this.isLocked = document.pointerLockElement === this.domElement;
    };

    this._onMouseDown = (e) => {
      if (!this.isLocked) {
        this.isDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    };

    this._onMouseUp = () => {
      this.isDragging = false;
    };

    this._onMouseMove = (e) => {
      if (this.isLocked) {
        this.yaw -= e.movementX * this.sensitivity;
        this.pitch += e.movementY * this.sensitivity;
      } else if (this.isDragging) {
        this.yaw -= (e.clientX - this.lastX) * this.sensitivity * 1.5;
        this.pitch += (e.clientY - this.lastY) * this.sensitivity * 1.2;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      } else {
        return;
      }
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.15, 0.9);
    };

    this._onKeyDown = (e) => {
      if (e.code === 'ArrowLeft') this.arrows.left = true;
      if (e.code === 'ArrowRight') this.arrows.right = true;
      if (e.code === 'ArrowUp') this.arrows.up = true;
      if (e.code === 'ArrowDown') this.arrows.down = true;
    };

    this._onKeyUp = (e) => {
      if (e.code === 'ArrowLeft') this.arrows.left = false;
      if (e.code === 'ArrowRight') this.arrows.right = false;
      if (e.code === 'ArrowUp') this.arrows.up = false;
      if (e.code === 'ArrowDown') this.arrows.down = false;
    };

    this.domElement.addEventListener('click', this._onClick);
    this.domElement.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    document.addEventListener('pointerlockchange', this._onLockChange);
    document.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  update(dt, player) {
    if (this.arrows.left) this.yaw += 2.2 * dt;
    if (this.arrows.right) this.yaw -= 2.2 * dt;
    if (this.arrows.up) this.pitch = Math.max(-0.15, this.pitch - 1.2 * dt);
    if (this.arrows.down) this.pitch = Math.min(0.9, this.pitch + 1.2 * dt);

    const hDist = this.distance * Math.cos(this.pitch);
    const vDist = this.distance * Math.sin(this.pitch);

    this._desiredPos.set(
      player.position.x + Math.sin(this.yaw) * hDist,
      player.position.y + this.heightOffset + vDist,
      player.position.z + Math.cos(this.yaw) * hDist
    );

    if (this._currentPos.lengthSq() === 0) {
      this._currentPos.copy(this._desiredPos);
    } else {
      this._currentPos.lerp(this._desiredPos, 1 - Math.exp(-10 * dt));
    }

    this.camera.position.copy(this._currentPos);
    this._lookTarget.set(player.position.x, player.position.y + 1.5, player.position.z);
    this.camera.lookAt(this._lookTarget);
  }
}
