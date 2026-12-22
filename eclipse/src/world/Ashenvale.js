import * as THREE from 'three';

function createGroundTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1b1922';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 22 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v - 1},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Flagstone cracks
  ctx.strokeStyle = 'rgba(8, 7, 12, 0.7)';
  ctx.lineWidth = 2;
  for (let y = 0; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  for (let x = 0; x < size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Ashenvale {
  constructor(scene) {
    this.scene = scene;
    this.arenaRadius = 32;
    this.colliders = [];
    this.group = new THREE.Group();

    this._setupAtmosphere();
    this._setupLighting();
    this._buildEclipseMoon();
    this._buildGround();
    this._buildRuins();
    this._buildTrees();
    this._buildBraziers();
    this._buildEmbers();

    this.scene.add(this.group);
  }

  _setupAtmosphere() {
    this.scene.background = new THREE.Color(0x09080f);
    this.scene.fog = new THREE.FogExp2(0x100d18, 0.02);
  }

  _setupLighting() {
    const hemi = new THREE.HemisphereLight(0x7c74a8, 0x1a1520, 0.65);
    this.scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0xc8c0e8, 1.45);
    moonLight.position.set(16, 36, -24);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.camera.near = 5;
    moonLight.shadow.camera.far = 100;
    const d = 34;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    this.scene.add(moonLight);

    // Subtle violet rim light from the Eclipse
    const eclipseRim = new THREE.DirectionalLight(0x7f4bff, 0.55);
    eclipseRim.position.set(-18, 18, -32);
    this.scene.add(eclipseRim);
  }

  _buildEclipseMoon() {
    // Black eclipsed moon with glowing silver-violet corona
    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(7.5, 48),
      new THREE.MeshBasicMaterial({ color: 0x050408, fog: false })
    );
    moon.position.set(0, 26, -68);
    this.group.add(moon);

    const corona = new THREE.Mesh(
      new THREE.RingGeometry(7.5, 9.2, 48),
      new THREE.MeshBasicMaterial({
        color: 0xb99cff,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        fog: false
      })
    );
    corona.position.set(0, 26, -68.2);
    this.group.add(corona);
  }

  _buildGround() {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(this.arenaRadius + 10, 64),
      new THREE.MeshStandardMaterial({
        map: createGroundTexture(),
        roughness: 0.9,
        metalness: 0.08
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    // Ancient ritual circle in center of battlefield
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(5.6, 5.95, 64),
      new THREE.MeshBasicMaterial({
        color: 0xc9a45c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.28
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.group.add(ring);
  }

  _buildRuins() {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x2c2936,
      roughness: 0.88,
      metalness: 0.12
    });

    const pillarCoords = [
      { x: -12, z: -12, h: 7.5 },
      { x: 12, z: -12, h: 6.2 },
      { x: -16, z: 6, h: 4.8 },
      { x: 16, z: 6, h: 8.2 },
      { x: -8, z: 18, h: 5.5 },
      { x: 8, z: 18, h: 4.2 }
    ];

    for (const p of pillarCoords) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, p.h, 8), stoneMat);
      col.position.set(p.x, p.h / 2, p.z);
      col.castShadow = true;
      col.receiveShadow = true;
      this.group.add(col);

      const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 2.4), stoneMat);
      base.position.set(p.x, 0.35, p.z);
      this.group.add(base);

      this.colliders.push(new THREE.Box3().setFromObject(base));
    }

    // Broken archway framing the Eclipse moon
    const archLeft = new THREE.Mesh(new THREE.BoxGeometry(1.6, 10, 1.6), stoneMat);
    archLeft.position.set(-5.2, 5, -21);
    archLeft.castShadow = true;
    this.group.add(archLeft);
    this.colliders.push(new THREE.Box3().setFromObject(archLeft));

    const archRight = new THREE.Mesh(new THREE.BoxGeometry(1.6, 10, 1.6), stoneMat);
    archRight.position.set(5.2, 5, -21);
    archRight.castShadow = true;
    this.group.add(archRight);
    this.colliders.push(new THREE.Box3().setFromObject(archRight));

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(12.6, 1.4, 1.9), stoneMat);
    lintel.position.set(0, 10.4, -21);
    lintel.castShadow = true;
    this.group.add(lintel);
  }

  _buildTrees() {
    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x1b171d,
      roughness: 0.95
    });

    const trees = [
      { x: -22, z: -6 },
      { x: 23, z: -8 },
      { x: -21, z: 14 },
      { x: 21, z: 15 }
    ];

    for (const t of trees) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 6.5, 7), barkMat);
      trunk.position.set(t.x, 3.25, t.z);
      trunk.rotation.z = (Math.random() - 0.5) * 0.16;
      trunk.castShadow = true;
      this.group.add(trunk);

      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 3.2, 6), barkMat);
      branch.position.set(t.x + 0.9, 5.2, t.z);
      branch.rotation.z = -0.9;
      this.group.add(branch);
    }
  }

  _buildBraziers() {
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x1e1d24,
      roughness: 0.55,
      metalness: 0.75
    });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff6b35 });

    const spots = [
      { x: -5.2, z: -15 },
      { x: 5.2, z: -15 },
      { x: -8, z: 2 },
      { x: 8, z: 2 }
    ];

    this.braziers = [];
    for (const s of spots) {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.3, 8), ironMat);
      stand.position.set(s.x, 0.65, s.z);
      stand.castShadow = true;
      this.group.add(stand);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 6), flameMat);
      flame.position.set(s.x, 1.6, s.z);
      this.group.add(flame);

      const light = new THREE.PointLight(0xff7738, 12, 16, 1.5);
      light.position.set(s.x, 2.0, s.z);
      this.scene.add(light);
      this.braziers.push({ flame, light, phase: Math.random() * Math.PI * 2 });
    }
  }

  _buildEmbers() {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 12;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xff9f5c,
      size: 0.14,
      transparent: true,
      opacity: 0.72
    });
    this.embers = new THREE.Points(geo, mat);
    this.group.add(this.embers);
  }

  update(dt, elapsed) {
    for (const b of this.braziers) {
      b.light.intensity = 11 + Math.sin(elapsed * 6 + b.phase) * 2.2;
      b.flame.scale.y = 0.9 + Math.sin(elapsed * 9 + b.phase) * 0.18;
    }

    const pos = this.embers.geometry.attributes.position.array;
    for (let i = 0; i < pos.length; i += 3) {
      pos[i + 1] += dt * 0.8;
      pos[i] += Math.sin(elapsed + i) * dt * 0.25;
      if (pos[i + 1] > 12) pos[i + 1] = 0.2;
    }
    this.embers.geometry.attributes.position.needsUpdate = true;
  }
}
