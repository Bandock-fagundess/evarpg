// Apresentação animada (como uma gravação de tela do site em uso)
const CUR = `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M3 2l7 19 2.6-7.4L20 11z" fill="#fff" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
const bar = (on) => `<div class="bar">${['Início', 'Sistemas', 'Campanhas', 'Fichas', 'Mesa'].map(x => `<span class="${x === on ? 'on' : ''}">${x}</span>`).join('')}</div><div class="rec"><b></b>REC</div>`;

let timers = [];
const T = (ms, fn) => timers.push(setTimeout(fn, ms));
const clear = () => { timers.forEach(clearTimeout); timers = []; };
function cursor(demo) { const c = document.createElement('div'); c.className = 'cursor'; c.innerHTML = CUR; c.style.left = '60%'; c.style.top = '80%'; demo.appendChild(c); return c; }
const mv = (c, x, y) => { c.style.left = x + '%'; c.style.top = y + '%'; };
const click = c => { c.classList.remove('click'); void c.offsetWidth; c.classList.add('click'); };

export const SLIDES = [
  {
    t: 'Sua mesa, em qualquer lugar', p: 'Monte cenários em 2D ou 3D, coloque mapas prontos ou os seus, e arraste os personagens. Todo mundo na sala vê a mesma tela, ao vivo.',
    run(d) {
      d.innerHTML = bar('Mesa') + `<div class="d-map" style="background-image:url(img/mapa_taverna.jpg);right:27%"><div class="gridov"></div>
      <div class="d-tok" id="k1" style="left:20%;top:62%;background:#9e2f25">A</div><div class="d-tok" id="k2" style="left:30%;top:70%;background:#2f9488">R</div><div class="d-tok" id="k3" style="left:60%;top:25%;background:#4b2a6a">?</div></div>
      <div class="d-side"><b style="font-family:Cinzel;color:#e8a33d">SALA · K7Q2PX</b><div class="d-log" id="l1">Raul entrou na mesa</div><div class="d-log" id="l2">Mestre moveu Aria</div><div class="d-log" id="l3">Raul: vou até o balcão</div><div class="d-log" id="l4">Mestre trocou o mapa</div></div>`;
      const c = cursor(d), k1 = d.querySelector('#k1'), k2 = d.querySelector('#k2');
      T(300, () => d.querySelector('#l1').classList.add('show'));
      T(700, () => mv(c, 23, 66)); T(1700, () => click(c));
      T(1800, () => { mv(c, 46, 42); k1.style.left = '43%'; k1.style.top = '38%'; });
      T(2700, () => d.querySelector('#l2').classList.add('show'));
      T(3300, () => { k2.style.left = '38%'; k2.style.top = '30%'; d.querySelector('#l3').classList.add('show'); });
      T(4800, () => { d.querySelector('.d-map').style.transition = 'opacity .6s'; d.querySelector('.d-map').style.opacity = 0; });
      T(5400, () => { d.querySelector('.d-map').style.backgroundImage = 'url(img/mapa_floresta.jpg)'; d.querySelector('.d-map').style.opacity = 1; d.querySelector('#l4').classList.add('show'); });
    }
  },
  {
    t: 'Dados em 3D', p: 'Role d4, d6, d8, d10, d12, d20 e d100 com animação. Escreva qualquer fórmula, como 4d6kh3 ou 1d20+5, e o resultado aparece para a mesa toda.',
    run(d) {
      d.innerHTML = bar('Mesa') + `<div class="d-dicebox" id="db"></div>`;
      const box = d.querySelector('#db');
      box.innerHTML = `<canvas id="dcv" style="width:100%;height:100%"></canvas><div style="position:absolute;left:0;right:0;top:12%;text-align:center;font-family:Cinzel;font-size:clamp(28px,5vw,52px);color:#ffcb6b;text-shadow:0 0 20px #e8a33d;opacity:0;transition:.4s" id="dres">18</div>`;
      miniDice(box.querySelector('#dcv'), box.querySelector('#dres'));
    }
  },
  {
    t: 'Fichas em mapa mental', p: 'A ficha é do seu jeito: vida, itens, magias e anotações viram blocos que você arrasta e conecta como quiser. Ideia do Raul.',
    run(d) {
      d.innerHTML = bar('Fichas') + `<svg class="d-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path id="p1" d="M50 50 L20 25"/><path id="p2" d="M50 50 L80 28"/><path id="p3" d="M50 50 L22 78"/><path id="p4" d="M50 50 L78 76"/></svg>
      <div class="d-node" id="n0" style="left:41%;top:46%"><b>ARIA</b><br>Elfa ladina</div>
      <div class="d-node" id="n1" style="left:8%;top:20%"><b>VIDA</b><br>18 / 24 <span style="color:#e05a4b">████░</span></div>
      <div class="d-node" id="n2" style="left:70%;top:22%"><b>DESTREZA</b><br>16 (+3)</div>
      <div class="d-node" id="n3" style="left:8%;top:74%"><b>ITENS</b><br>Adaga sussurrante · Corda · 32 ouro</div>
      <div class="d-node" id="n4" style="left:66%;top:72%"><b>SEGREDO</b><br>Deve a um culto</div>`;
      const c = cursor(d);
      T(200, () => d.querySelector('#n0').classList.add('show'));
      ['1', '2', '3', '4'].forEach((k, i) => T(700 + i * 650, () => { d.querySelector('#n' + k).classList.add('show'); d.querySelector('#p' + k).classList.add('show'); }));
      T(3600, () => mv(c, 72, 25)); T(4500, () => click(c));
      T(4600, () => { mv(c, 76, 40); const n = d.querySelector('#n2'); n.style.transition = 'left .9s,top .9s'; n.style.top = '38%'; n.style.left = '74%'; d.querySelector('#p2').setAttribute('d', 'M50 50 L84 42'); });
    }
  },
  {
    t: 'Crie seu próprio sistema', p: 'Do mais simples ao mais complexo. Preencha os campos e a Eva confere tudo: avisa quando algo não está batendo ou está forte demais, e sugere o ajuste.',
    run(d) {
      d.innerHTML = bar('Sistemas') + `<div class="d-form"><div class="d-field" id="f1"></div><div class="d-field" id="f2"></div><div class="d-field" id="f3"></div><div class="d-field" id="f4"></div></div>
      <div class="d-eva" id="ev"><img src="img/eva.jpg"><div><b style="color:#4fc1b4;font-family:Cinzel">EVA</b><br>"Bola de fogo" tira 21 de dano em média por 1 de custo. Está muito forte. Sugiro custo 3.</div></div>`;
      const vals = ['Nome: Reinos Partidos', 'Dado: 1d20 · alvo 12', 'Atributos: Força, Mente, Alma', 'Bola de fogo · custo 1 · 6d6'];
      const c = cursor(d);
      vals.forEach((v, i) => T(300 + i * 900, () => { mv(c, 30, 20 + i * 12); typeIn(d.querySelector('#f' + (i + 1)), v); }));
      T(4200, () => { d.querySelector('#f4').classList.add('warn'); d.querySelector('#ev').classList.add('show'); });
    }
  },
  {
    t: 'Cenas de cinema', p: 'Monte o cenário em 3D, marque as câmeras e aperte play. A cena roda com faixas de cinema e título para todos os jogadores ao mesmo tempo.',
    run(d) {
      d.innerHTML = bar('Mesa') + `<div class="d-cine" id="cn" style="background-image:url(img/fundo.jpg)"><div class="ttl" id="ct">CAPÍTULO I · O CASTELO DE VALDRIN</div></div>`;
      T(900, () => d.querySelector('#cn').classList.add('lb'));
      T(1900, () => d.querySelector('#ct').classList.add('show'));
    }
  },
  {
    t: 'Jogue com os amigos', p: 'O mestre cria a sala e recebe um código. É só mandar no WhatsApp: quem entrar com o código cai na mesma mesa, com os mesmos dados e o mesmo mapa.',
    run(d) {
      d.innerHTML = bar('Mesa') + `<div class="d-code"><div class="d-codebox" id="cb"></div></div>
      <div class="d-player" id="u1" style="left:12%;top:24%"><i style="background:#e8a33d"></i>mestre_gabriel</div>
      <div class="d-player" id="u2" style="left:66%;top:22%"><i style="background:#2f9488"></i>raul</div>
      <div class="d-player" id="u3" style="left:14%;top:76%"><i style="background:#9e2f25"></i>helena</div>
      <div class="d-player" id="u4" style="left:64%;top:78%"><i style="background:#6a4bb0"></i>talia</div>`;
      typeIn(d.querySelector('#cb'), 'K7Q2PX', 120);
      ['1', '2', '3', '4'].forEach((k, i) => T(1200 + i * 700, () => d.querySelector('#u' + k).classList.add('show')));
    }
  }
];
function typeIn(el, s, sp = 45) { let i = 0; const f = () => { el.textContent = s.slice(0, i++); if (i <= s.length) timers.push(setTimeout(f, sp)); }; f(); }

// mini dado 3D para a apresentação
async function miniDice(cv, res) {
  const THREE = await import('three');
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  const w = cv.clientWidth, h = cv.clientHeight; r.setSize(w, h, false); r.setPixelRatio(Math.min(2, devicePixelRatio));
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, w / h, .1, 50); cam.position.set(0, 4, 7); cam.lookAt(0, 0, 0);
  s.add(new THREE.HemisphereLight(0xffeedd, 0x221100, 1.5)); const L = new THREE.DirectionalLight(0xffffff, 2); L.position.set(3, 6, 4); s.add(L);
  const mk = (g, c, x) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .35, metalness: .3 })); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0xffe3a6, transparent: true, opacity: .6 }))); m.position.set(x, 3, 2); s.add(m); return m; };
  const ds = [mk(new THREE.IcosahedronGeometry(.9), 0xc9822a, -1.6), mk(new THREE.BoxGeometry(1.1, 1.1, 1.1), 0x9e2f25, .2), mk(new THREE.OctahedronGeometry(.9), 0x2f9488, 1.9)];
  const v = ds.map(() => ({ y: 0, sp: new THREE.Vector3(Math.random() * 14, Math.random() * 14, Math.random() * 14) }));
  let t0 = performance.now(), last = t0, alive = true;
  timers.push(setTimeout(() => res.style.opacity = 1, 1700));
  timers.push(setTimeout(() => { alive = false; r.dispose(); }, 9000));
  const tick = now => {
    if (!alive || !cv.isConnected) { r.dispose(); return; }
    const dt = Math.min(.033, (now - last) / 1000); last = now;
    ds.forEach((m, i) => { const q = v[i]; q.y -= 20 * dt; m.position.y += q.y * dt; m.position.z = Math.max(0, m.position.z - dt * 2); if (m.position.y < .7) { m.position.y = .7; q.y = Math.abs(q.y) * .4; q.sp.multiplyScalar(.6); } m.rotation.x += q.sp.x * dt; m.rotation.y += q.sp.y * dt; m.rotation.z += q.sp.z * dt; q.sp.multiplyScalar(.985); });
    r.render(s, cam); requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function runTour(onEnd) {
  const el = id => document.getElementById(id);
  const tour = el('tour'); tour.classList.remove('hidden');
  let i = 0;
  el('tDots').innerHTML = SLIDES.map(() => '<i></i>').join('');
  const show = () => {
    clear();
    const s = SLIDES[i];
    el('tStep').textContent = String(i + 1).padStart(2, '0') + ' / ' + String(SLIDES.length).padStart(2, '0');
    el('tTitle').textContent = s.t; el('tText').textContent = s.p;
    [...el('tDots').children].forEach((d, k) => d.classList.toggle('on', k <= i));
    const nx = el('tNext'); nx.classList.remove('show'); el('tWait').style.display = '';
    nx.textContent = i === SLIDES.length - 1 ? 'Conhecer a Eva ›' : 'Próximo ›';
    // botão aparece depois de 2,5 s para dar tempo de ler
    timers.push(setTimeout(() => { nx.classList.add('show'); el('tWait').style.display = 'none'; }, 2500));
    s.run(el('tDemo'));
  };
  const end = () => { clear(); tour.classList.add('hidden'); el('tDemo').innerHTML = ''; onEnd(); };
  el('tNext').onclick = () => { i++; if (i >= SLIDES.length) end(); else show(); };
  el('tourSkip').onclick = end;
  show();
}
