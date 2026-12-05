// FLORA SENSE AI — 3D digital twin of the demo hardware kit.
// Parts + layout mirror docs/DEMO_HARDWARE_SETUP.md (BOM M1622/M0409/M1657/
// M0111/M1270/M1692/PJ005/PJ022). Built from primitives — swap for .glb later.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';

const canvas = document.getElementById('scene');
const tag = document.getElementById('tag');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xeef3ec);
scene.fog = new THREE.Fog(0xeef3ec, 140, 300);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 600);
camera.position.set(52, 46, 72);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.target.set(2, 6, 0);
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 14;
controls.maxDistance = 170;

const hemi = new THREE.HemisphereLight(0xffffff, 0x9fb8a4, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff6e6, 1.6);
sun.position.set(40, 70, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -60; sun.shadow.camera.right = 60;
sun.shadow.camera.top = 60; sun.shadow.camera.bottom = -60;
scene.add(sun);

const pickables = [];
const state = { soil: 0.48, pump: false, online: true, leafHealth: 0.8, simTime: 12, simDay: 0, simSoil: 50, simTemp: 30, showRoots: false };

// Host bridge: WebView channel (mobile) or postMessage to parent (web iframe)
function sendToHost(obj) {
  if (window.FloraChannel) window.FloraChannel.postMessage(JSON.stringify(obj));
  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ floraEvent: obj }, '*');
  }
}
window.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.floraSetData && window.floraSetData) window.floraSetData(d.floraSetData);
  if (d.floraSim && window.floraSim) window.floraSim(d.floraSim);
  if (d.floraSetView && window.floraSetView) window.floraSetView(d.floraSetView);
  if (d.floraToast && window.floraToast) window.floraToast(d.floraToast);
  if (d.floraLab) {
    if (window.__floraLab) window.__floraLab.enter();
    else window.__floraPendingLab = true;
  }
});

// ---------- helpers ----------
function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...opts });
}
function box(w, h, d, color, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
  m.castShadow = m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, color, seg = 24, opts) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, opts));
  m.castShadow = m.receiveShadow = true;
  return m;
}
function pad(w, d, x, z, color = 0xe3e7e2) { // neat mounting tray under each module
  const p = box(w, 0.5, d, color, { roughness: 0.85 });
  p.position.set(x, 0.25, z);
  return p;
}
function register(root, id, title, detail) {
  root.traverse(o => { o.userData.part = { id, title, detail }; });
  pickables.push(root);
}
function wire(points, color, r = 0.14) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, r, 6), mat(color, { roughness: 0.5 }));
  m.castShadow = true;
  return m;
}
function label(text, x, y, z) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.font = '700 44px -apple-system, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,255,255,.92)';
  g.beginPath();
  if (g.roundRect) g.roundRect(6, 6, 500, 84, 20); else g.rect(6, 6, 500, 84);
  g.fill();
  g.fillStyle = '#113b20';
  g.fillText(text, 256, 62);
  const t = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(10, 1.9, 1);
  s.position.set(x, y, z);
  s.renderOrder = 10;
  return s;
}

// ---------- bench surface ----------
const bench = box(104, 2.4, 56, 0xd8c9a8);           // tidy light-wood bench top
bench.position.y = -1.2;
scene.add(bench);
const benchEdge = box(104.6, 0.5, 56.6, 0xbfae86);   // subtle rim
benchEdge.position.y = -0.3;
scene.add(benchEdge);
const floor = box(260, 1, 260, 0xe4e0d4);
floor.position.y = -3.2;
scene.add(floor);

// ============================================================
// ZONE A — grow area (left): pot, plant, soil probe, grow lamp
// ============================================================
const POT_X = -24, POT_Z = -4;
scene.add(pad(30, 30, POT_X + 3, POT_Z, 0xdfe8dc));

const pot = new THREE.Group();
const potBodyMat = mat(0xb85c38);
const potBody = new THREE.Mesh(new THREE.CylinderGeometry(8, 6.2, 9.5, 24), potBodyMat);
potBody.position.y = 4.75;
potBody.castShadow = potBody.receiveShadow = true;
pot.add(potBody);
const rimMat = mat(0xa34f2f);
const rim = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 1.4, 24), rimMat);
rim.position.y = 9.4;
rim.castShadow = rim.receiveShadow = true;
pot.add(rim);
const soilMat = mat(0x6b4a2f);
const soil = new THREE.Mesh(new THREE.CylinderGeometry(7.7, 7.7, 1, 24), soilMat);
soil.position.y = 9.4;
soil.receiveShadow = true;
pot.add(soil);
pot.position.set(POT_X, 0.5, POT_Z);
scene.add(pot);
register(pot, 'pot', 'กระถางปลูก', 'แปลง demo — ดินเปลี่ยนสีตามความชื้นจริง');
pot.add(label('กระถาง', 0, 15, 0));

// Plant: tidy rosette — stem + symmetric leaves (track bases for wilt droop)
const plant = new THREE.Group();
const stemMat = mat(0x4d7d33);
const leafMat = mat(0x5da244);
const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 9, 8), stemMat);
stem.position.y = 14;
stem.castShadow = true;
plant.add(stem);
const leaves = [];
const leafGeo = new THREE.SphereGeometry(3, 12, 8);
leafGeo.scale(1.5, 0.26, 0.75);
for (let i = 0; i < 6; i++) {
  const leaf = new THREE.Mesh(leafGeo, leafMat);
  const a = (i / 6) * Math.PI * 2;
  const h = 11.5 + (i % 3) * 2.2;
  leaf.position.set(Math.cos(a) * 3.1, h, Math.sin(a) * 3.1);
  leaf.rotation.y = -a;
  leaf.rotation.z = 0.32;
  leaf.castShadow = true;
  plant.add(leaf);
  leaves.push({ mesh: leaf, baseY: h, baseZ: 0.32 });
}
const tipLeaf = new THREE.Mesh(leafGeo, leafMat);
tipLeaf.position.y = 19.2;
tipLeaf.rotation.z = 0.9;
tipLeaf.scale.setScalar(0.65);
plant.add(tipLeaf);
leaves.push({ mesh: tipLeaf, baseY: 19.2, baseZ: 0.9 });
pot.add(plant);
register(plant, 'plant', 'ต้นผัก', 'ใบเหี่ยวตามความชื้นจำลอง · ไหม้ตามอุณหภูมิจำลอง · โตตามวัน');

// Root system inside the pot — revealed by the ◍ x-ray toggle
const roots = new THREE.Group();
const rootMat = mat(0xd8c49a);
const tapRoot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.55, 7.5, 8), rootMat);
tapRoot.position.y = 5.6;
roots.add(tapRoot);
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2 + 0.4;
  const r = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.24, 5.6, 6), rootMat);
  r.position.set(Math.cos(a) * 2.4, 5, Math.sin(a) * 2.4);
  r.rotation.z = Math.cos(a) * 0.85;
  r.rotation.x = -Math.sin(a) * 0.85;
  roots.add(r);
}
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  const fr = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 3.4, 5), rootMat);
  fr.position.set(Math.cos(a) * 3.4, 3.4, Math.sin(a) * 3.4);
  fr.rotation.z = Math.cos(a) * 1.15;
  fr.rotation.x = -Math.sin(a) * 1.15;
  roots.add(fr);
}
pot.add(roots);

// Soil probe M0409 — clipped neatly at pot rim
const soilProbe = new THREE.Group();
const probeBlade = box(2, 8.5, 0.35, 0x2a2d34);
probeBlade.position.y = 7.5;
soilProbe.add(probeBlade);
const probeHead = box(2.5, 2.5, 0.7, 0x35424e);
probeHead.position.y = 12.6;
soilProbe.add(probeHead);
soilProbe.position.set(POT_X + 5.5, 0.5, POT_Z + 5.5);
scene.add(soilProbe);
register(soilProbe, 'soil', 'เซนเซอร์ดิน M0409', 'Capacitive soil → GPIO4 ADC');
soilProbe.add(label('M0409', 0, 16, 0));

// Grow light — pole behind pot, arm over plant, draggable along X
const lamp = new THREE.Group();
lamp.userData.draggable = true;
const pole = cyl(0.55, 0.55, 23, 0x3a4048);
pole.position.set(0, 11.5, 0);
lamp.add(pole);
const lampBase = cyl(2.6, 3, 0.9, 0x3a4048);
lampBase.position.y = 0.95;
lamp.add(lampBase);
const arm = box(13, 0.7, 0.7, 0x3a4048);
arm.position.set(6, 22.6, 0);
lamp.add(arm);
const lampHead = box(4, 1.3, 3.2, 0x20262c);
lampHead.position.set(12, 21.9, 0);
lamp.add(lampHead);
const lampLensMat = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffe08a, emissiveIntensity: 1.2 });
const lampLens = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 2.6), lampLensMat);
lampLens.position.set(12, 21.1, 0);
lamp.add(lampLens);
const growLight = new THREE.SpotLight(0xffeeaa, 0, 60, Math.PI / 6, 0.4, 1.2);
growLight.position.set(12, 21, 0);
const growTarget = new THREE.Object3D();
growTarget.position.set(12, 0, 0);
lamp.add(growTarget);
growLight.target = growTarget;
lamp.add(growLight);
const lightCone = new THREE.Mesh(
  new THREE.ConeGeometry(5.5, 20, 24, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
);
lightCone.position.set(12, 10.8, 0);
lamp.add(lightCone);
lamp.position.set(POT_X - 12, 0, POT_Z); // head sweeps over the pot when dragged
scene.add(lamp);
register(lamp, 'lamp', 'โคมไฟปลูก (ลากได้)', 'ลากแนวขวาง — ใกล้ต้น = แสงมาก ใบเขียวขึ้น');
lamp.add(label('ลากโคมไฟ', 12, 26, 0));

// ============================================================
// ZONE B — controller (center): purple base board + ESP32-S3
// ============================================================
scene.add(pad(30, 22, 4, 10));

const board = new THREE.Group();
const base = box(24, 1.1, 17, 0x5b3fa0, { roughness: 0.55 });
base.position.y = 1.05;
board.add(base);
for (let i = 0; i < 12; i++) {
  for (const z of [-7, 7]) {
    const pin = box(0.5, 1.5, 0.5, 0xd9b945, { metalness: 0.6, roughness: 0.35 });
    pin.position.set(-9.2 + i * 1.67, 2.2, z);
    board.add(pin);
  }
}
const esp = box(6, 0.8, 10.5, 0x22262b);
esp.position.set(-6.5, 2, 0);
board.add(esp);
const usbC = box(1.5, 0.9, 2.2, 0x9aa2ab, { metalness: 0.7, roughness: 0.3 });
usbC.position.set(-6.5, 2.2, -6.4);
board.add(usbC);
const rfShield = box(4.4, 0.45, 4.4, 0xb8bec6, { metalness: 0.7, roughness: 0.35 });
rfShield.position.set(-6.5, 2.6, 2.4);
board.add(rfShield);
const ledMat = new THREE.MeshStandardMaterial({ color: 0x27e07a, emissive: 0x27e07a, emissiveIntensity: 1.6 });
const led = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), ledMat);
led.position.set(-4, 2.8, -3.2);
board.add(led);
board.position.set(4, 0.5, 10);
scene.add(board);
register(board, 'esp32', 'ESP32-S3 + ฐานม่วง', 'N16R8 บน M1692 — GPIO4/5/8/9 ตาม wiring');
board.add(label('ESP32-S3', -6.5, 6, 0));

// ============================================================
// ZONE C — sensors bus (back-center): breadboard + SHT31 + MLX90614
// ============================================================
scene.add(pad(20, 13, 12, -14));

const bread = new THREE.Group();
const bb = box(15, 1.7, 8.5, 0xf2f0ea);
bb.position.y = 1.35;
bread.add(bb);
const railP = box(13.6, 0.22, 0.5, 0xd9534f); railP.position.set(0, 2.25, -3.2); bread.add(railP);
const railN = box(13.6, 0.22, 0.5, 0x3b6fd4); railN.position.set(0, 2.25, -2.4); bread.add(railN);
const sht = box(2.3, 0.45, 2.3, 0xb03030);
sht.position.set(-4, 2.5, 0.6);
bread.add(sht);
const shtChip = box(1, 0.3, 1, 0xd8dde2, { metalness: 0.5 });
shtChip.position.set(-4, 2.85, 0.6);
bread.add(shtChip);
const mlx = new THREE.Group();
const mlxBase = box(2.3, 0.45, 2.3, 0x27526b);
mlxBase.position.y = 2.5;
mlx.add(mlxBase);
const mlxBody = cyl(1, 1, 2.4, 0x30343b);
mlxBody.position.y = 3.8;
mlxBody.rotation.z = -Math.PI / 2.6;   // barrel tips toward the pot (left)
mlx.add(mlxBody);
mlx.position.set(4, 0, 0.6);
mlx.rotation.y = Math.PI * 0.15;
bread.add(mlx);
bread.position.set(12, 0.5, -14);
scene.add(bread);
register(bread, 'i2c', 'I²C: SHT31 + MLX90614', 'บัสเดียวกัน GPIO8/9 — addr 0x44 / 0x5A');
bread.add(label('SHT31 · MLX90614', 0, 7.5, 0));

// ============================================================
// ZONE D — water (right): M1270 driver + tank + pump
// ============================================================
scene.add(pad(14, 12, 30, -8));
scene.add(pad(18, 16, 34, 12));

const driver = new THREE.Group();
const drv = box(6.5, 1.5, 4.6, 0x25303a);
drv.position.y = 1.25;
driver.add(drv);
const term1 = box(1.5, 1.3, 4, 0x1d6fb8); term1.position.set(-3, 2.3, 0); driver.add(term1);
const term2 = box(1.5, 1.3, 4, 0x1d6fb8); term2.position.set(3, 2.3, 0); driver.add(term2);
const pumpLedMat = new THREE.MeshStandardMaterial({ color: 0x555555, emissive: 0x000000 });
const pumpLed = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), pumpLedMat);
pumpLed.position.set(0, 2.4, 0);
driver.add(pumpLed);
driver.position.set(30, 0.5, -8);
scene.add(driver);
register(driver, 'driver', 'M1270 ขับปั๊ม', 'Opto + MOSFET — สั่งจาก GPIO5, ไฟปั๊มแยก');
driver.add(label('M1270', 0, 6, 0));

const tank = new THREE.Group();
const tankWall = new THREE.Mesh(
  new THREE.BoxGeometry(13, 8.5, 11),
  new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.3, roughness: 0.1 })
);
tankWall.position.y = 4.75;
tankWall.castShadow = true;
tank.add(tankWall);
const waterMat = mat(0x3f9be0, { transparent: true, opacity: 0.75, roughness: 0.2 });
const water = new THREE.Mesh(new THREE.BoxGeometry(12.2, 5, 10.2), waterMat);
water.position.y = 3;
tank.add(water);
const pump = cyl(1.8, 2, 4.2, 0xe8e8ea);
pump.position.set(2.5, 2.6, 0);
tank.add(pump);
tank.position.set(34, 0.5, 12);
scene.add(tank);
register(tank, 'tank', 'กล่องน้ำ + ปั๊ม PJ022', 'ปั๊มจิ๋ว 3–6 V — ไฟแยก USB เส้นที่ 2');
tank.add(label('แทงก์น้ำ', 0, 12, 0));

// ============================================================
// ZONE E — lab corner (front): microscope + slide (Leaf Lab entry)
// ============================================================
scene.add(pad(14, 9, 2, 23.5));

const scope = new THREE.Group();
const scopeWhite = 0xf3f4f6, scopeDark = 0x2b3038;
const sBase = box(9.5, 1.3, 6.5, scopeWhite);
sBase.position.y = 0.65;
scope.add(sBase);
const sArm = box(1.8, 10.5, 1.8, scopeWhite);
sArm.position.set(0, 6.2, -2.2);
scope.add(sArm);
const sTube = cyl(0.7, 0.7, 4.6, scopeDark);
sTube.position.set(0, 12.3, -2.9);
sTube.rotation.x = -0.55;
scope.add(sTube);
const sEye = cyl(0.85, 0.85, 1, 0x161a1f);
sEye.position.set(0, 14.1, -4);
sEye.rotation.x = -0.55;
scope.add(sEye);
const sTurret = cyl(1.9, 1.9, 1, scopeWhite);
sTurret.position.set(0, 9.8, -0.2);
scope.add(sTurret);
const obj1 = cyl(0.38, 0.52, 1.7, 0xc8ccd2);
obj1.position.set(-0.6, 8.8, -0.2);
scope.add(obj1);
const obj2 = cyl(0.38, 0.52, 1.7, 0x8f959e);
obj2.position.set(0.75, 9, 0.3);
scope.add(obj2);
const sStage = box(7, 0.5, 5, 0x2f3540);
sStage.position.set(0, 6.2, 1);
scope.add(sStage);
const sKnob = cyl(0.85, 0.85, 0.7, scopeDark);
sKnob.rotation.z = Math.PI / 2;
sKnob.position.set(-1.3, 4.8, -2.2);
scope.add(sKnob);
const sCond = cyl(0.8, 1, 0.9, 0xd9dde2);
sCond.position.set(0, 5.4, 1);
scope.add(sCond);
scope.position.set(2, 0.5, 23);
scope.rotation.y = -0.35;
scene.add(scope);
register(scope, 'scope', 'กล้องจุลทรรศน์', 'แตะเพื่อเข้าโหมดส่องใบ — Leaf Lab');
scope.add(label('Leaf Lab 🔬', 0, 16.5, 0));

// Slide + leaf sample on the stage — revealed by the lab flow
const slideGrp = new THREE.Group();
const glass = box(4.4, 0.16, 1.7, 0xcfe8ff, { transparent: true, opacity: 0.55, roughness: 0.1 });
slideGrp.add(glass);
const leafBit = new THREE.Mesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0x4e8f3a, roughness: 0.6 }));
leafBit.scale.setScalar(0.26);
leafBit.position.y = 0.2;
slideGrp.add(leafBit);
slideGrp.position.set(0, 6.6, 1);
slideGrp.visible = false;
scope.add(slideGrp);

// Sample leaf that flies from the plant onto the stage
const sampleLeaf = new THREE.Mesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0x5da244, roughness: 0.6 }));
sampleLeaf.scale.setScalar(0.3);
sampleLeaf.visible = false;
scene.add(sampleLeaf);
let leafAnim = null;
function flyLeaf(onDone) {
  sampleLeaf.visible = true;
  leafAnim = {
    t: 0, onDone,
    from: new THREE.Vector3(POT_X, 19, POT_Z),
    to: new THREE.Vector3(2.8, 8.2, 24),
  };
}
function stepLeaf(dt) {
  if (!leafAnim) return;
  leafAnim.t = Math.min(1, leafAnim.t + dt / 1.1);
  const k = leafAnim.t;
  sampleLeaf.position.lerpVectors(leafAnim.from, leafAnim.to, k);
  sampleLeaf.position.y += Math.sin(k * Math.PI) * 9;
  sampleLeaf.rotation.y += dt * 5;
  if (leafAnim.t >= 1) {
    const cb = leafAnim.onDone;
    leafAnim = null;
    sampleLeaf.visible = false;
    cb && cb();
  }
}

// ============================================================
// Cabling — low, tidy, routed along the bench (no spaghetti)
// ============================================================
// Pump tube: out of tank, along the back edge, into the pot rim
scene.add(wire(
  [[36.5, 6, 12], [42, 8, -2], [36, 9, -20], [0, 9.5, -22], [-14, 10, -16], [-21, 10.6, -8]],
  0x9fd8f0, 0.3
));
// Sensor → board jumpers, hugging the bench surface
scene.add(wire([[POT_X + 5.5, 12.4, POT_Z + 5.5], [-14, 2.2, 8], [-4, 2.6, 12]], 0x3fbf5f));   // soil AO → GPIO4
scene.add(wire([[8, 2.6, -12], [4, 1.2, -4], [-2, 2.6, 4]], 0xf0c03a));                        // SDA → GPIO8
scene.add(wire([[9.5, 2.6, -13], [6, 1.2, -6], [0, 2.6, 5.5]], 0xffffff));                     // SCL → GPIO9
scene.add(wire([[16, 2.6, 8], [22, 1.2, 0], [27.5, 2.6, -7]], 0xe07020));                      // GPIO5 → M1270
scene.add(wire([[31, 2, 4], [32.5, 1.6, -2], [31.5, 2.4, -5.6]], 0xd43a3a, 0.2));              // +5V → M1270
scene.add(wire([[36, 3.5, 8.5], [33, 2.4, -4]], 0x222222, 0.2));                               // pump(−) → OUT−
scene.add(wire([[-9, 2.4, 4], [-15, 4, 0], [-20, 3.5, -2]], 0x30343b, 0.26));                  // USB-C → ESP32

// ---------- Water droplets while pump runs ----------
const drops = [];
const dropGeo = new THREE.SphereGeometry(0.32, 8, 6);
const dropMat = mat(0x59b8f0, { transparent: true, opacity: 0.9, roughness: 0.15 });
const dropPath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(36, 9, -20), new THREE.Vector3(0, 9.5, -22),
  new THREE.Vector3(-14, 10, -16), new THREE.Vector3(-21, 10.6, -8),
]);
for (let i = 0; i < 8; i++) {
  const d = new THREE.Mesh(dropGeo, dropMat);
  d.visible = false;
  scene.add(d);
  drops.push(d);
}

// ---------- Interaction: tap → Dart, drag lamp along X ----------
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
const LAMP_MIN_X = POT_X - 22, LAMP_MAX_X = POT_X - 2; // head sweeps across the pot
let downAt = 0, draggingLamp = false, grabOffset = 0;
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -4); // y = 4 plane
const hitPoint = new THREE.Vector3();

function toNdc(e) {
  const r = canvas.getBoundingClientRect();
  ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  ptr.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  ray.setFromCamera(ptr, camera);
}
function lightLevel() {
  // 1 when lamp head (lamp.x + 12) sits over the pot center
  const d = Math.abs(lamp.position.x + 12 - POT_X);
  return Math.max(0, 1 - d / 14);
}
function emitLamp() {
  sendToHost({ type: 'lamp', level: +lightLevel().toFixed(2) });
}
canvas.addEventListener('pointerdown', (e) => {
  downAt = performance.now();
  toNdc(e);
  const hits = ray.intersectObject(lamp, true);
  if (hits.length) {
    draggingLamp = true;
    controls.enabled = false;
    canvas.setPointerCapture(e.pointerId);
    if (ray.ray.intersectPlane(dragPlane, hitPoint)) grabOffset = lamp.position.x - hitPoint.x;
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!draggingLamp) return;
  toNdc(e);
  if (ray.ray.intersectPlane(dragPlane, hitPoint)) {
    lamp.position.x = Math.min(LAMP_MAX_X, Math.max(LAMP_MIN_X, hitPoint.x + grabOffset));
    emitLamp();
  }
});
// ---------- In-scene part card + toast (rendered inside the scene so it
// always layers correctly over the 3D — no host-framework dialogs) ----------
const partcard = document.getElementById('partcard');
const toastEl = document.getElementById('toast');
const ICON = '<svg viewBox="0 0 24 24"><path d="M12 2 1 21h22L12 2zm0 4.2 7.4 13H4.6L12 6.2z"/></svg>';

function partRows(id) {
  const s = state.raw || {};
  const f = (v, u = '') => (v == null ? '—' : `${v}${u}`);
  switch (id) {
    case 'soil':
      return [['ความชื้นดิน', f(s.soil, ' %')], ['วงจร', 'AO → GPIO4 ADC']];
    case 'i2c':
      return [
        ['อากาศ (SHT31)', `${f(s.airT, ' °C')} · ${f(s.humidity, ' %RH')}`],
        ['อุณหภูมิใบ (MLX90614)', f(s.leafT, ' °C')],
      ];
    case 'esp32':
      return [
        ['อุปกรณ์ออนไลน์', s.online ? 'ออนไลน์' : 'ออฟไลน์'],
        ['ส่งข้อมูล', 'MQTT prefix flora/devices/… → bridge → backend'],
      ];
    case 'driver':
    case 'tank':
      return [
        ['สถานะปั๊ม', s.pump ? 'running' : 'off'],
        ['คำสั่ง', 'ผ่าน backend เท่านั้น · UUID · หมดอายุ · non-retained'],
      ];
    case 'lamp':
      return [['สถานะ', 'โคมไฟจำลอง (ไม่ใช่เซนเซอร์จริง)']];
    case 'plant':
      return [['สุขภาพใบ', f(Math.round((s.health ?? 0) * 100), ' %')]];
    default:
      return [['สถานะ', 'ทำงานปกติ']];
  }
}

function showPartCard(p) {
  const rows = partRows(p.id).map(([k, v]) => `<div class="r"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');
  const acts = (p.id === 'driver' || p.id === 'tank')
    ? `<div class="acts">
         <button class="go" data-act="start">💧 สั่งปั๊ม 15 วิ</button>
         <button class="stop" data-act="stop">⏹️ หยุดปั๊ม</button>
       </div>` : '';
  partcard.innerHTML = `
    <div class="head">
      <div class="icon">${ICON}</div>
      <div><div class="ttl">${p.title}</div><div class="sub">${p.detail}</div></div>
      <button class="x" title="ปิด">✕</button>
    </div>
    <div class="rows">${rows}</div>${acts}`;
  partcard.style.display = 'block';
  partcard.querySelector('.x').addEventListener('click', () => { partcard.style.display = 'none'; });
  partcard.querySelectorAll('[data-act]').forEach(b =>
    b.addEventListener('click', () => sendToHost({ type: 'pump', action: b.dataset.act })));
}

let toastTimer = null;
window.floraToast = (text) => {
  toastEl.textContent = text;
  toastEl.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, 3500);
};

canvas.addEventListener('pointerup', (e) => {
  if (draggingLamp) {
    draggingLamp = false;
    controls.enabled = true;
    emitLamp();
    return;
  }
  if (performance.now() - downAt > 250) return; // was a drag, not a tap
  const r = canvas.getBoundingClientRect();
  toNdc(e);
  const hits = ray.intersectObjects(pickables, true);
  const hit = hits.find(h => h.object.userData.part);
  if (!hit) { tag.style.display = 'none'; partcard.style.display = 'none'; return; }
  const p = hit.object.userData.part;
  const v = hit.point.clone().project(camera);
  tag.textContent = p.title;
  tag.style.left = `${(v.x * 0.5 + 0.5) * r.width}px`;
  tag.style.top = `${(-v.y * 0.5 + 0.5) * r.height}px`;
  tag.style.display = 'block';
  if (p.id === 'scope') { // microscope → straight into Leaf Lab
    partcard.style.display = 'none';
    window.__floraLab?.enter();
    return;
  }
  showPartCard(p);
});

// ---------- Live data bridge: Dart → scene ----------
// window.floraSetData({soil, airT, humidity, leafT, pump, online, health})
window.floraSetData = (d) => {
  state.raw = d; // keep raw values for the part card + chips
  if (typeof d.soil === 'number') state.soil = d.soil / 100;
  if (typeof d.pump === 'boolean') state.pump = d.pump;
  if (typeof d.online === 'boolean') state.online = d.online;
  if (typeof d.health === 'number') state.leafHealth = d.health;
  const f = (v, u = '') => (v == null ? '—' : `${v}${u}`);
  document.getElementById('chipSoil').textContent = f(d.soil?.toFixed?.(0) ?? d.soil, '%');
  document.getElementById('chipAir').textContent = f(d.airT?.toFixed?.(1) ?? d.airT, '°C');
  document.getElementById('chipHum').textContent = f(d.humidity?.toFixed?.(0) ?? d.humidity, '%');
  document.getElementById('chipLeaf').textContent = f(d.leafT?.toFixed?.(1) ?? d.leafT, '°C');
  document.getElementById('chipPump').textContent = d.pumpState || (d.pump ? 'running' : 'off');
  document.getElementById('chipPumpDot').style.background = d.pump ? '#2e9bc6' : '#9e9e9e';
};

// ---------- Simulation: window.floraSim({time,day,soil,temp,roots}) ----------
window.floraSim = (d) => {
  if (typeof d.time === 'number') state.simTime = d.time;
  if (typeof d.day === 'number') state.simDay = d.day;
  if (typeof d.soil === 'number') state.simSoil = d.soil;
  if (typeof d.temp === 'number') state.simTemp = d.temp;
  if (typeof d.roots === 'boolean') state.showRoots = d.roots;
};
function applySim() {
  // Sun sweeps an arc 06:00 rise → 18:00 set; scene dims at night.
  const h = state.simTime;
  const day = h >= 6 && h <= 18;
  const k = day ? (h - 6) / 12 : 0.5;
  const ang = Math.PI * k;                    // 0 (east) → π (west)
  const elev = day ? Math.sin(ang) * 70 + 8 : 4;
  sun.position.set(Math.cos(ang) * 80, elev, 25);
  const lum = day ? 0.35 + Math.sin(ang) * 0.65 : 0.06;
  sun.intensity = day ? 1.6 * lum + 0.3 : 0.12;
  sun.color.set(day ? 0xfff6e6 : 0x9fb4d8);
  hemi.intensity = 0.35 + lum * 0.75;
  scene.background.setHex(day ? 0xeef3ec : 0x1c2230);
  scene.fog.color.copy(scene.background);
}

// ---------- Camera presets: window.floraSetView('iso'|'top'|'front'|'side') ----------
const VIEWS = {
  iso:   { pos: [52, 46, 72],  tgt: [2, 6, 0] },
  top:   { pos: [2, 105, 0.1], tgt: [2, 0, 0] },
  front: { pos: [2, 14, 88],   tgt: [2, 7, 0] },
  side:  { pos: [98, 24, 0],   tgt: [2, 7, 0] },
};
let camTween = null;
window.floraSetView = (name) => {
  const v = VIEWS[name];
  if (!v) return;
  camTween = {
    fromP: camera.position.clone(), toP: new THREE.Vector3(...v.pos),
    fromT: controls.target.clone(), toT: new THREE.Vector3(...v.tgt),
    t: 0,
  };
};
function stepTween(dt) {
  if (!camTween) return;
  camTween.t = Math.min(1, camTween.t + dt / 0.8);
  const k = camTween.t * camTween.t * (3 - 2 * camTween.t); // smoothstep
  camera.position.lerpVectors(camTween.fromP, camTween.toP, k);
  controls.target.lerpVectors(camTween.fromT, camTween.toT, k);
  if (camTween.t >= 1) camTween = null;
}

// ---------- In-scene toolbar + sim panel ----------
document.querySelectorAll('#toolbar [data-view]').forEach(b => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#toolbar [data-view]').forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    window.floraSetView(b.dataset.view);
  });
});
const simpanel = document.getElementById('simpanel');
document.getElementById('simBtn').addEventListener('click', () => {
  simpanel.style.display = simpanel.style.display === 'block' ? 'none' : 'block';
});
document.getElementById('simTime').addEventListener('input', (e) => {
  document.getElementById('simTimeVal').textContent = `${e.target.value}:00 น.`;
  window.floraSim({ time: +e.target.value });
});
document.getElementById('simDay').addEventListener('input', (e) => {
  document.getElementById('simDayVal').textContent = `${e.target.value} วัน`;
  window.floraSim({ day: +e.target.value });
});
document.getElementById('simSoil').addEventListener('input', (e) => {
  document.getElementById('simSoilVal').textContent = `${e.target.value}%`;
  window.floraSim({ soil: +e.target.value });
});
document.getElementById('simTemp').addEventListener('input', (e) => {
  document.getElementById('simTempVal').textContent = `${e.target.value}°C`;
  window.floraSim({ temp: +e.target.value });
});
document.getElementById('rootsBtn').addEventListener('click', (e) => {
  state.showRoots = !state.showRoots;
  e.currentTarget.classList.toggle('on', state.showRoots);
});

// ---------- Leaf Lab bridge (consumed by lab.js) ----------
const LAB_VIEW = { pos: [9, 14, 47], tgt: [2, 8.5, 21] };
window.FLORA = {
  state,
  sendToHost,
  enterLab() {
    camTween = {
      fromP: camera.position.clone(), toP: new THREE.Vector3(...LAB_VIEW.pos),
      fromT: controls.target.clone(), toT: new THREE.Vector3(...LAB_VIEW.tgt),
      t: 0,
    };
  },
  exitLab() {
    window.floraSetView('iso');
    document.querySelectorAll('#toolbar [data-view]').forEach(x =>
      x.classList.toggle('on', x.dataset.view === 'iso'));
  },
  setSlide(v) { slideGrp.visible = v; },
  flyLeaf,
};

const drySoil = new THREE.Color(0x9a7a52), wetSoil = new THREE.Color(0x3d2a1a);
const sickLeaf = new THREE.Color(0xb8a144), fitLeaf = new THREE.Color(0x5da244);
const scorchLeaf = new THREE.Color(0x9c5a28);
const ledOn = new THREE.Color(0x27e07a), ledOff = new THREE.Color(0x8a2020);
const tmpColor = new THREE.Color();

function applyState(t) {
  // Simulation sandbox drives plant + soil visuals; chips show real sensors.
  const simSoilF = Math.min(1, Math.max(0, state.simSoil / 100));
  soilMat.color.copy(drySoil).lerp(wetSoil, simSoilF);
  const wilt = Math.min(1, Math.max(0, (30 - state.simSoil) / 25));   // dry → droop
  const scorch = Math.min(1, Math.max(0, (state.simTemp - 36) / 8));  // hot → burn
  const lv = lightLevel();
  tmpColor.copy(fitLeaf);
  tmpColor.lerp(sickLeaf, Math.min(1, wilt + (1 - state.leafHealth) * 0.5));
  tmpColor.lerp(scorchLeaf, scorch);
  tmpColor.lerp(fitLeaf, lv * 0.25);
  leafMat.color.copy(tmpColor);
  stemMat.color.copy(tmpColor).multiplyScalar(0.85);
  leaves.forEach((L, i) => {
    const sway = Math.sin(t * 1.2 + i) * 0.03 * (1 - wilt);
    L.mesh.rotation.z = L.baseZ - wilt * 0.85 + sway;
    L.mesh.position.y = L.baseY - wilt * 1.4;
  });
  // X-ray roots view: fade pot shell so the root system shows through
  const fade = state.showRoots ? 0.28 : 1;
  [potBodyMat, rimMat, soilMat].forEach(m => {
    m.transparent = state.showRoots;
    m.opacity = fade;
    m.depthWrite = !state.showRoots;
  });
  growLight.intensity = lv * 90;
  lampLensMat.emissiveIntensity = 0.3 + lv * 1.6;
  lightCone.material.opacity = lv * 0.16;
  const grow = (0.85 + lv * 0.3 + state.simDay * 0.025) * (1 - wilt * 0.3);
  plant.scale.set(grow, (0.8 + lv * 0.35 + state.simDay * 0.04) * (1 - wilt * 0.35), grow);
  ledMat.color.copy(state.online ? ledOn : ledOff);
  ledMat.emissive.copy(ledMat.color);
  ledMat.emissiveIntensity = state.online ? 1.4 + Math.sin(t * 4) * 0.4 : 0.4;
  pumpLedMat.color.set(state.pump ? 0x59b8f0 : 0x555555);
  pumpLedMat.emissive.set(state.pump ? 0x59b8f0 : 0x000000);
  drops.forEach((d, i) => {
    d.visible = state.pump;
    if (state.pump) {
      const u = (t * 0.55 + i / drops.length) % 1;
      d.position.copy(dropPath.getPoint(u));
      if (u > 0.93) d.position.y = 10.6 - (u - 0.93) * 40; // drip into soil
    }
  });
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();

const clock = new THREE.Clock();
(function loop() {
  requestAnimationFrame(loop);
  const dt = clock.getDelta() || 0.016;
  const t = clock.elapsedTime;
  applyState(t);
  applySim();
  stepTween(dt);
  stepLeaf(dt);
  controls.update();
  renderer.render(scene, camera);
})();
