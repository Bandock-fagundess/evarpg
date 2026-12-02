// Bonecos 3D com corpo, roupa e rosto (procedural, leve)
export const LOOK_DEF = { classe: 'aventureiro', pele: '#e8c19a', cabelo: '#4a2c18', penteado: 'curto', roupa: '#c9822a', roupa2: '#3b4a6b', rosto: 'feliz', olhos: '#2b5d8a', altura: 1 };
export const CLASSES = [['aventureiro', '🧭 Aventureiro'], ['guerreiro', '⚔️ Guerreiro'], ['mago', '🧙 Mago'], ['ladino', '🗡️ Ladino'], ['clerigo', '✨ Clérigo'], ['bardo', '🎻 Bardo'], ['camponês', '🌾 Camponês'], ['monstro', '👹 Monstro']];
export const PENTEADOS = [['curto', 'Curto'], ['longo', 'Longo'], ['coque', 'Coque'], ['moicano', 'Moicano'], ['careca', 'Careca']];
export const ROSTOS = [['feliz', '😊 Feliz'], ['serio', '😐 Sério'], ['bravo', '😠 Bravo'], ['surpreso', '😮 Surpreso'], ['triste', '😢 Triste'], ['malandro', '😏 Malandro']];
export const PELES = ['#f5d6b8', '#e8c19a', '#c9925f', '#a0673d', '#6e4326', '#4a2c1a', '#8fae6b', '#7d8fb3'];

function faceTex(THREE, look) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  
  // bochechas
  x.fillStyle = 'rgba(230,110,110,.28)'; [[70, 160], [186, 160]].forEach(([a, b]) => { x.beginPath(); x.ellipse(a, b, 20, 12, 0, 0, 7); x.fill(); });
  const r = look.rosto;
  // olhos
  [[92, 118], [164, 118]].forEach(([a, b], i) => {
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(a, b, 17, r === 'surpreso' ? 20 : 15, 0, 0, 7); x.fill();
    x.fillStyle = look.olhos; x.beginPath(); x.arc(a + (r === 'malandro' ? 5 : 0), b + 2, 9, 0, 7); x.fill();
    x.fillStyle = '#111'; x.beginPath(); x.arc(a + (r === 'malandro' ? 5 : 0), b + 2, 4.5, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(a + 3, b - 3, 3, 0, 7); x.fill();
    // sobrancelhas
    x.strokeStyle = look.cabelo; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath();
    const s = i ? 1 : -1;
    if (r === 'bravo') { x.moveTo(a - 16 * s * -1, b - 30); x.lineTo(a + 14 * s * -1, b - 20); }
    else if (r === 'triste') { x.moveTo(a - 16 * s * -1, b - 22); x.lineTo(a + 14 * s * -1, b - 30); }
    else if (r === 'surpreso') { x.moveTo(a - 15, b - 36); x.quadraticCurveTo(a, b - 44, a + 15, b - 36); }
    else { x.moveTo(a - 15, b - 28); x.quadraticCurveTo(a, b - 34, a + 15, b - 28); }
    x.stroke();
  });
  // nariz
  x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 4; x.beginPath(); x.moveTo(128, 132); x.lineTo(122, 156); x.lineTo(132, 158); x.stroke();
  // boca
  x.strokeStyle = '#6b2a22'; x.fillStyle = '#7a2a25'; x.lineWidth = 6; x.beginPath();
  if (r === 'feliz') { x.moveTo(100, 180); x.quadraticCurveTo(128, 208, 156, 180); x.stroke(); }
  else if (r === 'malandro') { x.moveTo(104, 186); x.quadraticCurveTo(140, 198, 158, 176); x.stroke(); }
  else if (r === 'triste') { x.moveTo(104, 196); x.quadraticCurveTo(128, 178, 152, 196); x.stroke(); }
  else if (r === 'surpreso') { x.ellipse(128, 190, 11, 15, 0, 0, 7); x.fill(); }
  else if (r === 'bravo') { x.moveTo(104, 192); x.lineTo(152, 188); x.stroke(); }
  else { x.moveTo(108, 188); x.lineTo(148, 188); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildFigure(THREE, look0) {
  const L = Object.assign({}, LOOK_DEF, look0 || {});
  const G = new THREE.Group(); const body = new THREE.Group(); G.add(body);
  const M = (c, r = .7, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, extra));
  const mk = (geo, mat, x = 0, y = 0, z = 0, par = body) => { const k = new THREE.Mesh(geo, mat); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; par.add(k); return k; };
  const pele = M(L.pele, .6), r1 = M(L.roupa, .65), r2 = M(L.roupa2, .7), couro = M('#4a2f1c', .8), metal = M('#b9c2cc', .3, { metalness: .8 }), ouro = M('#d4a640', .3, { metalness: .9 });
  const mon = L.classe === 'monstro';
  // base
  mk(new THREE.CylinderGeometry(.5, .58, .12, 24), M('#1d1712', .5), 0, .06, 0, G);
  mk(new THREE.TorusGeometry(.54, .03, 6, 32), ouro, 0, .12, 0, G).rotation.x = Math.PI / 2;
  // pernas
  const legs = [];
  [-.13, .13].forEach(x => { const lg = new THREE.Group(); lg.position.set(x, .78, 0); body.add(lg); mk(new THREE.CapsuleGeometry(.1, .42, 4, 10), r2, 0, -.3, 0, lg); mk(new THREE.BoxGeometry(.17, .1, .26), couro, 0, -.6, .05, lg); legs.push(lg); });
  // tronco
  const robe = L.classe === 'mago' || L.classe === 'clerigo';
  if (robe) mk(new THREE.CylinderGeometry(.2, .42, .95, 18), r1, 0, .72);
  const torso = mk(new THREE.CapsuleGeometry(.22, .34, 6, 14), r1, 0, 1.08); torso.scale.set(1, 1, .75);
  mk(new THREE.TorusGeometry(.22, .045, 6, 20), couro, 0, .9).rotation.x = Math.PI / 2; // cinto
  mk(new THREE.BoxGeometry(.08, .07, .04), ouro, 0, .9, .2);
  // braços
  const arms = [];
  [-1, 1].forEach(s => { const a = new THREE.Group(); a.position.set(.3 * s, 1.27, 0); body.add(a); mk(new THREE.CapsuleGeometry(.075, .36, 4, 10), robe ? r1 : r1, 0, -.22, 0, a); mk(new THREE.SphereGeometry(.075, 10, 8), pele, 0, -.46, 0, a); a.rotation.z = .12 * s; arms.push(a); });
  // cabeça
  const head = new THREE.Group(); head.position.y = 1.62; body.add(head);
  const hs = mon ? 1.15 : 1;
  const face = faceTex(THREE, L);
  const ball = mk(new THREE.SphereGeometry(.24 * hs, 24, 18), pele, 0, 0, 0, head); ball.scale.set(.95, 1.02, .92);
  const fm = new THREE.MeshStandardMaterial({ map: face, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 });
  const fc = mk(new THREE.SphereGeometry(.243 * hs, 24, 16, Math.PI / 2 - .95, 1.9, .75, 1.45), fm, 0, 0, 0, head); fc.scale.set(.95, 1.02, .92); fc.castShadow = false;
  [-1, 1].forEach(s => mk(new THREE.SphereGeometry(.05, 8, 6), pele, .225 * s * hs, 0, -.01, head)); // orelhas
  // cabelo
  const cab = M(L.cabelo, .85);
  if (!mon && L.penteado !== 'careca') {
    const top = mk(new THREE.SphereGeometry(.25, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), cab, 0, .08, -.03, head); top.scale.set(.95, .8, .95);
    if (L.penteado === 'longo') mk(new THREE.BoxGeometry(.44, .5, .12), cab, 0, -.12, -.2, head);
    if (L.penteado === 'coque') mk(new THREE.SphereGeometry(.11, 12, 10), cab, 0, .2, -.2, head);
    if (L.penteado === 'moicano') { top.scale.set(.3, 1.3, 1); }
  }
  if (mon) [-1, 1].forEach(s => { const h = mk(new THREE.ConeGeometry(.06, .25, 8), M('#e8dcc0', .5), .14 * s, .3, 0, head); h.rotation.z = -.4 * s; });
  // acessórios por classe
  const hand = arms[1];
  switch (L.classe) {
    case 'guerreiro': {
      [-1, 1].forEach(s => mk(new THREE.SphereGeometry(.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal, .3 * s, 1.32));
      mk(new THREE.CapsuleGeometry(.235, .3, 6, 14), metal, 0, 1.1).scale.set(1.02, .9, .8);
      const sw = new THREE.Group(); sw.position.set(0, -.48, .05); hand.add(sw); mk(new THREE.BoxGeometry(.05, .75, .02), metal, 0, .42, 0, sw); mk(new THREE.BoxGeometry(.2, .04, .05), ouro, 0, .05, 0, sw);
      sw.rotation.x = -.5;
      const sh = mk(new THREE.CylinderGeometry(.24, .24, .04, 20), r2, 0, -.25, .1, arms[0]); sh.rotation.x = Math.PI / 2; break; }
    case 'mago': {
      const hat = mk(new THREE.ConeGeometry(.3, .55, 18), r2, 0, .42, 0, head); mk(new THREE.CylinderGeometry(.4, .4, .03, 24), r2, 0, .17, 0, head);
      mk(new THREE.CylinderGeometry(.025, .025, 1.3, 8), couro, 0, -.2, 0, hand); const orb = mk(new THREE.SphereGeometry(.08, 12, 10), new THREE.MeshStandardMaterial({ color: 0x8ad8ff, emissive: 0x3aa0ff, emissiveIntensity: 1.5 }), 0, .45, 0, hand); G.userData.orb = orb; break; }
    case 'ladino': {
      const capuz = mk(new THREE.SphereGeometry(.29, 18, 12, Math.PI, Math.PI, 0, Math.PI * .75), r2, 0, .03, -.02, head); capuz.material = r2.clone(); capuz.material.side = THREE.DoubleSide;
      mk(new THREE.BoxGeometry(.5, .6, .04), r2, 0, 1.05, -.2); const dg = mk(new THREE.BoxGeometry(.03, .3, .015), metal, 0, -.6, .04, hand); break; }
    case 'clerigo': {
      mk(new THREE.TorusGeometry(.2, .02, 6, 24), new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffd76a, emissiveIntensity: 1.2 }), 0, .32, 0, head).rotation.x = Math.PI / 2;
      mk(new THREE.BoxGeometry(.06, .2, .02), ouro, 0, 1.15, .2); mk(new THREE.BoxGeometry(.14, .05, .02), ouro, 0, 1.18, .2); break; }
    case 'bardo': {
      const hat = mk(new THREE.CylinderGeometry(.2, .3, .14, 16), r2, 0, .24, 0, head); mk(new THREE.ConeGeometry(.03, .35, 6), M('#e84a4a'), .18, .38, -.05, head).rotation.z = -.8;
      const lute = new THREE.Group(); lute.position.set(-.05, 1.0, .25); body.add(lute); mk(new THREE.SphereGeometry(.15, 14, 10), couro, 0, 0, 0, lute).scale.set(1, 1.2, .4); mk(new THREE.BoxGeometry(.05, .4, .03), couro, 0, .3, 0, lute); lute.rotation.z = .7; break; }
    case 'aventureiro': {
      mk(new THREE.BoxGeometry(.34, .4, .16), couro, 0, 1.1, -.25); mk(new THREE.TorusGeometry(.06, .02, 6, 12), metal, .12, .9, .18); break; }
    case 'camponês': {
      mk(new THREE.CylinderGeometry(.38, .38, .03, 20), M('#d9c27a', .9), 0, .2, 0, head); mk(new THREE.CylinderGeometry(.16, .2, .16, 14), M('#d9c27a', .9), 0, .28, 0, head); break; }
    case 'monstro': { torso.scale.set(1.25, 1.05, .9); arms.forEach(a => a.scale.set(1.4, 1.15, 1.4)); break; }
  }
  body.scale.setScalar(L.altura || 1);
  G.userData.fig = { body, head, arms, legs, ph: Math.random() * 6 };
  return G;
}

// animação de respirar / olhar em volta
export function animFigure(o, t) {
  const f = o.userData.fig; if (!f) return; const p = t * 1.6 + f.ph;
  const mv = f.move || 0; f.k = (f.k || 0) + ((mv ? 1 : 0) - (f.k || 0)) * .2; const k = f.k;
  const fr = mv === 2 ? 14 : 8.5, amp = mv === 2 ? .95 : .55; f.wp = (f.wp || 0) + (mv ? fr / 60 : 0); const w = Math.sin(f.wp);
  f.body.position.y = Math.sin(p * 2) * .012 * (1 - k) + Math.abs(w) * (mv === 2 ? .11 : .05) * k;
  f.body.scale.y = (f.body.scale.x) * (1 + Math.sin(p * 2) * .012 * (1 - k));
  f.body.rotation.x = (mv === 2 ? .22 : .06) * k;
  f.head.rotation.y = Math.sin(p * .5) * .35 * (1 - k); f.head.rotation.x = Math.sin(p * .7) * .05 - f.body.rotation.x * .5;
  f.arms[0].rotation.x = Math.sin(p) * .12 * (1 - k) - w * amp * .9 * k; f.arms[1].rotation.x = -Math.sin(p) * .12 * (1 - k) + w * amp * .9 * k;
  f.legs[0].rotation.x = w * amp * k; f.legs[1].rotation.x = -w * amp * k;
  if (o.userData.orb) o.userData.orb.material.emissiveIntensity = 1.2 + Math.sin(t * 4) * .6;
}
