import * as THREE from 'three';

let renderer, scene, camera, layer, resEl, running = false, dice = [], t0 = 0, onDone = null;
const COLORS = [0xc9822a, 0x2f9488, 0x9e2f25, 0x6a4bb0, 0x2c6fb0, 0x3b7d3a];

function init() {
  if (renderer) return;
  layer = document.createElement('div'); layer.id = 'diceLayer'; document.body.appendChild(layer);
  resEl = document.createElement('div'); resEl.className = 'diceres'; document.body.appendChild(resEl);
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  layer.appendChild(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, 1, .1, 100);
  camera.position.set(0, 17, 11); camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffeedd, 0x221100, 1.4));
  const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(4, 10, 6); scene.add(d);
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .35 }));
  shadowPlane.rotation.x = -Math.PI / 2; scene.add(shadowPlane);
  renderer.shadowMap.enabled = true; d.castShadow = true; shadowPlane.receiveShadow = true;
  d.shadow.camera.left = d.shadow.camera.bottom = -10; d.shadow.camera.right = d.shadow.camera.top = 10;
  addEventListener('resize', resize); resize();
}
function resize() { if (!renderer) return; renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }

function geo(f) {
  switch (f) {
    case 4: return new THREE.TetrahedronGeometry(1.05);
    case 6: return new THREE.BoxGeometry(1.25, 1.25, 1.25);
    case 8: return new THREE.OctahedronGeometry(1);
    case 10: case 100: { const g = new THREE.CylinderGeometry(0, .95, .8, 5, 1); const g2 = g.clone(); g2.rotateX(Math.PI); g.translate(0, .4, 0); g2.translate(0, -.4, 0); return merge([g, g2]); }
    case 12: return new THREE.DodecahedronGeometry(1);
    default: return new THREE.IcosahedronGeometry(1.05);
  }
}
function merge(gs) { const pos = []; gs.forEach(g => { const n = g.toNonIndexed(); pos.push(...n.attributes.position.array); }); const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.computeVertexNormals(); return m; }

function label(v, color) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = 'rgba(15,10,6,.85)'; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill();
  x.strokeStyle = color; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#ffe3a6'; x.font = 'bold 62px Cinzel, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(v, 64, 68);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, opacity: 0 }));
  s.scale.set(1.3, 1.3, 1); return s;
}

// roll = { total, dice:[{f,v}], expr, who }
export function animateRoll(roll, done) {
  init(); onDone = done; fade = false;
  dice.forEach(d => { scene.remove(d.mesh); scene.remove(d.lab); }); dice = [];
  const list = roll.dice.slice(0, 12);
  const n = list.length;
  list.forEach((d, i) => {
    const col = COLORS[(d.f === 20 ? 0 : d.f === 6 ? 2 : d.f === 100 ? 3 : d.f === 12 ? 4 : d.f === 8 ? 5 : 1)];
    const vip = !!window.__vip; const mat = new THREE.MeshStandardMaterial({ color: vip ? 0xd9a93a : col, roughness: vip ? .22 : .35, metalness: vip ? .85 : .25, emissive: vip ? 0x3a2600 : 0x000000, flatShading: true });
    const g = geo(d.f);
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 1), new THREE.LineBasicMaterial({ color: 0xffe3a6, transparent: true, opacity: .55 }));
    mesh.add(edges);
    const tx = (i - (n - 1) / 2) * Math.min(2.2, 9 / Math.max(1, n));
    const st = { x: -7 + Math.random() * 2, y: 3 + Math.random() * 2, z: 5 + Math.random() };
    const vel = { x: (tx - st.x) / 1.15, y: 6 + Math.random() * 2, z: (-.5 + Math.random() - st.z) / 1.15 };
    const spin = new THREE.Vector3(Math.random() * 18 - 9, Math.random() * 18 - 9, Math.random() * 18 - 9);
    mesh.position.set(st.x, st.y, st.z);
    const lab = label(d.v, '#' + col.toString(16).padStart(6, '0'));
    scene.add(mesh); scene.add(lab);
    dice.push({ mesh, lab, vel, spin, size: d.f === 6 ? .62 : .8, delay: i * .06, settled: false });
  });
  resEl.classList.remove('show');
  layer.style.opacity = 1;
  t0 = performance.now(); last = t0;
  if (!running) { running = true; requestAnimationFrame(tick); }
  setTimeout(() => {
    resEl.innerHTML = `${roll.total}<small>${roll.who ? roll.who + ' · ' : ''}${roll.expr} → ${roll.detail}</small>`;
    resEl.classList.add('show');
    dice.forEach(d => { d.lab.position.copy(d.mesh.position).add(new THREE.Vector3(0, 1.5, 0)); });
  }, 1700);
  setTimeout(() => { resEl.classList.remove('show'); fade = true; }, 4600);
  setTimeout(() => { onDone && onDone(); }, 1800);
}
let last = 0, fade = false;
function tick(now) {
  const dt = Math.min(.033, (now - last) / 1000); last = now; const el = (now - t0) / 1000;
  dice.forEach(d => {
    if (el < d.delay) return;
    if (!d.settled) {
      d.vel.y -= 22 * dt;
      d.mesh.position.x += d.vel.x * dt; d.mesh.position.y += d.vel.y * dt; d.mesh.position.z += d.vel.z * dt;
      if (d.mesh.position.y < d.size) { d.mesh.position.y = d.size; d.vel.y = Math.abs(d.vel.y) * .42; d.vel.x *= .6; d.vel.z *= .6; d.spin.multiplyScalar(.6); if (Math.abs(d.vel.y) < .8) { d.vel.y = 0; } }
      d.mesh.rotation.x += d.spin.x * dt; d.mesh.rotation.y += d.spin.y * dt; d.mesh.rotation.z += d.spin.z * dt;
      d.spin.multiplyScalar(.985);
      if (el > 1.6) { d.settled = true; }
    }
    if (el > 1.65) { d.lab.position.copy(d.mesh.position).add(new THREE.Vector3(0, 1.5, 0)); d.lab.material.opacity = Math.min(1, d.lab.material.opacity + dt * 4); }
  });
  if (fade) { layer.style.opacity = Math.max(0, +layer.style.opacity - dt * 1.6); if (+layer.style.opacity <= 0) { fade = false; running = false; dice.forEach(d => { scene.remove(d.mesh); scene.remove(d.lab); }); dice = []; renderer.render(scene, camera); return; } }
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
