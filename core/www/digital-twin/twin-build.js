// Căn hộ 3D · dựng phần tĩnh: nền, sàn, tường, cửa sổ, nội thất, ban công.
// Texture sàn vẽ bằng canvas nên không cần file ảnh.
import * as THREE from './vendor/three.module.min.js';
import { BOUNDS, WALL_H, EXT_T, INT_T, WALLS, BALCONY, FURNITURE } from './twin-plan.js';

const DEG = Math.PI / 180;

// ---------------------------------------------------------------- vật liệu

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...extra });

const MAT = {
  wall: std('#f1ece4', { roughness: 0.92 }),
  wallCap: std('#363c45', { roughness: 0.9 }),
  slab: std('#d9d3c9', { roughness: 0.95 }),
  sill: std('#f7f5f1', { roughness: 0.6 }),
  frame: std('#4a4f57', { roughness: 0.5, metalness: 0.3 }),
  glass: new THREE.MeshStandardMaterial({
    color: '#cfeaf5', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, depthWrite: false,
  }),
  threshold: std('#9a8f80'),
  fabric: std('#5f7383', { roughness: 0.95 }),
  fabricLight: std('#e3d6c2', { roughness: 0.95 }),
  accent: std('#c97b4a', { roughness: 0.9 }),
  accent2: std('#e6b85c', { roughness: 0.9 }),
  wood: std('#9b7350', { roughness: 0.65 }),
  woodDark: std('#6b4f38', { roughness: 0.65 }),
  white: std('#f4f1ec', { roughness: 0.55 }),
  cabinet: std('#ece6dc', { roughness: 0.6 }),
  stoneTop: std('#d8d4cc', { roughness: 0.3 }),
  metal: std('#a7afb6', { roughness: 0.3, metalness: 0.7 }),
  dark: std('#26292e', { roughness: 0.5 }),
  black: std('#111316', { roughness: 0.25, metalness: 0.2 }),
  porcelain: std('#fbfbf9', { roughness: 0.25 }),
  pot: std('#d8c8b2', { roughness: 0.85 }),
  leaf: std('#4f8d5c', { roughness: 0.85, flatShading: true }),
  leaf2: std('#6aa86b', { roughness: 0.85, flatShading: true }),
  sheet: std('#fbfaf7', { roughness: 0.95 }),
  headboard: std('#c9b9a4', { roughness: 0.95 }),
  appliance: std('#dfe3e6', { roughness: 0.35, metalness: 0.25 }),
};

// ---------------------------------------------------------------- texture canvas

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shade = (hex, amount) => new THREE.Color(hex).offsetHSL(0, 0, amount).getStyle();

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function woodTexture(base, seed) {
  const rand = rng(seed);
  return canvasTexture(512, (ctx, S) => {
    const rows = 10;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rand() * S * 0.5;
      while (x < S) {
        const len = S * (0.35 + rand() * 0.4);
        ctx.fillStyle = shade(base, (rand() - 0.5) * 0.09);
        ctx.fillRect(x, r * rh, len, rh);
        for (let k = 0; k < 7; k++) {
          const y = r * rh + rand() * rh;
          ctx.strokeStyle = `rgba(70,40,15,${0.05 + rand() * 0.08})`;
          ctx.lineWidth = 0.6 + rand();
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.bezierCurveTo(x + len * 0.3, y + (rand() - 0.5) * 6, x + len * 0.7, y + (rand() - 0.5) * 6, x + len, y);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(45,28,12,0.45)';
        ctx.fillRect(x, r * rh, 1.5, rh);
        x += len;
      }
      ctx.fillStyle = 'rgba(45,28,12,0.4)';
      ctx.fillRect(0, r * rh, S, 1.5);
    }
  });
}

function tileTexture(base, grout, n, seed, mottled = false) {
  const rand = rng(seed);
  return canvasTexture(512, (ctx, S) => {
    ctx.fillStyle = grout;
    ctx.fillRect(0, 0, S, S);
    const t = S / n;
    const g = Math.max(1.5, S / 260);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        ctx.fillStyle = shade(base, (rand() - 0.5) * 0.05);
        ctx.fillRect(i * t + g, j * t + g, t - 2 * g, t - 2 * g);
        if (mottled) {
          for (let k = 0; k < 40; k++) {
            ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '90,80,70'},${0.04 + rand() * 0.05})`;
            const r = 2 + rand() * t * 0.12;
            ctx.beginPath();
            ctx.arc(i * t + rand() * t, j * t + rand() * t, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  });
}

const FLOORS = {
  wood: { make: () => woodTexture('#b88a5f', 11), size: 2.4, roughness: 0.62 },
  wood_light: { make: () => woodTexture('#dcbf95', 23), size: 2.4, roughness: 0.62 },
  tile: { make: () => tileTexture('#e1ddd5', '#b9b2a6', 4, 5), size: 2.4, roughness: 0.4 },
  tile_small: { make: () => tileTexture('#d3e3e5', '#a7bec1', 8, 7), size: 2, roughness: 0.35 },
  stone: { make: () => tileTexture('#cfc7ba', '#ada393', 2, 3, true), size: 1.6, roughness: 0.5 },
};

// ---------------------------------------------------------------- hình khối

function mesh(geometry, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

// Thêm hộp w×h×d vào group, tâm (x, y, z)
function box(group, w, h, d, material, x, y, z, opts) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), material, opts);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function cyl(group, rTop, rBottom, h, material, x, y, z, segments = 20, opts) {
  const m = mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), material, opts);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function legs(group, w, d, h, material, inset = 0.04, r = 0.018) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      cyl(group, r, r, h, material, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset), 8);
    }
  }
}

// ---------------------------------------------------------------- nội thất
// Mỗi hàm dựng trong hệ tọa độ riêng: tâm ở gốc, mặt trước nhìn về +z.

const BUILDERS = {
  rug(g, { w, d, color }) {
    box(g, w, 0.012, d, std(color, { roughness: 1 }), 0, 0.009, 0, { cast: false });
  },
  roundRug(g, { r, color }) {
    cyl(g, r, r, 0.012, std(color, { roughness: 1 }), 0, 0.009, 0, 40, { cast: false });
  },
  sofa(g, { w = 2.2 }) {
    box(g, w, 0.22, 0.88, MAT.fabric, 0, 0.17, 0);
    const n = w > 1.6 ? 3 : 1;
    const cw = (w - 0.32) / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.16 + cw * (i + 0.5);
      box(g, cw - 0.02, 0.12, 0.62, MAT.fabric, x, 0.34, 0.1);
      const back = box(g, cw - 0.05, 0.34, 0.14, MAT.fabricLight, x, 0.55, -0.2);
      back.rotation.x = -0.18;
    }
    box(g, w, 0.44, 0.2, MAT.fabric, 0, 0.44, -0.34);
    for (const s of [-1, 1]) box(g, 0.16, 0.48, 0.88, MAT.fabric, s * (w / 2 - 0.08), 0.3, 0);
    if (n > 1) {
      for (const [s, m] of [[-1, MAT.accent], [1, MAT.accent2]]) {
        const p = box(g, 0.34, 0.3, 0.1, m, s * (w / 2 - 0.42), 0.55, -0.1);
        p.rotation.set(-0.25, s * 0.2, s * 0.08);
      }
    }
  },
  armchair(g) {
    BUILDERS.sofa(g, { w: 0.95 });
  },
  coffeeTable(g) {
    box(g, 0.62, 0.04, 1.1, MAT.wood, 0, 0.38, 0);
    box(g, 0.56, 0.02, 1.0, MAT.woodDark, 0, 0.12, 0);
    legs(g, 0.62, 1.1, 0.36, MAT.dark);
    cyl(g, 0.07, 0.05, 0.16, MAT.porcelain, 0.05, 0.48, -0.25, 16);
    box(g, 0.22, 0.04, 0.3, MAT.accent, -0.08, 0.42, 0.22);
    box(g, 0.2, 0.03, 0.26, MAT.white, -0.08, 0.455, 0.22);
  },
  tvUnit(g, { w = 2 }) {
    box(g, w, 0.36, 0.4, MAT.wood, 0, 0.24, 0);
    box(g, w - 0.04, 0.02, 0.01, MAT.woodDark, 0, 0.24, 0.205, { cast: false });
    legs(g, w, 0.4, 0.06, MAT.dark, 0.08);
    cyl(g, 0.05, 0.06, 0.2, MAT.porcelain, w / 2 - 0.2, 0.52, 0, 14);
    box(g, 0.25, 0.08, 0.18, MAT.dark, -w / 2 + 0.25, 0.46, 0);
  },
  plant(g, { s = 1 }) {
    cyl(g, 0.15 * s, 0.11 * s, 0.3 * s, MAT.pot, 0, 0.15 * s, 0, 16);
    const leaves = [[0, 0.5, 0, 0.2], [0.09, 0.62, 0.04, 0.15], [-0.08, 0.66, -0.03, 0.14], [0.02, 0.78, -0.05, 0.12]];
    leaves.forEach(([x, y, z, r], i) => {
      const m = mesh(new THREE.IcosahedronGeometry(r * s, 0), i % 2 ? MAT.leaf2 : MAT.leaf);
      m.position.set(x * s, y * s, z * s);
      m.rotation.set(i, i * 2, 0);
      g.add(m);
    });
  },
  shelf(g, { w = 0.9 }) {
    box(g, w, 1.0, 0.3, MAT.white, 0, 0.5, 0);
    const colors = ['#c97b4a', '#5f7383', '#e6b85c', '#7a9a7e', '#b5534a', '#3e4a5c'];
    const rand = rng(31);
    for (const y of [0.22, 0.55, 0.86]) {
      box(g, w - 0.06, 0.02, 0.26, MAT.wood, 0, y - 0.1, 0.02);
      let x = -w / 2 + 0.06;
      while (x < w / 2 - 0.12) {
        const bw = 0.04 + rand() * 0.04;
        const bh = 0.14 + rand() * 0.08;
        box(g, bw, bh, 0.2, std(colors[Math.floor(rand() * colors.length)]), x + bw / 2, y - 0.09 + bh / 2, 0.03, { cast: false });
        x += bw + 0.005;
      }
    }
  },
  counter(g, { w, d }) {
    box(g, w, 0.84, d, MAT.cabinet, 0, 0.42, 0);
    box(g, w + 0.02, 0.04, d + 0.02, MAT.stoneTop, 0, 0.86, 0);
  },
  sink(g) {
    box(g, 0.55, 0.012, 0.42, MAT.metal, 0, 0.886, 0, { cast: false });
    box(g, 0.47, 0.012, 0.34, MAT.dark, 0, 0.89, 0.01, { cast: false });
    cyl(g, 0.015, 0.015, 0.22, MAT.metal, 0, 0.99, -0.2, 8);
    const spout = cyl(g, 0.012, 0.012, 0.14, MAT.metal, 0, 1.09, -0.14, 8);
    spout.rotation.x = Math.PI / 2;
  },
  stove(g) {
    box(g, 0.6, 0.012, 0.5, MAT.black, 0, 0.886, 0, { cast: false });
    for (const [x, z, r] of [[-0.14, -0.1, 0.09], [0.14, 0.1, 0.07]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 28), MAT.dark);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 0.895, z);
      g.add(ring);
    }
    const pan = cyl(g, 0.11, 0.1, 0.06, MAT.dark, -0.14, 0.93, -0.1, 18);
    pan.castShadow = true;
  },
  fridge(g) {
    box(g, 0.68, 1.15, 0.66, MAT.appliance, 0, 0.575, 0);
    box(g, 0.66, 0.008, 0.01, MAT.dark, 0, 0.78, 0.334, { cast: false });
    box(g, 0.025, 0.3, 0.03, MAT.metal, -0.27, 0.95, 0.35);
    box(g, 0.025, 0.25, 0.03, MAT.metal, -0.27, 0.55, 0.35);
  },
  diningTable(g) {
    box(g, 1.3, 0.04, 0.8, MAT.wood, 0, 0.74, 0);
    legs(g, 1.3, 0.8, 0.72, MAT.dark, 0.08, 0.022);
    cyl(g, 0.13, 0.08, 0.06, MAT.porcelain, 0, 0.79, 0, 20);
    for (const [x, z] of [[0.03, 0.02], [-0.04, -0.03], [0.04, -0.05]]) {
      const fruit = mesh(new THREE.SphereGeometry(0.04, 10, 8), MAT.accent2);
      fruit.position.set(x, 0.83, z);
      g.add(fruit);
    }
    for (const sx of [-0.35, 0.35]) {
      for (const sz of [-0.22, 0.22]) cyl(g, 0.1, 0.1, 0.01, MAT.porcelain, sx, 0.765, sz, 20, { cast: false });
    }
  },
  chair(g, { color }) {
    const seat = color ? std(color) : MAT.wood;
    box(g, 0.42, 0.04, 0.42, seat, 0, 0.45, 0);
    legs(g, 0.42, 0.42, 0.44, MAT.dark, 0.03, 0.014);
    box(g, 0.42, 0.34, 0.035, seat, 0, 0.66, -0.2);
  },
  cabinet(g, { w, d, h }) {
    box(g, w, h - 0.03, d, MAT.cabinet, 0, (h - 0.03) / 2, 0);
    box(g, w + 0.01, 0.03, d + 0.01, MAT.wood, 0, h - 0.015, 0);
  },
  bed(g, { w = 1.6, l = 2, duvet = '#8ea6bf' }) {
    box(g, w + 0.08, 0.24, l + 0.04, MAT.woodDark, 0, 0.16, 0);
    box(g, w, 0.18, l - 0.05, MAT.sheet, 0, 0.37, 0);
    box(g, w + 0.05, 0.07, l * 0.6, std(duvet, { roughness: 0.95 }), 0, 0.48, l * 0.2);
    box(g, w + 0.05, 0.075, 0.18, MAT.sheet, 0, 0.485, l * 0.2 - l * 0.3 - 0.06);
    const n = w > 1.2 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 0 : (i - 0.5) * (w / 2);
      const p = box(g, Math.min(0.62, w - 0.2), 0.11, 0.34, MAT.sheet, x, 0.52, -l / 2 + 0.27);
      p.rotation.x = -0.12;
    }
    box(g, w + 0.14, 0.78, 0.08, MAT.headboard, 0, 0.42, -l / 2 - 0.03);
  },
  nightstand(g) {
    box(g, 0.45, 0.46, 0.42, MAT.woodDark, 0, 0.23, 0);
    box(g, 0.4, 0.005, 0.01, MAT.dark, 0, 0.3, 0.212, { cast: false });
  },
  wardrobe(g, { w = 2 }) {
    box(g, w, 1.15, 0.6, MAT.cabinet, 0, 0.575, 0);
    const n = Math.round(w / 0.6);
    for (let i = 1; i < n; i++) box(g, 0.006, 1.1, 0.01, MAT.dark, -w / 2 + (w / n) * i, 0.575, 0.302, { cast: false });
    for (let i = 0; i < n; i++) box(g, 0.02, 0.2, 0.03, MAT.metal, -w / 2 + (w / n) * (i + 0.5) + (i % 2 ? -0.22 : 0.22) * (w / n) / 0.6, 0.7, 0.31);
  },
  desk(g, { w = 1.2 }) {
    box(g, w, 0.03, 0.55, MAT.white, 0, 0.72, 0);
    legs(g, w, 0.55, 0.705, MAT.metal, 0.04, 0.015);
    box(g, 0.24, 0.03, 0.32, MAT.accent2, -0.25, 0.75, 0.02);
    box(g, 0.22, 0.03, 0.3, MAT.accent, -0.25, 0.78, 0.02);
    cyl(g, 0.04, 0.04, 0.1, std('#7cc4c0'), 0.4, 0.785, -0.15, 12);
  },
  toyBox(g) {
    box(g, 0.5, 0.32, 0.36, std('#e86f5a'), 0, 0.16, 0);
    box(g, 0.52, 0.04, 0.38, std('#f6d06b'), 0, 0.34, 0);
  },
  toyBlocks(g) {
    const items = [[0.2, 0.1, '#5aa9e6'], [0.28, -0.12, '#e86f5a'], [-0.18, 0.2, '#7bc67b'], [-0.25, -0.15, '#f6d06b']];
    items.forEach(([x, z, c], i) => {
      const b = box(g, 0.1, 0.1, 0.1, std(c), x, 0.065, z);
      b.rotation.y = i * 0.6;
    });
    const ball = mesh(new THREE.SphereGeometry(0.11, 16, 12), std('#e86f5a'));
    ball.position.set(0.02, 0.12, -0.3);
    g.add(ball);
  },
  vanity(g) {
    box(g, 0.9, 0.78, 0.48, MAT.wood, 0, 0.39, 0);
    box(g, 0.92, 0.04, 0.5, MAT.porcelain, 0, 0.8, 0);
    cyl(g, 0.17, 0.13, 0.08, MAT.porcelain, 0, 0.86, 0.02, 24);
    cyl(g, 0.012, 0.012, 0.16, MAT.metal, 0, 0.9, -0.18, 8);
    box(g, 0.7, 0.4, 0.02, std('#d6e9ef', { roughness: 0.05, metalness: 0.6 }), 0, 1.04, -0.235);
  },
  toilet(g) {
    box(g, 0.36, 0.38, 0.2, MAT.porcelain, 0, 0.42, -0.24);
    const bowl = cyl(g, 0.19, 0.15, 0.38, MAT.porcelain, 0, 0.19, 0.05, 22);
    bowl.scale.z = 1.25;
    const seat = cyl(g, 0.2, 0.2, 0.03, MAT.white, 0, 0.395, 0.05, 22);
    seat.scale.z = 1.25;
  },
  shower(g, { x1, z1, x2, z2 }) {
    // Hàm này dùng tọa độ tuyệt đối nên group không dời/quay
    box(g, x2 - x1, 0.04, z2 - z1, std('#c7d5d8', { roughness: 0.4 }), (x1 + x2) / 2, 0.02, (z1 + z2) / 2, { cast: false });
    box(g, x2 - x1, 1.2, 0.012, MAT.glass, (x1 + x2) / 2, 0.62, z1, { cast: false });
    box(g, 0.012, 1.2, z2 - z1, MAT.glass, x1, 0.62, (z1 + z2) / 2, { cast: false });
    box(g, 0.02, 0.02, z2 - z1, MAT.metal, x1, 1.22, (z1 + z2) / 2, { cast: false });
    box(g, x2 - x1, 0.02, 0.02, MAT.metal, (x1 + x2) / 2, 1.22, z1, { cast: false });
    cyl(g, 0.08, 0.08, 0.015, MAT.metal, x2 - 0.25, 1.18, (z1 + z2) / 2 + 0.2, 20);
  },
  washer(g) {
    box(g, 0.6, 0.82, 0.58, MAT.porcelain, 0, 0.41, 0);
    const door = cyl(g, 0.18, 0.18, 0.02, std('#4a5d6a', { roughness: 0.1, metalness: 0.4 }), 0, 0.42, 0.295, 28);
    door.rotation.x = Math.PI / 2;
    box(g, 0.5, 0.07, 0.01, MAT.dark, 0, 0.74, 0.292, { cast: false });
  },
  balconySet(g) {
    cyl(g, 0.25, 0.25, 0.03, MAT.wood, 0, 0.55, 0, 24);
    cyl(g, 0.025, 0.025, 0.55, MAT.dark, 0, 0.275, 0, 8);
    for (const s of [-1, 1]) {
      const c = new THREE.Group();
      BUILDERS.chair(c, { color: '#c9a77c' });
      c.position.set(s * 0.55, 0, 0);
      c.rotation.y = -s * 90 * DEG;
      g.add(c);
    }
  },
};

// ---------------------------------------------------------------- tường

const WALL_MATS = () => [MAT.wall, MAT.wall, MAT.wallCap, MAT.wall, MAT.wall, MAT.wall];

function wallPiece(group, axis, line, a0, a1, y0, y1, t, material) {
  const len = a1 - a0;
  if (len <= 0.001) return;
  const mid = (a0 + a1) / 2;
  const h = y1 - y0;
  const geometry = axis === 'x' ? new THREE.BoxGeometry(len, h, t) : new THREE.BoxGeometry(t, h, len);
  const m = mesh(geometry, material);
  if (axis === 'x') m.position.set(mid, y0 + h / 2, line);
  else m.position.set(line, y0 + h / 2, mid);
  group.add(m);
}

function buildWalls(group) {
  for (const wall of WALLS) {
    const axis = wall.from[1] === wall.to[1] ? 'x' : 'z';
    const t = wall.ext ? EXT_T : INT_T;
    const line = axis === 'x' ? wall.from[1] : wall.from[0];
    const i = axis === 'x' ? 0 : 1;
    const ext = wall.ext ? t / 2 : 0;
    const start = Math.min(wall.from[i], wall.to[i]) - ext;
    const end = Math.max(wall.from[i], wall.to[i]) + ext;
    let cursor = start;
    for (const op of [...(wall.open || [])].sort((a, b) => a.at - b.at)) {
      const a0 = op.at - op.w / 2;
      const a1 = op.at + op.w / 2;
      wallPiece(group, axis, line, cursor, a0, 0, WALL_H, t, WALL_MATS());
      if (op.kind === 'window') {
        wallPiece(group, axis, line, a0, a1, 0, 0.78, t, WALL_MATS());
        wallPiece(group, axis, line, a0 - 0.03, a1 + 0.03, 0.78, 0.81, t + 0.06, MAT.sill);
        wallPiece(group, axis, line, a0, a1, 0.81, WALL_H, 0.02, MAT.glass);
        for (const a of [a0 + 0.02, (a0 + a1) / 2, a1 - 0.02]) wallPiece(group, axis, line, a - 0.02, a + 0.02, 0.81, WALL_H, 0.05, MAT.frame);
      } else if (op.kind === 'slider') {
        wallPiece(group, axis, line, a0, a1, 0, 0.03, t, MAT.frame);
        wallPiece(group, axis, line, a0, a1, 0.03, WALL_H, 0.02, MAT.glass);
        const n = 3;
        for (let k = 0; k <= n; k++) {
          const a = a0 + ((a1 - a0) / n) * k;
          wallPiece(group, axis, line, a - 0.025, a + 0.025, 0.03, WALL_H, 0.06, MAT.frame);
        }
      } else {
        wallPiece(group, axis, line, a0, a1, 0, 0.012, t, MAT.threshold);
      }
      cursor = a1;
    }
    wallPiece(group, axis, line, cursor, end, 0, WALL_H, t, WALL_MATS());
  }
}

// ---------------------------------------------------------------- ban công, nền

function buildBalcony(group, tile) {
  const [x1, z1, x2, z2] = BALCONY.rect;
  const w = x2 - x1;
  const d = z2 - z1;
  const tex = tile.clone();
  tex.repeat.set(w / 1.6, d / 1.6);
  tex.needsUpdate = true;
  box(group, w, 0.2, d, std('#ffffff', { map: tex, roughness: 0.6 }), (x1 + x2) / 2, -0.13, (z1 + z2) / 2, { cast: false });
  const rail = [[x1, z1, x2, z1], [x1, z1, x1, z2], [x2, z1, x2, z2]];
  for (const [ax, az, bx, bz] of rail) {
    const along = ax === bx ? 'z' : 'x';
    const len = along === 'x' ? bx - ax : bz - az;
    const cx = (ax + bx) / 2;
    const cz = (az + bz) / 2;
    const glass = along === 'x' ? [len, 0.8, 0.015] : [0.015, 0.8, len];
    box(group, ...glass, MAT.glass, cx, 0.4, cz, { cast: false });
    const top = along === 'x' ? [len + 0.04, 0.04, 0.05] : [0.05, 0.04, len + 0.04];
    box(group, ...top, MAT.frame, cx, 0.82, cz);
  }
}

function groundTexture() {
  return canvasTexture(256, (ctx, S) => {
    const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.12, S / 2, S / 2, S / 2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  });
}

// ---------------------------------------------------------------- dựng toàn bộ

/**
 * Dựng phần tĩnh vào scene.
 * areas: [{ id, floor, rects }] — sàn của từng khu (từ registry).
 * Trả về { floors: Mesh[] (userData.area = id khu), ground: Mesh }.
 */
/**
 * plan: 'demo'   mặt bằng minh họa của căn demo (twin-plan.js: tường, cửa, nội thất, ban công)
 *       'floors' nhà chưa có mô hình: chỉ sàn từng khu theo hồ sơ
 *       'model'  nhà có mô hình .glb: sàn từng khu vô hình (chỉ để chạm vào phòng)
 */
export function buildStatic(scene, areas, maxAnisotropy = 4, { plan = 'demo' } = {}) {
  const root = new THREE.Group();
  scene.add(root);

  const textures = {};
  const floors = [];
  if (plan === 'model') {
    // Nhà có mô hình .glb: mô hình đã có sàn, tường, nội thất. Sàn từng khu chỉ còn là mặt phẳng vô hình
    // để chạm vào phòng (camera lướt tới phòng đó).
    const hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    for (const area of areas) {
      for (const [x1, z1, x2, z2] of area.rects || []) {
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1).rotateX(-Math.PI / 2), hidden);
        floor.position.set((x1 + x2) / 2, 0.02, (z1 + z2) / 2);
        floor.userData.area = area.id;
        root.add(floor);
        floors.push(floor);
      }
    }
    return { floors, ground: buildGround(scene), root };
  }

  if (plan === 'demo') {
    const pad = EXT_T / 2;
    box(root, BOUNDS.x2 - BOUNDS.x1 + 2 * pad, 0.3, BOUNDS.z2 - BOUNDS.z1 + 2 * pad, MAT.slab,
      (BOUNDS.x1 + BOUNDS.x2) / 2, -0.152, (BOUNDS.z1 + BOUNDS.z2) / 2, { cast: false });
  }

  for (const area of areas) {
    if (!area.rects) continue;
    const spec = FLOORS[area.floor] || FLOORS.stone;
    textures[area.floor] ||= spec.make();
    for (const [x1, z1, x2, z2] of area.rects) {
      const w = x2 - x1;
      const d = z2 - z1;
      const tex = textures[area.floor].clone();
      tex.repeat.set(w / spec.size, d / spec.size);
      tex.anisotropy = maxAnisotropy;
      tex.needsUpdate = true;
      const geometry = new THREE.PlaneGeometry(w, d);
      geometry.rotateX(-Math.PI / 2);
      const floor = mesh(geometry, std('#ffffff', { map: tex, roughness: spec.roughness }), { cast: false });
      floor.position.set((x1 + x2) / 2, 0.002, (z1 + z2) / 2);
      floor.userData.area = area.id;
      root.add(floor);
      floors.push(floor);
    }
  }

  if (plan === 'demo') {
    buildWalls(root);
    textures.stone ||= FLOORS.stone.make();
    buildBalcony(root, textures.stone);

    for (const item of FURNITURE) {
      const g = new THREE.Group();
      BUILDERS[item.type](g, item);
      if (item.x != null) g.position.set(item.x, 0, item.z);
      if (item.rot) g.rotation.y = item.rot * DEG;
      root.add(g);
    }
  }

  return { floors, ground: buildGround(scene), root };
}

function buildGround(scene) {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(38, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#b9c4b0', roughness: 1, transparent: true, alphaMap: groundTexture(), depthWrite: false }),
  );
  ground.position.y = -0.31;
  ground.receiveShadow = true;
  scene.add(ground);
  return ground;
}
