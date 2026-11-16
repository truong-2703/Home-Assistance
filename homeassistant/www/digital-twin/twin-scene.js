// Căn hộ 3D · cảnh Three.js: dựng phòng, bóng đèn, xoay/zoom, chạm bóng đèn.
// Three.js đóng gói trong vendor/ nên chạy được khi không có internet.
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const BULB_OFF = { color: 0x647889, emissive: 0x000000, intensity: 0 };
const BULB_ON = { color: 0xffdf8e, emissive: 0xffb529, intensity: 3 };

/**
 * Dựng cảnh trong `mount`.
 * rooms:  [{ x, z, w, d, color }]      hình khối từng phòng
 * lights: [{ id, x, z }]               bóng đèn chạm được
 * onPick(id)                           gọi khi người dùng chạm (không kéo) vào một bóng đèn
 * Trả về { setBulb(id, on), start(), stop() }.
 */
export function buildScene(mount, rooms, lights, onPick) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x081321);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(11, 14, 17);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  mount.prepend(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2.08;
  controls.minDistance = 7;
  controls.maxDistance = 33;

  scene.add(new THREE.HemisphereLight(0xbddfff, 0x324050, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(7, 16, 10);
  sun.castShadow = true;
  scene.add(sun);

  const box = (w, h, d, color, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  box(12, 0.22, 9, 0x526b77, 0, -0.15, 0);
  for (const r of rooms) {
    box(r.w, 0.035, r.d, r.color, r.x, 0.01, r.z);
    for (const [w, d, x, z] of [[r.w, 0.12, r.x, r.z - r.d / 2], [0.12, r.d, r.x - r.w / 2, r.z]]) {
      const wall = box(w, 1.15, d, 0xb4c5ce, x, 0.55, z);
      wall.material.transparent = true;
      wall.material.opacity = 0.6;
    }
    box(1.6, 0.35, 0.85, 0x8bafa9, r.x, 0.23, r.z + 0.3);
    box(0.9, 0.35, 0.5, 0x263a50, r.x + 0.1, 0.55, r.z - 1);
  }
  box(0.12, 0.9, 9, 0x9fb1bd, 0, 0.4, 0);
  box(12, 0.9, 0.12, 0x9fb1bd, 0, 0.4, 0.23);

  const bulbs = new Map();
  const pickables = [];
  for (const d of lights) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 12),
      new THREE.MeshStandardMaterial({ color: BULB_OFF.color, emissive: BULB_OFF.emissive }),
    );
    mesh.position.set(d.x, 0.9, d.z);
    mesh.userData.id = d.id;
    scene.add(mesh);
    pickables.push(mesh);
    const light = new THREE.PointLight(0xffd88a, 0, 3.5);
    light.position.copy(mesh.position);
    scene.add(light);
    bulbs.set(d.id, { mesh, light });
  }

  // Chạm (không kéo) vào bóng đèn để bật/tắt
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(pickables)[0];
    if (hit) onPick(hit.object.userData.id);
  });

  const resize = () => {
    const w = mount.clientWidth;
    const h = mount.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(mount);
  resize();

  let running = false;
  const loop = () => {
    if (!running) return;
    requestAnimationFrame(loop);
    controls.update();
    renderer.render(scene, camera);
  };

  return {
    setBulb(id, on) {
      const bulb = bulbs.get(id);
      if (!bulb) return;
      const look = on ? BULB_ON : BULB_OFF;
      bulb.mesh.material.color.setHex(look.color);
      bulb.mesh.material.emissive.setHex(look.emissive);
      bulb.light.intensity = look.intensity;
    },
    start() {
      if (running) return;
      running = true;
      loop();
    },
    stop() {
      running = false;
    },
  };
}
