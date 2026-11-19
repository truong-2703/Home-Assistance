// Căn hộ 3D · mặt bằng minh họa: tường, ô cửa, nội thất, ban công.
// Chỉ là phần trang trí. Sàn từng khu và vị trí thiết bị nằm trong hồ sơ nhà (sites/<nhà>/site.yaml).
// Đơn vị mét; x sang phải, z hướng về phía người xem; mặt bằng 12 × 9 m, ban công ở phía z âm.

export const BOUNDS = { x1: -6, z1: -4.5, x2: 6, z2: 4.5 };
export const WALL_H = 1.25; // tường cắt ngang ở độ cao này để nhìn vào trong
export const EXT_T = 0.24; // tường bao
export const INT_T = 0.12; // tường ngăn

// Tường thẳng theo trục x hoặc z. open: ô cửa tại tọa độ `at` dọc theo tường, rộng `w`.
// kind: door (để trống), window (bậu cửa + kính), slider (cửa kính ban công).
export const WALLS = [
  { from: [-6, -4.5], to: [6, -4.5], ext: true, open: [{ at: -3.4, w: 3, kind: 'slider' }, { at: 2.6, w: 2.4, kind: 'window' }] },
  { from: [6, -4.5], to: [6, 4.5], ext: true },
  { from: [-6, 4.5], to: [6, 4.5], ext: true, open: [{ at: -1.6, w: 1, kind: 'door' }, { at: 0.9, w: 0.7, kind: 'window' }, { at: 4.3, w: 1.6, kind: 'window' }] },
  { from: [-6, -4.5], to: [-6, 4.5], ext: true, open: [{ at: 2.5, w: 1.4, kind: 'window' }] },
  { from: [-0.8, -4.5], to: [-0.8, -0.4] },
  { from: [-0.8, -0.4], to: [6, -0.4], open: [{ at: 0.9, w: 0.9, kind: 'door' }] },
  { from: [-0.8, 0.8], to: [2.6, 0.8], open: [{ at: 0.9, w: 0.8, kind: 'door' }] },
  { from: [2.6, -0.4], to: [2.6, 4.5], open: [{ at: 0.2, w: 0.85, kind: 'door' }] },
  { from: [-0.8, 0.8], to: [-0.8, 4.5] },
  { from: [-2.4, 0.8], to: [-2.4, 4.5] },
];

export const BALCONY = { rect: [-6, -5.7, -0.8, -4.5] };

// Nội thất. type: tên hàm dựng trong twin-build.js; rot: độ, quay quanh trục đứng (0 = mặt trước nhìn về +z).
export const FURNITURE = [
  // Phòng khách
  { type: 'rug', x: -3.4, z: -2, w: 2.6, d: 2.2, color: '#cdbb9f' },
  { type: 'sofa', x: -5.35, z: -2, w: 2.4, rot: 90 },
  { type: 'armchair', x: -3.3, z: -0.25, rot: 180 },
  { type: 'coffeeTable', x: -3.5, z: -2 },
  { type: 'tvUnit', x: -1.08, z: -2, w: 2, rot: -90 },
  { type: 'plant', x: -1.3, z: -4.05, s: 1.1 },
  { type: 'plant', x: -5.5, z: -0.2, s: 0.9 },
  { type: 'shelf', x: -5.7, z: -4.0, w: 0.9, rot: 90 },

  // Bếp
  { type: 'counter', x: -4.515, z: 4.08, w: 2.73, d: 0.6 },
  { type: 'counter', x: -5.58, z: 2.64, w: 0.6, d: 2.28 },
  { type: 'sink', x: -5.58, z: 2.5, rot: 90 },
  { type: 'stove', x: -5.58, z: 3.45, rot: 90 },
  { type: 'fridge', x: -2.81, z: 4.03, rot: 180 },
  { type: 'diningTable', x: -4, z: 2.3 },
  { type: 'chair', x: -4.35, z: 1.72, rot: 0 },
  { type: 'chair', x: -3.65, z: 1.72, rot: 0 },
  { type: 'chair', x: -4.35, z: 2.88, rot: 180 },
  { type: 'chair', x: -3.65, z: 2.88, rot: 180 },

  // Sảnh vào, hành lang
  { type: 'cabinet', x: -2.18, z: 2.9, w: 0.32, d: 1.4, h: 0.9 },
  { type: 'rug', x: -1.6, z: 4.0, w: 0.9, d: 0.55, color: '#8c7b6a' },
  { type: 'plant', x: 2.3, z: -0.1, s: 0.7 },

  // Phòng master
  { type: 'bed', x: 4.88, z: -2.45, w: 1.8, l: 2, rot: -90, duvet: '#8ea6bf' },
  { type: 'nightstand', x: 5.62, z: -3.7 },
  { type: 'nightstand', x: 5.62, z: -1.2 },
  { type: 'wardrobe', x: -0.44, z: -2.6, w: 2.4, rot: 90 },
  { type: 'cabinet', x: 2.3, z: -0.72, w: 1.2, d: 0.42, h: 0.75 },
  { type: 'rug', x: 3.55, z: -2.45, w: 1.3, d: 2.4, color: '#d9cfc2' },
  { type: 'plant', x: 0.1, z: -4.0, s: 0.9 },

  // Phòng bé
  { type: 'bed', x: 5.35, z: 0.85, w: 1, l: 2, rot: 0, duvet: '#f2b880' },
  { type: 'desk', x: 2.96, z: 3.4, w: 1.2, rot: 90 },
  { type: 'chair', x: 3.48, z: 3.4, rot: -90, color: '#7cc4c0' },
  { type: 'roundRug', x: 4.2, z: 2.6, r: 0.85, color: '#f3c66b' },
  { type: 'toyBox', x: 5.5, z: 4.0 },
  { type: 'toyBlocks', x: 4.2, z: 2.6 },

  // Nhà tắm
  { type: 'vanity', x: -0.5, z: 2.1, rot: 90 },
  { type: 'toilet', x: -0.45, z: 3.95, rot: 90 },
  { type: 'shower', x1: 1.5, z1: 3.3, x2: 2.54, z2: 4.38 },
  { type: 'washer', x: 2.2, z: 1.25, rot: -90 },
  { type: 'rug', x: 0.7, z: 2.9, w: 0.8, d: 0.5, color: '#9cc3c9' },

  // Ban công
  { type: 'plant', x: -5.55, z: -5.25, s: 1.2 },
  { type: 'plant', x: -1.25, z: -5.25, s: 1 },
  { type: 'balconySet', x: -3.4, z: -5.1 },
];
