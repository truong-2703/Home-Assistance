// Căn hộ 3D · hình và chuyển động của thiết bị.
// Mỗi thiết bị có vị trí trong registry (twin: x, z, y, wall, w) được dựng thành một "visual":
//   { root, pick: Mesh[], set(state, attributes), tick(dt, time) }
// set() chỉ đặt trạng thái đích; tick() chạy mỗi khung hình để chuyển động mượt về trạng thái đó.
import * as THREE from './vendor/three.module.min.js';
import { BOUNDS, EXT_T, INT_T, WALL_H } from './twin-plan.js';

const DEG = Math.PI / 180;
const WARM = 0xffc37a;
// Hướng từ tường vào trong phòng, theo bức tường thiết bị gắn lên
const INWARD = { n: [0, 1], s: [0, -1], e: [-1, 0], w: [1, 0] };

const approach = (current, target, dt, speed) => current + (target - current) * (1 - Math.exp(-speed * dt));
const isOn = (state) => state === 'on';

// ---------------------------------------------------------------- texture dùng chung

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const TEX = {};
function tex(name) {
  if (TEX[name]) return TEX[name];
  const radial = (stops) => canvasTexture(128, 128, (ctx, S) => {
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  });
  const make = {
    glow: () => radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]),
    soft: () => radial([[0, 'rgba(255,255,255,0.9)'], [0.6, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]),
    wash: () => canvasTexture(4, 128, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, h, 0, 0);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }),
    screen: () => canvasTexture(512, 288, (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1b2a6b');
      sky.addColorStop(0.55, '#d2577a');
      sky.addColorStop(1, '#f6a65a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffe2a6';
      ctx.beginPath();
      ctx.arc(w * 0.62, h * 0.62, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a1f45';
      ctx.beginPath();
      ctx.moveTo(0, h);
      [[0, 0.72], [0.18, 0.55], [0.32, 0.7], [0.5, 0.5], [0.7, 0.74], [0.86, 0.6], [1, 0.7], [1, 1]]
        .forEach(([x, y]) => ctx.lineTo(x * w, y * h));
      ctx.fill();
      ctx.fillStyle = '#140f26';
      ctx.fillRect(0, h * 0.86, w, h * 0.14);
    }),
    ring: () => canvasTexture(128, 128, (ctx, S) => {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, S / 2 - 14, 0, Math.PI * 2);
      ctx.stroke();
    }),
    lockClosed: () => padlock(false),
    lockOpen: () => padlock(true),
  };
  TEX[name] = make[name]();
  return TEX[name];
}

function padlock(open) {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = 'rgba(12,20,32,0.82)';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (open) {
      ctx.arc(46, 52, 18, Math.PI, 0);
      ctx.lineTo(64, 58);
    } else {
      ctx.arc(64, 52, 18, Math.PI, 0);
      ctx.lineTo(82, 62);
      ctx.moveTo(46, 52);
      ctx.lineTo(46, 62);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(38, 60, 52, 38, 7);
    ctx.fill();
  });
}

// ---------------------------------------------------------------- tiện ích dựng

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...extra });

function part(group, geometry, material, x, y, z, cast = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function sprite(textureName, color, size, additive = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex(textureName), color, transparent: true, opacity: 0, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  }));
  s.scale.set(size, size, 1);
  return s;
}

// Khối vô hình giúp chạm trúng các thiết bị nhỏ dễ hơn
function hitBox(group, w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function led(group, x, y, z, r = 0.014) {
  const m = part(group, new THREE.SphereGeometry(r, 10, 8), std('#222', { emissive: '#000000' }), x, y, z, false);
  m.setColor = (hex, intensity = 2) => {
    m.material.emissive.set(hex);
    m.material.emissiveIntensity = intensity;
    m.material.color.set(hex === 0x000000 ? '#222' : hex);
  };
  return m;
}

// Gắn group lên tường: gốc ở mặt tường phía trong phòng, trục +z hướng vào phòng, trục x dọc theo tường.
function onWall(dev) {
  const [nx, nz] = INWARD[dev.wall] || INWARD.n;
  const exterior = dev.wall === 'n' || dev.wall === 's'
    ? dev.z === BOUNDS.z1 || dev.z === BOUNDS.z2
    : dev.x === BOUNDS.x1 || dev.x === BOUNDS.x2;
  const inset = (exterior ? EXT_T : INT_T) / 2;
  const g = new THREE.Group();
  g.position.set(dev.x + nx * inset, 0, dev.z + nz * inset);
  g.rotation.y = Math.atan2(nx, nz);
  g.userData.inset = inset;
  return g;
}

function atPoint(dev) {
  const g = new THREE.Group();
  g.position.set(dev.x, 0, dev.z);
  return g;
}

// Vũng sáng trên sàn, cắt theo sàn của khu để không tràn sang phòng bên cạnh
function lightPool(parent, rects, color, cx, cz, radius) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uCenter: { value: new THREE.Vector2(cx, cz) },
      uRadius: { value: radius },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0 },
    },
    vertexShader: `varying vec2 vXZ;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec2 uCenter; uniform float uRadius; uniform vec3 uColor; uniform float uOpacity; varying vec2 vXZ;
      void main() { float d = clamp(distance(vXZ, uCenter) / uRadius, 0.0, 1.0); gl_FragColor = vec4(uColor * uOpacity * pow(1.0 - d, 1.7), 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const [x1, z1, x2, z2] of rects) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-Math.PI / 2), material);
    m.position.set((x1 + x2) / 2, 0.035, (z1 + z2) / 2);
    m.renderOrder = 2;
    parent.add(m);
  }
  return material.uniforms.uOpacity;
}

// Hệ hạt đơn giản: mỗi hạt chạy vòng đời 0→1 rồi sinh lại
function particles(parent, count, { texture = 'soft', color, additive = true, life, spawn, velocity, size }) {
  const items = [];
  for (let i = 0; i < count; i++) {
    const s = sprite(texture, color, size[0], additive);
    s.renderOrder = 3;
    parent.add(s);
    const p = { s, t: i / count, from: new THREE.Vector3(), vel: new THREE.Vector3(), alive: false };
    items.push(p);
  }
  const reset = (p) => {
    p.from.copy(spawn());
    p.vel.copy(velocity());
    p.alive = true;
  };
  return (dt, amount, peak = 1) => {
    for (const p of items) {
      p.t += dt / life;
      if (p.t >= 1) {
        p.t %= 1;
        p.alive = false;
      }
      if (!p.alive) {
        if (amount < 0.02) {
          p.s.visible = false;
          continue;
        }
        reset(p);
      }
      p.s.visible = true;
      p.s.position.copy(p.from).addScaledVector(p.vel, p.t);
      const sz = size[0] + (size[1] - size[0]) * p.t;
      p.s.scale.set(sz, sz, 1);
      p.s.material.opacity = amount * peak * Math.sin(Math.PI * p.t);
    }
  };
}

// ---------------------------------------------------------------- đèn

function lightVisual(dev, ctx) {
  const icon = dev.icon || '';
  const rects = ctx.rectsOf(dev.area);
  let root;
  let pick;
  let emitter;
  let glow;
  let light;
  let pool;
  let max;

  if (icon.includes('led-strip') && dev.wall) {
    root = onWall(dev);
    const w = dev.w || 2;
    const y = dev.y ?? 0.46;
    const color = 0x8f7bff;
    emitter = part(root, new THREE.BoxGeometry(w, 0.025, 0.02), std('#30304a', { emissive: color, emissiveIntensity: 0 }), 0, y, 0.012, false);
    const wash = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.3, WALL_H - y),
      new THREE.MeshBasicMaterial({ map: tex('wash'), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    wash.position.set(0, y + (WALL_H - y) / 2, 0.006);
    root.add(wash);
    glow = wash;
    light = new THREE.PointLight(color, 0, 3.2, 1.5);
    light.position.set(0, 0.8, 0.5);
    root.add(light);
    pick = [emitter, hitBox(root, w, 0.2, 0.15, 0, y, 0.08)];
    pool = lightPool(ctx.scene, rects, color, dev.x + INWARD[dev.wall][0] * 0.6, dev.z + INWARD[dev.wall][1] * 0.6, 2.2);
    max = { light: 2.2, pool: 0.35, glow: 0.9, emissive: 3 };
  } else if (icon.includes('lamp')) {
    root = atPoint(dev);
    const y = dev.y ?? 0.46;
    part(root, new THREE.CylinderGeometry(0.06, 0.07, 0.03, 16), std('#3a3530'), 0, y + 0.015, 0);
    part(root, new THREE.CylinderGeometry(0.01, 0.01, 0.2, 8), std('#c8b28a', { metalness: 0.6 }), 0, y + 0.13, 0);
    emitter = part(root, new THREE.CylinderGeometry(0.08, 0.13, 0.16, 20, 1, true),
      std('#f3e6cf', { emissive: WARM, emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 0.9 }), 0, y + 0.27, 0);
    glow = sprite('glow', WARM, 0.9);
    glow.position.set(0, y + 0.27, 0);
    root.add(glow);
    light = new THREE.PointLight(WARM, 0, 2.6, 1.6);
    light.position.set(0, y + 0.3, 0);
    root.add(light);
    pick = [emitter, hitBox(root, 0.3, 0.4, 0.3, 0, y + 0.2, 0)];
    pool = lightPool(ctx.scene, rects, WARM, dev.x, dev.z, 1.5);
    max = { light: 1.6, pool: 0.45, glow: 0.8, emissive: 1.6 };
  } else {
    root = atPoint(dev);
    const y = dev.y ?? 1.36;
    part(root, new THREE.CylinderGeometry(0.24, 0.24, 0.045, 32), std('#f2f2f0', { roughness: 0.4 }), 0, y, 0);
    emitter = part(root, new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32), std('#fff8ea', { emissive: WARM, emissiveIntensity: 0 }), 0, y - 0.03, 0, false);
    glow = sprite('glow', WARM, 1.5);
    glow.position.set(0, y - 0.06, 0);
    root.add(glow);
    light = new THREE.PointLight(WARM, 0, 4.2, 1.3);
    light.position.set(0, y - 0.3, 0);
    root.add(light);
    pick = [emitter, hitBox(root, 0.55, 0.2, 0.55, 0, y, 0)];
    pool = lightPool(ctx.scene, rects, WARM, dev.x, dev.z, 2.8);
    max = { light: 3.2, pool: 0.5, glow: 0.85, emissive: 2.4 };
  }

  let target = 0;
  let level = 0;
  return {
    root,
    pick,
    set(state) { target = isOn(state) ? 1 : 0; },
    tick(dt) {
      level = approach(level, target, dt, 7);
      // Ban ngày phòng đã sáng: giảm vũng sáng và đèn điểm để sàn không bị cháy sáng
      const dim = 1 - 0.7 * ctx.daylight;
      emitter.material.emissiveIntensity = 0.02 + level * max.emissive;
      glow.material.opacity = level * max.glow;
      light.intensity = level * max.light * dim;
      light.visible = level > 0.01;
      pool.value = level * max.pool * dim;
    },
  };
}

// ---------------------------------------------------------------- rèm

function curtainVisual(dev) {
  const root = onWall(dev);
  const w = dev.w || 2;
  const h = 1.12;
  const fabric = std('#eadfcb', { roughness: 0.95, side: THREE.DoubleSide });
  const rod = part(root, new THREE.CylinderGeometry(0.015, 0.015, w + 0.3, 10).rotateZ(Math.PI / 2), std('#5b5f66', { metalness: 0.6 }), 0, 1.2, 0.1);

  const geometry = new THREE.PlaneGeometry(1, h, 40, 1).translate(0.5, 0, 0);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * Math.PI * 14) * 0.03);
  geometry.computeVertexNormals();

  const panels = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (w / 2 + 0.08), 0.06 + h / 2, 0.1);
    pivot.scale.x = -side;
    const m = new THREE.Mesh(geometry, fabric);
    m.castShadow = true;
    m.receiveShadow = true;
    pivot.add(m);
    root.add(pivot);
    return { pivot, mesh: m };
  });

  const closedWidth = w / 2 + 0.1;
  const openWidth = Math.max(0.2, w * 0.1);
  let target = 0;
  let open = 0;
  return {
    root,
    pick: [rod, ...panels.map((p) => p.mesh)],
    set(state) { target = state === 'open' || state === 'opening' ? 1 : 0; },
    tick(dt) {
      open = approach(open, target, dt, 2.2);
      const width = closedWidth + (openWidth - closedWidth) * open;
      for (const p of panels) p.mesh.scale.x = width;
    },
  };
}

// ---------------------------------------------------------------- điều hòa

function acVisual(dev, ctx) {
  const root = onWall(dev);
  const y = dev.y ?? 1.02;
  const body = part(root, new THREE.BoxGeometry(0.9, 0.27, 0.2), std('#f7f8f9', { roughness: 0.35 }), 0, y, 0.1);
  part(root, new THREE.BoxGeometry(0.8, 0.025, 0.01), std('#2a2e33'), 0, y - 0.1, 0.201, false);
  const louver = part(root, new THREE.BoxGeometry(0.8, 0.012, 0.07), std('#e8eaec'), 0, y - 0.13, 0.17, false);
  const lamp = led(root, 0.37, y - 0.07, 0.202);

  const flow = particles(root, 14, {
    color: 0x9fdcff,
    life: 1.6,
    spawn: () => new THREE.Vector3((Math.random() - 0.5) * 0.7, y - 0.14, 0.24),
    velocity: () => new THREE.Vector3((Math.random() - 0.5) * 0.3, -0.45 - Math.random() * 0.2, 0.9 + Math.random() * 0.3),
    size: [0.12, 0.45],
  });

  const [nx, nz] = INWARD[dev.wall] || INWARD.n;
  const cool = lightPool(ctx.scene, ctx.rectsOf(dev.area), 0x4fb6ff, dev.x + nx * 1.4, dev.z + nz * 1.4, 2.4);

  let on = false;
  let cooling = false;
  let level = 0;
  let louverOpen = 0;
  return {
    root,
    pick: [body],
    set(state, attrs) {
      on = !!state && !['off', 'unavailable', 'unknown'].includes(state);
      cooling = on && attrs?.hvac_action === 'cooling';
      lamp.setColor(!on ? 0x000000 : cooling ? 0x4cc3ff : 0x47d98a);
    },
    tick(dt) {
      level = approach(level, cooling ? 1 : 0, dt, 2);
      louverOpen = approach(louverOpen, on ? 1 : 0, dt, 3);
      louver.rotation.x = louverOpen * 0.7;
      flow(dt, level, 0.55);
      cool.value = level * 0.22;
    },
  };
}

// ---------------------------------------------------------------- TV

function tvVisual(dev) {
  const root = onWall(dev);
  const w = dev.w || 1.3;
  const h = w * 0.5625;
  const y = dev.y ?? 0.84;
  const frame = part(root, new THREE.BoxGeometry(w, h + 0.03, 0.04), std('#0d0f12', { roughness: 0.3 }), 0, y, 0.03);
  const screen = part(root, new THREE.PlaneGeometry(w - 0.04, h - 0.01),
    new THREE.MeshStandardMaterial({ color: '#050608', roughness: 0.15, emissive: '#ffffff', emissiveMap: tex('screen'), emissiveIntensity: 0 }),
    0, y, 0.051, false);
  const light = new THREE.PointLight(0x8fa8ff, 0, 3.6, 1.4);
  light.position.set(0, y, 0.7);
  root.add(light);
  let target = 0;
  let level = 0;
  return {
    root,
    pick: [frame, screen],
    set(state) { target = isOn(state) || state === 'playing' ? 1 : 0; },
    tick(dt, time) {
      level = approach(level, target, dt, 5);
      const flicker = 1 + Math.sin(time * 7.3) * 0.05 + Math.sin(time * 2.1) * 0.05;
      screen.material.emissiveIntensity = level * 1.1;
      light.intensity = level * 1.4 * flicker;
      light.visible = level > 0.01;
    },
  };
}

// ---------------------------------------------------------------- cửa chính + khóa

function doorVisual(dev, ctx) {
  const root = onWall(dev);
  const w = dev.w || 1;
  const pivot = new THREE.Group();
  pivot.position.set(-w / 2 + 0.02, 0, -root.userData.inset);
  root.add(pivot);
  const leafW = w - 0.04;
  const wood = std('#a87a50', { roughness: 0.55 });
  const leaf = part(pivot, new THREE.BoxGeometry(leafW, 1.2, 0.05), wood, leafW / 2, 0.61, 0);
  // Hai ô pa-nô nổi ở mặt trong cánh cửa cho dễ nhận ra là cửa
  for (const y of [0.33, 0.9]) part(pivot, new THREE.BoxGeometry(leafW - 0.22, 0.42, 0.012), std('#bf9068', { roughness: 0.5 }), leafW / 2, y, 0.03, false);
  const metal = std('#d5dade', { metalness: 0.85, roughness: 0.2 });
  part(pivot, new THREE.BoxGeometry(0.06, 0.2, 0.012), metal, leafW - 0.1, 0.66, 0.031, false);
  // Tay nắm gạt: xoay xuống rồi bật lên mỗi khi khóa/mở khóa
  const lever = new THREE.Group();
  lever.position.set(leafW - 0.1, 0.62, 0.06);
  pivot.add(lever);
  part(lever, new THREE.BoxGeometry(0.15, 0.025, 0.025), metal, -0.065, 0, 0);
  // Chốt khóa ở mép cánh cửa: thò vào khung khi khóa, rút vào khi mở khóa
  const bolt = part(pivot, new THREE.BoxGeometry(0.08, 0.04, 0.03), metal, leafW, 0.62, 0, false);
  const badge = part(pivot, new THREE.BoxGeometry(0.04, 0.04, 0.012), std('#222', { emissive: '#000' }), leafW - 0.1, 0.74, 0.04, false);

  const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('lockClosed'), depthWrite: false, transparent: true }));
  icon.position.set(0, 1.72, 0.2);
  icon.renderOrder = 4;
  root.add(icon);
  const halo = sprite('glow', 0x47d98a, 0.95);
  halo.position.copy(icon.position);
  root.add(halo);
  // Vòng sáng loang ra khi trạng thái khóa vừa đổi
  const burst = sprite('ring', 0x47d98a, 0.4);
  burst.position.copy(icon.position);
  burst.renderOrder = 5;
  root.add(burst);

  let openTarget = 0;
  let open = 0;
  let lockedTarget = 1;
  let locked = 1;
  let lastState = null;
  let change = 1; // 0 → 1 trong lúc chạy hiệu ứng đổi trạng thái khóa
  const visual = {
    root,
    pick: [leaf, icon, hitBox(root, w, 1.2, 0.3, 0, 0.6, 0)],
    set(state) {
      const isLocked = state === 'locked' || state === 'locking';
      const hex = state === 'jammed' ? 0xff5a4f : isLocked ? 0x47d98a : 0xffa63d;
      const map = tex(isLocked ? 'lockClosed' : 'lockOpen');
      if (icon.material.map !== map) {
        icon.material.map = map;
        icon.material.needsUpdate = true;
      }
      badge.material.emissive.set(hex);
      badge.material.emissiveIntensity = 2.5;
      halo.material.color.set(hex);
      burst.material.color.set(hex);
      lockedTarget = isLocked ? 1 : 0;
      // Lần đầu nạp trang thì đặt thẳng, không chạy hiệu ứng
      if (lastState === null) locked = lockedTarget;
      else if (state !== lastState) change = 0;
      lastState = state;
    },
    setOpen(on) { openTarget = on ? 1 : 0; },
    tick(dt, time) {
      open = approach(open, openTarget, dt, 3);
      pivot.rotation.y = -open * 78 * DEG;
      locked = approach(locked, lockedTarget, dt, 6);
      bolt.position.x = leafW - 0.04 + locked * 0.06;

      change = Math.min(1, change + dt / 0.9);
      const pop = change < 1 ? Math.sin(Math.PI * Math.min(1, change * 1.8)) : 0;
      const s = 0.42 * (1 + 0.45 * pop);
      icon.scale.set(s, s, 1);
      icon.position.y = 1.72 + Math.sin(time * 1.6) * 0.03 + pop * 0.12;
      lever.rotation.z = -pop * 0.7;
      burst.visible = change < 1;
      const b = 0.4 + change * 1.6;
      burst.scale.set(b, b, 1);
      burst.material.opacity = (1 - change) * 1.2;
      halo.material.opacity = 0.55 + Math.sin(time * 2.4) * 0.15 + pop * 0.6;
    },
  };
  ctx.doors.set(dev.area, visual);
  return visual;
}

// Cảm biến cửa không có hình riêng: điều khiển cánh cửa của khóa cùng khu vực
function doorContactVisual(dev, ctx) {
  return {
    root: null,
    pick: [],
    set(state) { ctx.doors.get(dev.area)?.setOpen(isOn(state)); },
    tick() {},
  };
}

// ---------------------------------------------------------------- công tắc, ổ cắm

function steam(root, y, spread) {
  return particles(root, 10, {
    color: 0xffffff,
    additive: false,
    life: 2,
    spawn: () => new THREE.Vector3((Math.random() - 0.5) * spread, y, (Math.random() - 0.5) * spread),
    velocity: () => new THREE.Vector3((Math.random() - 0.5) * 0.15, 0.55, (Math.random() - 0.5) * 0.15),
    size: [0.06, 0.3],
  });
}

function applianceVisual(dev) {
  const icon = dev.icon || '';
  const wallMounted = !!dev.wall;
  const root = wallMounted ? onWall(dev) : atPoint(dev);
  const y = dev.y ?? (wallMounted ? 0.98 : 0.9);
  let pick;
  let lamp;
  let glowAt;
  let puff = null;

  if (icon.includes('kettle')) {
    part(root, new THREE.CylinderGeometry(0.1, 0.1, 0.02, 20), std('#2a2d31'), 0, y + 0.01, 0);
    const body = part(root, new THREE.CylinderGeometry(0.07, 0.09, 0.2, 20), std('#c3c9cf', { metalness: 0.7, roughness: 0.25 }), 0, y + 0.12, 0);
    part(root, new THREE.BoxGeometry(0.03, 0.15, 0.06), std('#2a2d31'), 0.1, y + 0.13, 0);
    lamp = led(root, 0, y + 0.03, 0.095, 0.016);
    glowAt = new THREE.Vector3(0, y + 0.05, 0.1);
    puff = steam(root, y + 0.24, 0.05);
    pick = [body, hitBox(root, 0.3, 0.35, 0.3, 0, y + 0.15, 0)];
  } else if (icon.includes('pot-steam')) {
    const body = part(root, new THREE.CylinderGeometry(0.15, 0.14, 0.17, 24), std('#f5f4f0', { roughness: 0.35 }), 0, y + 0.085, 0);
    part(root, new THREE.SphereGeometry(0.15, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#e9e7e2', { roughness: 0.3 }), 0, y + 0.17, 0).scale.y = 0.45;
    lamp = led(root, 0, y + 0.1, 0.15, 0.016);
    glowAt = new THREE.Vector3(0, y + 0.1, 0.17);
    puff = steam(root, y + 0.25, 0.04);
    pick = [body, hitBox(root, 0.36, 0.35, 0.36, 0, y + 0.15, 0)];
  } else if (icon.includes('water-boiler')) {
    const body = part(root, new THREE.CylinderGeometry(0.17, 0.17, 0.68, 24).rotateZ(Math.PI / 2), std('#f7f7f5', { roughness: 0.35 }), 0, y, 0.19);
    lamp = led(root, 0.2, y - 0.05, 0.36, 0.018);
    glowAt = new THREE.Vector3(0.2, y - 0.05, 0.38);
    pick = [body];
  } else {
    const body = part(root, new THREE.BoxGeometry(0.12, 0.12, 0.05), std('#f2f2f2'), 0, y, 0.025);
    lamp = led(root, 0, y + 0.03, 0.052);
    glowAt = new THREE.Vector3(0, y + 0.03, 0.06);
    pick = [body, hitBox(root, 0.3, 0.3, 0.2, 0, y, 0.1)];
  }

  const glow = sprite('glow', 0xff7a3d, 0.5);
  glow.position.copy(glowAt);
  root.add(glow);

  let target = 0;
  let level = 0;
  return {
    root,
    pick,
    set(state) {
      target = isOn(state) ? 1 : 0;
      lamp.setColor(target ? 0xff6a2b : 0x000000, 3);
    },
    tick(dt) {
      level = approach(level, target, dt, 4);
      glow.material.opacity = level * 0.9;
      puff?.(dt, level, 0.35);
    },
  };
}

// ---------------------------------------------------------------- còi báo động

function sirenVisual(dev, ctx) {
  const root = onWall(dev);
  const y = dev.y ?? 1.05;
  part(root, new THREE.BoxGeometry(0.16, 0.05, 0.1), std('#e9e9e9'), 0, y - 0.04, 0.05);
  const dome = part(root, new THREE.SphereGeometry(0.08, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2),
    std('#b3261e', { emissive: 0xff2a1a, emissiveIntensity: 0, transparent: true, opacity: 0.9 }), 0, y, 0.0);
  const light = new THREE.PointLight(0xff2a1a, 0, 7, 1.2);
  light.position.set(0, y, 0.4);
  root.add(light);

  // Viền đỏ chạy quanh đỉnh tường bao khi còi kêu
  const frame = new THREE.Group();
  const frameMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const { x1, z1, x2, z2 } = BOUNDS;
  const t = EXT_T + 0.04;
  for (const [w, d, x, z] of [[x2 - x1 + t, t, 0, z1], [x2 - x1 + t, t, 0, z2], [t, z2 - z1, x1, 0], [t, z2 - z1, x2, 0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), frameMat);
    m.position.set(x, WALL_H + 0.02, z);
    frame.add(m);
  }
  ctx.scene.add(frame);

  let target = 0;
  let level = 0;
  return {
    root,
    pick: [dome, hitBox(root, 0.3, 0.3, 0.25, 0, y, 0.1)],
    set(state) { target = isOn(state) ? 1 : 0; },
    tick(dt, time) {
      level = approach(level, target, dt, 6);
      const pulse = 0.5 + 0.5 * Math.sin(time * 9);
      dome.material.emissiveIntensity = level * (0.5 + pulse * 3);
      light.intensity = level * pulse * 6;
      light.visible = level > 0.01;
      frameMat.opacity = level * (0.35 + pulse * 0.6);
    },
  };
}

// ---------------------------------------------------------------- cảm biến

function smokeVisual(dev, ctx) {
  const root = atPoint(dev);
  const y = dev.y ?? 1.3;
  const puck = part(root, new THREE.CylinderGeometry(0.1, 0.11, 0.035, 24), std('#fafafa'), 0, y, 0);
  const lamp = led(root, 0, y - 0.02, 0.07, 0.012);
  const alert = sprite('glow', 0xff3b30, 0.9);
  alert.position.set(0, y, 0);
  root.add(alert);
  const smoke = particles(root, 34, {
    color: 0x5d6268,
    additive: false,
    life: 3.4,
    // Khói bốc lên từ phía bếp nấu (lệch về góc tường so với đầu báo) rồi lan về phía đầu báo
    spawn: () => new THREE.Vector3(-1.2 + (Math.random() - 0.5) * 0.9, 0.9, 1.9 + (Math.random() - 0.5) * 1.0),
    velocity: () => new THREE.Vector3(0.35 + (Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 0.3, -0.4 + (Math.random() - 0.5) * 0.4),
    size: [0.45, 1.4],
  });
  let target = 0;
  let level = 0;
  return {
    root,
    pick: [puck, hitBox(root, 0.4, 0.3, 0.4, 0, y, 0)],
    set(state) { target = isOn(state) ? 1 : 0; },
    tick(dt, time) {
      level = approach(level, target, dt, 1.5);
      const blink = Math.sin(time * 8) > 0 ? 1 : 0;
      lamp.setColor(target && blink ? 0xff3b30 : 0x000000, 3);
      alert.material.opacity = level * (0.3 + 0.5 * blink);
      smoke(dt, level, 0.7);
    },
  };
}

function gasVisual(dev) {
  const root = atPoint(dev);
  const y = dev.y ?? 0.3;
  const body = part(root, new THREE.BoxGeometry(0.08, 0.12, 0.05), std('#fafafa'), 0, y, 0);
  const lamp = led(root, 0, y + 0.03, 0.027, 0.01);
  const haze = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0xd4ff4f, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  // Vầng gas tỏa ra phía trong phòng, đủ nhỏ để không lọt ra ngoài tường
  haze.position.set(0.9, 0.2, -0.9);
  haze.scale.set(0.9, 0.4, 0.9);
  haze.renderOrder = 3;
  root.add(haze);
  let target = 0;
  let level = 0;
  return {
    root,
    pick: [body, hitBox(root, 0.3, 0.3, 0.3, 0, y, 0)],
    set(state) { target = isOn(state) ? 1 : 0; },
    tick(dt, time) {
      level = approach(level, target, dt, 1.5);
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.5);
      haze.material.opacity = level * (0.14 + pulse * 0.14);
      haze.visible = level > 0.01;
      const s = 0.8 + pulse * 0.15;
      haze.scale.set(s, 0.4, s);
      lamp.setColor(target && Math.sin(time * 8) > 0 ? 0xffd23f : 0x000000, 3);
    },
  };
}

function motionVisual(dev) {
  const root = atPoint(dev);
  const y = dev.y ?? 1.3;
  const puck = part(root, new THREE.SphereGeometry(0.07, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std('#fafafa'), 0, y, 0);
  const lamp = led(root, 0, y - 0.06, 0, 0.012);
  const rings = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x4fd1ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.position.y = 0.04;
    m.userData.phase = i / 3;
    m.renderOrder = 2;
    root.add(m);
    return m;
  });
  let target = 0;
  let level = 0;
  return {
    root,
    pick: [puck, hitBox(root, 0.3, 0.3, 0.3, 0, y, 0)],
    set(state) {
      target = isOn(state) ? 1 : 0;
      lamp.setColor(target ? 0x4fd1ff : 0x000000, 3);
    },
    tick(dt, time) {
      level = approach(level, target, dt, 4);
      for (const r of rings) {
        const p = (time * 0.6 + r.userData.phase) % 1;
        const s = 0.15 + p * 0.85;
        r.scale.set(s, 1, s);
        r.material.opacity = level * (1 - p) * 0.8;
        r.visible = level > 0.01;
      }
    },
  };
}

// ---------------------------------------------------------------- chọn loại

/**
 * Dựng visual cho một thiết bị trong cấu hình. Trả về null nếu thiết bị không có hình trong cảnh.
 * ctx: { scene, rectsOf(areaId), doors: Map, daylight: 0 (đêm) … 1 (trưa), cảnh cập nhật liên tục }
 */
export function createVisual(dev, ctx) {
  const domain = dev.id.split('.')[0];
  if (domain === 'binary_sensor' && dev.cls === 'door') return doorContactVisual(dev, ctx);
  if (dev.x == null || dev.z == null) return null;
  switch (domain) {
    case 'light': return lightVisual(dev, ctx);
    case 'cover': return curtainVisual(dev, ctx);
    case 'climate': return acVisual(dev, ctx);
    case 'media_player': return tvVisual(dev, ctx);
    case 'lock': return doorVisual(dev, ctx);
    case 'switch': return (dev.icon || '').includes('alarm') ? sirenVisual(dev, ctx) : applianceVisual(dev, ctx);
    case 'binary_sensor':
      if (dev.cls === 'smoke') return smokeVisual(dev, ctx);
      if (dev.cls === 'gas') return gasVisual(dev, ctx);
      if (dev.cls === 'motion' || dev.cls === 'occupancy') return motionVisual(dev, ctx);
      return null;
    default: return null;
  }
}
