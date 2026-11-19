// Căn hộ 3D · cảnh Three.js: renderer, camera, ngày/đêm, chọn và rê chuột, nhãn phòng, camera lướt tới phòng.
// Three.js đóng gói trong vendor/ nên chạy được khi không có internet.
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const version = new URL(import.meta.url).search;
const [{ buildStatic }, { createVisual }] = await Promise.all([
  import(`./twin-build.js${version}`),
  import(`./twin-devices.js${version}`),
]);

// Góc nhìn toàn cảnh của căn demo (mặt bằng 12 × 9 m); nhà khác tính theo kích thước nhà (homeView)
const DEMO_HOME = { pos: new THREE.Vector3(2.2, 13.5, 14.8), target: new THREE.Vector3(0, 0, 0.1) };

function homeView(box) {
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const s = Math.max(size.x, size.z, 4);
  return { pos: new THREE.Vector3(c.x + 0.18 * s, 1.12 * s, c.z + 1.23 * s), target: new THREE.Vector3(c.x, 0, c.z) };
}

// Hướng mặt tường (pháp tuyến hướng vào phòng) -> tường nào (quy ước wall của hồ sơ: n = tường phía z âm)
function wallOf(normal) {
  if (Math.abs(normal.y) > 0.5) return null;
  if (Math.abs(normal.z) >= Math.abs(normal.x)) return normal.z > 0 ? 'n' : 's';
  return normal.x > 0 ? 'w' : 'e';
}
const IDLE_BEFORE_ROTATE_MS = 15000;
const FLY_SECONDS = 1.1;

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

// Môi trường (trời, nắng, ánh sáng chung) theo giờ trong ngày
function environmentAt(hour) {
  const elev = Math.sin((Math.PI * (hour - 6)) / 12);
  const day = smoothstep(-0.15, 0.35, elev);
  const golden = Math.max(0, 1 - Math.abs(elev) / 0.35) * smoothstep(-0.3, 0, elev);
  const azimuth = (Math.PI * (hour - 6)) / 12;
  return {
    skyTop: mix('#0b1531', '#5d97cf', day).lerp(new THREE.Color('#4f5687'), golden * 0.6),
    skyBottom: mix('#1c2a4a', '#d4e6f1', day).lerp(new THREE.Color('#f0a46e'), golden * 0.8),
    ground: mix('#1b2433', '#b9c4ae', day),
    hemiSky: mix('#6a7cab', '#e2eeff', day),
    hemiGround: mix('#232b38', '#8d8879', day),
    hemi: 0.6 + 1.1 * day,
    sun: 2.8 * smoothstep(-0.05, 0.25, elev),
    sunColor: mix('#ffaa6e', '#fff4e4', smoothstep(0.1, 0.6, elev)),
    sunPos: new THREE.Vector3(Math.cos(azimuth) * 12, 3 + 12 * Math.max(elev, 0.05), 7),
    moon: 0.55 * (1 - day),
    day,
  };
}

function ringTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dựng cảnh trong `mount`.
 * config:   { areas: [{ id, name, floor, rects }], devices: [{ id, area, x, z, ... }],
 *             plan?: 'demo', model?: { url, position, rotation, scale } } sinh từ hồ sơ nhà
 * handlers: onPick(id) khi chạm thiết bị; onHover(id | null, clientX, clientY); onFocus(areaId | null);
 *           onPoint({ x, y, z, wall }) khi chạm mô hình lúc đang ở chế độ lấy tọa độ;
 *           onModel({ ok, error }) khi tải xong (hoặc lỗi) mô hình .glb
 */
export function buildScene(mount, config, { onPick, onHover, onFocus, onPoint, onModel }) {
  const { areas = [], devices = [] } = config;
  const plan = config.model ? 'model' : config.plan === 'demo' ? 'demo' : 'floors';

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mount.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  const planBox = new THREE.Box3();
  for (const area of areas) {
    for (const [x1, z1, x2, z2] of area.rects || []) {
      planBox.expandByPoint(new THREE.Vector3(x1, 0, z1)).expandByPoint(new THREE.Vector3(x2, 0, z2));
    }
  }
  let HOME = plan === 'demo' || planBox.isEmpty() ? DEMO_HOME : homeView(planBox);
  camera.position.copy(HOME.pos);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(HOME.target);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2.15;
  controls.minDistance = 3;
  controls.maxDistance = 32;
  controls.autoRotateSpeed = 0.35;

  // ---------------------------------------------------------------- ánh sáng
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  const moon = new THREE.DirectionalLight(0x9fb4ff, 0);
  moon.position.set(-8, 12, 6);
  scene.add(hemi, sun, sun.target, moon);

  const { floors, ground, root: staticRoot } = buildStatic(scene, areas, renderer.capabilities.getMaxAnisotropy(), { plan });

  // ---------------------------------------------------------------- mô hình .glb của nhà (nếu có)
  // Đơn vị mét, trục y hướng lên (chuẩn glTF); position / rotation (độ, quanh trục đứng) / scale trong hồ sơ
  // để canh mô hình khớp với tọa độ x, z của khu vực và thiết bị.
  const modelRoot = new THREE.Group();
  scene.add(modelRoot);
  if (config.model) {
    const { position = [0, 0, 0], rotation = 0, scale = 1 } = config.model;
    modelRoot.position.set(...position);
    modelRoot.rotation.y = (rotation * Math.PI) / 180;
    modelRoot.scale.setScalar(scale);
    import(`./vendor/GLTFLoader.js${version}`)
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(config.model.url))
      .then((gltf) => {
        gltf.scene.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        modelRoot.add(gltf.scene);
        modelRoot.updateMatrixWorld(true);
        if (planBox.isEmpty()) {
          // Hồ sơ chưa khai báo sàn: lấy góc nhìn theo kích thước mô hình
          HOME = homeView(new THREE.Box3().setFromObject(modelRoot));
          if (!focused) flyTo(HOME.pos.clone(), HOME.target.clone());
        }
        onModel?.({ ok: true });
      })
      .catch((err) => onModel?.({ ok: false, error: String(err?.message || err) }));
  }

  // ---------------------------------------------------------------- thiết bị
  const rects = new Map(areas.filter((a) => a.rects).map((a) => [a.id, a.rects]));
  const ctx = { scene, rectsOf: (id) => rects.get(id) || [], doors: new Map(), daylight: 0 };
  const visuals = new Map();
  const anchors = new Map();
  const pickables = [];
  for (const dev of devices) {
    const visual = createVisual(dev, ctx);
    if (!visual) continue;
    visuals.set(dev.id, visual);
    if (!visual.root) continue;
    scene.add(visual.root);
    visual.root.updateMatrixWorld(true);
    const bounds = new THREE.Box3();
    for (const m of visual.pick) {
      m.userData.deviceId = dev.id;
      pickables.push(m);
      bounds.expandByObject(m);
    }
    const size = bounds.getSize(new THREE.Vector3());
    anchors.set(dev.id, { pos: bounds.getCenter(new THREE.Vector3()), size: Math.max(size.x, size.y, size.z) });
  }

  // Vòng sáng đánh dấu thiết bị đang được rê chuột hoặc chọn ở cột bên phải
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: ringTexture(), color: 0x7fe3ff, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.renderOrder = 10;
  halo.visible = false;
  scene.add(halo);
  let highlighted = null;

  // ---------------------------------------------------------------- nhãn phòng
  const labelLayer = document.createElement('div');
  labelLayer.className = 'labels';
  mount.append(labelLayer);
  const labels = new Map();
  for (const area of areas) {
    if (!area.rects) continue;
    const [x1, z1, x2, z2] = area.rects[0];
    const el = document.createElement('button');
    el.className = 'room-label';
    const name = document.createElement('b');
    name.textContent = area.name;
    const info = document.createElement('span');
    el.append(name, info);
    el.addEventListener('click', () => focusArea(area.id));
    labelLayer.append(el);
    // Nhãn đặt sát mép sau của phòng để không che đèn trần ở giữa phòng
    labels.set(area.id, { el, info, pos: new THREE.Vector3((x1 + x2) / 2, 1.45, z1 + Math.min(0.7, (z2 - z1) / 3)) });
  }

  // ---------------------------------------------------------------- camera lướt
  let fly = null;
  let focused = null;
  let autoRotate = true;
  let lastInteraction = performance.now() - IDLE_BEFORE_ROTATE_MS + 4000;

  function flyTo(pos, target) {
    fly = { t: 0, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), pos, target };
  }

  function focusArea(id) {
    const list = id ? rects.get(id) : null;
    focused = list ? id : null;
    if (!list) {
      flyTo(HOME.pos.clone(), HOME.target.clone());
    } else {
      const box = new THREE.Box2();
      for (const [x1, z1, x2, z2] of list) box.expandByPoint(new THREE.Vector2(x1, z1)).expandByPoint(new THREE.Vector2(x2, z2));
      const c = box.getCenter(new THREE.Vector2());
      const s = Math.max(...box.getSize(new THREE.Vector2()).toArray(), 2.5);
      const target = new THREE.Vector3(c.x, 0.3, c.y);
      flyTo(target.clone().add(new THREE.Vector3(0.3 * s, 1.45 * s + 2.2, 1.2 * s + 2.4)), target);
    }
    for (const [areaId, label] of labels) label.el.classList.toggle('active', areaId === focused);
    onFocus?.(focused);
  }

  controls.addEventListener('start', () => {
    fly = null;
    lastInteraction = performance.now();
  });

  // ---------------------------------------------------------------- chọn, rê chuột
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const canvas = renderer.domElement;
  let pointer = null;
  let down = null;
  let hoverId = null;

  const aim = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  };

  // Chế độ lấy tọa độ: chạm vào mô hình (sàn, tường) để lấy x, z (và tường nào) điền vào twin của thiết bị
  let pickMode = false;
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff3b6b, depthTest: false }),
  );
  marker.renderOrder = 11;
  marker.visible = false;
  scene.add(marker);
  const pointFrom = (clientX, clientY) => {
    aim(clientX, clientY);
    const solid = ray.intersectObjects([modelRoot, staticRoot], true)
      .find((h) => h.object.isMesh && h.object.material?.colorWrite !== false);
    const hit = solid || ray.intersectObjects(floors, false)[0];
    if (!hit) return null;
    const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    // Pháp tuyến luôn hướng về phía camera (mặt trong của tường)
    if (normal.dot(ray.ray.direction) > 0) normal.negate();
    return { point: hit.point, x: hit.point.x, y: hit.point.y, z: hit.point.z, wall: wallOf(normal) };
  };

  const castFrom = (clientX, clientY) => {
    aim(clientX, clientY);
    const device = ray.intersectObjects(pickables, false)[0];
    if (device) return { id: device.object.userData.deviceId };
    const floor = ray.intersectObjects(floors, false)[0];
    return floor ? { area: floor.object.userData.area } : {};
  };

  canvas.addEventListener('pointerdown', (e) => {
    down = [e.clientX, e.clientY];
    lastInteraction = performance.now();
  });
  canvas.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY, moved: true, buttons: e.buttons }; });
  canvas.addEventListener('pointerleave', () => {
    pointer = null;
    if (hoverId) onHover?.(null);
    hoverId = null;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) return;
    down = null;
    if (pickMode) {
      const p = pointFrom(e.clientX, e.clientY);
      if (!p) return;
      marker.position.copy(p.point);
      marker.visible = true;
      onPoint?.({ x: p.x, y: p.y, z: p.z, wall: p.wall });
      return;
    }
    const hit = castFrom(e.clientX, e.clientY);
    if (hit.id) onPick?.(hit.id);
    else if (hit.area && hit.area !== focused) focusArea(hit.area);
  });

  function updateHover() {
    if (!pointer?.moved) return;
    pointer.moved = false;
    if (pickMode) {
      canvas.style.cursor = 'crosshair';
      return;
    }
    const hit = pointer.buttons ? {} : castFrom(pointer.x, pointer.y);
    const id = hit.id || null;
    canvas.style.cursor = id || hit.area ? 'pointer' : 'grab';
    if (id !== hoverId || id) onHover?.(id, pointer.x, pointer.y);
    hoverId = id;
  }

  // ---------------------------------------------------------------- ngày/đêm
  let envTarget = environmentAt(new Date().getHours() + new Date().getMinutes() / 60);
  const env = environmentAt(new Date().getHours());
  let envSettled = false;

  function applyEnvironment(dt) {
    if (envSettled) return;
    const k = 1 - Math.exp(-2.5 * dt);
    let delta = 0;
    for (const key of Object.keys(env)) {
      const a = env[key];
      const b = envTarget[key];
      if (typeof a === 'number') {
        delta += Math.abs(b - a);
        env[key] = a + (b - a) * k;
      } else {
        delta += a.isColor ? Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) : a.distanceTo(b) / 10;
        a.lerp(b, k);
      }
    }
    envSettled = delta < 0.002;
    hemi.color.copy(env.hemiSky);
    hemi.groundColor.copy(env.hemiGround);
    hemi.intensity = env.hemi;
    sun.intensity = env.sun;
    sun.color.copy(env.sunColor);
    sun.position.copy(env.sunPos);
    moon.intensity = env.moon;
    ctx.daylight = env.day;
    ground.material.color.copy(env.ground);
    mount.style.background = `linear-gradient(to bottom, #${env.skyTop.getHexString()}, #${env.skyBottom.getHexString()})`;
  }

  // ---------------------------------------------------------------- vòng lặp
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

  const clock = new THREE.Clock();
  const v = new THREE.Vector3();
  let running = false;

  function placeLabels() {
    const w = mount.clientWidth;
    const h = mount.clientHeight;
    for (const label of labels.values()) {
      v.copy(label.pos).project(camera);
      const visible = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      label.el.style.visibility = visible ? 'visible' : 'hidden';
      if (visible) label.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`;
    }
  }

  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    if (fly) {
      fly.t = Math.min(1, fly.t + dt / FLY_SECONDS);
      const k = ease(fly.t);
      camera.position.lerpVectors(fly.fromPos, fly.pos, k);
      controls.target.lerpVectors(fly.fromTarget, fly.target, k);
      if (fly.t >= 1) fly = null;
    }
    controls.autoRotate = autoRotate && !focused && !fly && performance.now() - lastInteraction > IDLE_BEFORE_ROTATE_MS;
    controls.update(dt);

    applyEnvironment(dt);
    for (const visual of visuals.values()) visual.tick(dt, time);

    const anchor = highlighted && anchors.get(highlighted);
    halo.visible = !!anchor;
    if (anchor) {
      halo.position.copy(anchor.pos);
      const s = Math.min(1.3, Math.max(0.55, anchor.size * 1.3)) * (1 + Math.sin(time * 4) * 0.06);
      halo.scale.set(s, s, 1);
      halo.material.opacity = 0.75 + Math.sin(time * 4) * 0.2;
    }

    updateHover();
    renderer.render(scene, camera);
    placeLabels();
  }

  return {
    setState(id, s) { visuals.get(id)?.set(s?.state, s?.attributes || {}); },
    setTime(text) {
      const [hh, mm] = String(text || '').split(':').map(Number);
      if (!Number.isFinite(hh)) return;
      envTarget = environmentAt(hh + (mm || 0) / 60);
      envSettled = false;
    },
    setAreaInfo(id, text) {
      const label = labels.get(id);
      if (label && label.info.textContent !== text) label.info.textContent = text;
    },
    highlight(id) { highlighted = anchors.has(id) ? id : null; },
    hasVisual: (id) => anchors.has(id),
    focusArea,
    setPickMode(on) {
      pickMode = on;
      marker.visible = false;
      if (on && hoverId) onHover?.(null);
      hoverId = null;
      canvas.style.cursor = on ? 'crosshair' : 'grab';
    },
    setAutoRotate(on) {
      autoRotate = on;
      lastInteraction = performance.now() - IDLE_BEFORE_ROTATE_MS;
    },
    start() {
      if (running) return;
      running = true;
      clock.getDelta();
      frame();
    },
    stop() { running = false; },
  };
}
