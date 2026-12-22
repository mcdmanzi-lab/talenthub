import * as THREE from 'three';
import { ARENA } from './constants.js';

export class ThirdPersonCamera {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.yaw = 0;
    this.pitch = 0.22;
    this.sensitivity = 0.0022;
    this.distance = 6.2;
    this.shoulderOffset = 0.85;
    this.heightOffset = 2.1;

    this.baseFov = 62;
    this.sprintFov = 69;

    this.isLocked = false;
    this.isDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this._arrowLook = { left: false, right: false, up: false, down: false };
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
          // Pointer lock may be blocked in sandboxed iframes; drag/arrow fallback works.
        }
      }
    };

    this._onPointerLockChange = () => {
      this.isLocked = document.pointerLockElement === this.domElement;
    };

    this._onMouseDown = (e) => {
      if (e.button === 2 || (!this.isLocked && e.button === 0)) {
        this.isDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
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
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.yaw -= dx * this.sensitivity * 1.6;
        this.pitch += dy * this.sensitivity * 1.4;
      } else {
        return;
      }
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.35, 0.95);
    };

    this._onKeyDown = (e) => {
      if (e.code === 'ArrowLeft') this._arrowLook.left = true;
      if (e.code === 'ArrowRight') this._arrowLook.right = true;
      if (e.code === 'ArrowUp') this._arrowLook.up = true;
      if (e.code === 'ArrowDown') this._arrowLook.down = true;
    };

    this._onKeyUp = (e) => {
      if (e.code === 'ArrowLeft') this._arrowLook.left = false;
      if (e.code === 'ArrowRight') this._arrowLook.right = false;
      if (e.code === 'ArrowUp') this._arrowLook.up = false;
      if (e.code === 'ArrowDown') this._arrowLook.down = false;
    };

    this.domElement.addEventListener('click', this._onClick);
    this.domElement.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    document.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  dispose() {
    this.domElement.removeEventListener('click', this._onClick);
    this.domElement.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    document.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }

  update(dt, player) {
    // Arrow-key camera look fallback
    const turnSpeed = 2.2;
    if (this._arrowLook.left) this.yaw += turnSpeed * dt;
    if (this._arrowLook.right) this.yaw -= turnSpeed * dt;
    if (this._arrowLook.up) this.pitch = Math.max(-0.35, this.pitch - 1.4 * dt);
    if (this._arrowLook.down) this.pitch = Math.min(0.95, this.pitch + 1.4 * dt);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const horizontalDist = this.distance * Math.cos(this.pitch);
    const verticalDist = this.distance * Math.sin(this.pitch);

    this._desiredPos.set(
      player.position.x + Math.sin(this.yaw) * horizontalDist + rightX * this.shoulderOffset,
      player.position.y + this.heightOffset + verticalDist,
      player.position.z + Math.cos(this.yaw) * horizontalDist + rightZ * this.shoulderOffset
    );

    // Keep camera inside arena walls
    const margin = 0.8;
    const maxW = ARENA.WIDTH / 2 - margin;
    const maxD = ARENA.DEPTH / 2 - margin;
    this._desiredPos.x = THREE.MathUtils.clamp(this._desiredPos.x, -maxW, maxW);
    this._desiredPos.z = THREE.MathUtils.clamp(this._desiredPos.z, -maxD, maxD);
    this._desiredPos.y = Math.max(0.8, this._desiredPos.y);

    if (this._currentPos.lengthSq() === 0) {
      this._currentPos.copy(this._desiredPos);
    } else {
      const follow = 1 - Math.exp(-12 * dt);
      this._currentPos.lerp(this._desiredPos, follow);
    }

    this.camera.position.copy(this._currentPos);

    this._lookTarget.set(
      player.position.x + rightX * (this.shoulderOffset * 0.45),
      player.position.y + 1.55,
      player.position.z + rightZ * (this.shoulderOffset * 0.45)
    );
    this.camera.lookAt(this._lookTarget);

    // Subtle FOV kick while sprinting
    const targetFov = player.isSprinting ? this.sprintFov : this.baseFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 8));
      this.camera.updateProjectionMatrix();
    }
  }
}
