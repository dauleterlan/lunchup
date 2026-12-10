// Тірі 3D ланч-бокс (three.js): .b3d контейнерлеріне өздігінен орнатылады
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

let seed = 11; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed - 1) / 2147483646 * (b - a); };
const M = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .45, clearcoat: .5, clearcoatRoughness: .3, ...o });

function lunchbox() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(3.2, 1.1, 2.2, 6, .22), M(0x22A04A, { roughness: .5 })); body.position.y = .55; g.add(body);
  const inner = new THREE.Mesh(new RoundedBoxGeometry(3.0, .2, 2.0, 4, .1), M(0x14602b, { roughness: .8 })); inner.position.y = 1.02; g.add(inner);
  const rice = new THREE.InstancedMesh(new THREE.SphereGeometry(.06, 8, 6), M(0xFBF7EC, { roughness: .5 }), 240);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 240; i++) { m4.compose(new THREE.Vector3(rnd(-1.4, -.25), rnd(1.08, 1.3), rnd(-.85, .85)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd(0, 3), 0)), new THREE.Vector3(1.5, 1, 1)); rice.setMatrixAt(i, m4); }
  g.add(rice);
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new RoundedBoxGeometry(.55, .26, 1.5, 4, .12), M(0xD4832F, { clearcoat: .8 })); m.position.set(-.05 + i * .5, 1.25, 0); m.rotation.z = rnd(-.15, .15); g.add(m);
    for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.5, .02, .06), M(0x6a3310)); s.position.set(-.05 + i * .5, 1.385, -.5 + k * .5); s.rotation.y = .5; g.add(s); } }
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.15, 24, 16), M(0xEE4433, { clearcoat: 1, roughness: .2 })); m.position.set(rnd(1.05, 1.4), rnd(1.15, 1.3), rnd(-.8, .8)); g.add(m); }
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .06, 24), M(0xA6DD70)); m.position.set(rnd(1.0, 1.45), rnd(1.12, 1.25), rnd(-.8, .8)); m.rotation.set(rnd(-.6, .6), 0, rnd(-.6, .6)); g.add(m); }
  const lid = new THREE.Mesh(new RoundedBoxGeometry(3.3, .16, 2.3, 6, .08), M(0xC8F25A, { roughness: .25, clearcoat: 1 })); lid.position.set(-.3, 2.6, -.9); lid.rotation.set(-.55, .15, .12); g.add(lid);
  g.userData.lid = lid;
  return g;
}
function coin() { const c = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .11, 40), M(0xFFC233, { metalness: .45, roughness: .28, clearcoat: 1, emissive: 0x5a3a00, emissiveIntensity: .3 })); return c; }

function mount(el) {
  if (el.dataset.on) return; el.dataset.on = 1;
  const W = el.clientWidth || 280, H = el.clientHeight || 280;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  el.appendChild(r.domElement);
  const s = new THREE.Scene();
  s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture;
  const cam = new THREE.PerspectiveCamera(30, W / H, .1, 100); cam.position.set(6, 5.6, 9); cam.lookAt(0, 1.2, 0);
  const key = new THREE.DirectionalLight(0xfff1dd, 2.2); key.position.set(-4, 8, 6); s.add(key);
  s.add(new THREE.AmbientLight(0xffffff, .5));
  const rim = new THREE.PointLight(0xFF9A4A, 30, 30); rim.position.set(5, 3, -4); s.add(rim);
  const box = lunchbox(); s.add(box);
  const studio = el.dataset.studio != null;
  if (studio) {
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
    box.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .22 })); g.rotation.x = -Math.PI / 2; g.position.y = -.25; g.receiveShadow = true; s.add(g);
    cam.position.set(7.5, 6.2, 9.5); cam.fov = 27; cam.updateProjectionMatrix(); cam.lookAt(0, 1.0, 0);
  }
  const coins = (el.dataset.studio != null ? [[2.3, 2.2, .9], [-2.1, 1.6, 1.4], [1.6, 3.3, -1.2]] : [[2.4, 2.0, 1.2], [-2.5, 1.3, 1.3], [2.5, 3.0, -.6]]).map((p, i) => { const c = coin(); c.position.set(...p); c.rotation.set(1.2, i, .4); s.add(c); return c; });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(.32, 40, 30), M(0xFF7A1A, { clearcoat: 1, roughness: .15 })); orb.position.set(-2.2, 2.7, -.2); s.add(orb);
  let t0 = performance.now(), drag = 0, vx = 0, last = null;
  el.addEventListener('pointerdown', e => { last = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (last == null) return; vx = (e.clientX - last) * .01; drag += vx; last = e.clientX; });
  el.addEventListener('pointerup', () => last = null);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function loop(t) {
    const k = window.__b3dT ?? (t - t0) / 1000;
    box.rotation.y = window.__b3dSpin != null ? -.5 + k * window.__b3dSpin : still ? -.5 : -.5 + Math.sin(k * .6) * .5 + drag;
    box.position.y = studio ? 0 : Math.sin(k * 1.6) * .12;
    box.userData.lid.position.y = 2.6 + Math.sin(k * 1.6 + 1) * .18;
    coins.forEach((c, i) => { c.rotation.y = k * (1.2 + i * .3); c.position.y += Math.sin(k * 2 + i) * .004; });
    orb.position.y = 2.7 + Math.sin(k * 1.3) * .25;
    r.render(s, cam);
    if (!still && document.body.contains(el)) requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
const scan = () => document.querySelectorAll('.b3d').forEach(el => { if (el.offsetParent !== null) mount(el); });
scan();
new MutationObserver(scan).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
