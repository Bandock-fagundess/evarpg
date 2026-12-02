// Mesa virtual: 2D, 3D, cinema, dados e tempo real
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { TransformControls } from 'three/addons/TransformControls.js';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { Eva, rollDice, Gen, rumo } from './eva.js';
import { animateRoll } from './dice3d.js';
import { buildFigure, animFigure, LOOK_DEF, CLASSES, PENTEADOS, ROSTOS, PELES } from './figure.js';
import { esc, shrink } from './sheet.js';
import { mountMapaVivo } from './mv/editor.js';
import { PRESETS as MV_PRESETS } from './mv/presets.js';

const MAPS = [{ n: 'Taverna', u: 'img/mapa_taverna.jpg' }, { n: 'Floresta', u: 'img/mapa_floresta.jpg' }];
const PROPS = [['boneco', '🧍', 'Boneco'], ['arvore', '🌳', 'Árvore'], ['pinheiro', '🌲', 'Pinheiro'], ['pedra', '🪨', 'Pedra'], ['casa', '🏠', 'Casa'], ['torre', '🗼', 'Torre'], ['muro', '🧱', 'Muro'], ['bau', '🧰', 'Baú'], ['fogueira', '🔥', 'Fogueira'], ['barril', '🛢️', 'Barril'], ['coluna', '🏛️', 'Coluna'], ['portal', '🌀', 'Portal']];
const TCOL = ['#9e2f25', '#2f9488', '#c9822a', '#6a4bb0', '#2c6fb0', '#3b7d3a', '#b0306a', '#555'];
const uid = () => Math.random().toString(36).slice(2, 9);

export function mountTable(root, ctx) {
  // ctx: { sb, me:{id,username}, room:{code,name,owner,system_id,state}, sys, onLeave }
  const isMaster = ctx.room.owner === ctx.me.id;
  const S = Object.assign({ mode: '2d', map: MAPS[0].u, grid: true, tokens: [], props: [], shots: [], light: 'entardecer', title: '', objetivo: '' }, ctx.room.state || {});
  if (!S.tokens.length) S.tokens = [{ id: uid(), x: 420, y: 560, c: TCOL[0], label: 'A' }, { id: uid(), x: 500, y: 600, c: TCOL[1], label: 'B' }];
  root.innerHTML = `<div id="mesa">
    <div class="tb">
      <button class="btn ghost sm" id="leave">‹ Sair</button>
      <b style="font-family:var(--fT)">${esc(ctx.room.name)}</b>
      <span class="code" id="code" title="Copiar código">${ctx.room.code}</span>
      <span class="chip">${isMaster ? 'Você é o mestre' : 'Jogador'}</span>
      <div class="players" id="players"></div><div class="sp"></div>
      <button class="btn ghost sm" id="report" title="Denunciar">🚩</button>
      <button class="btn sm ${S.mode === '2d' ? '' : 'ghost'}" id="m2d">2D</button><button class="btn sm ${S.mode === '3d' ? '' : 'ghost'}" id="m3d">3D</button>
    </div>
    <div class="stage" id="stage">
      <canvas id="c2d"></canvas><div id="c3dWrap" style="position:absolute;inset:0"></div><div id="mvWrap" style="position:absolute;inset:0;display:none"></div>
      <div class="letterbox t"></div><div class="letterbox b"></div><div class="cinetitle" id="cineTitle"></div>
      <div class="tools" id="tools"></div><div class="drawer card hidden" id="drawer"></div>
    </div>
    <div class="side">
      <div class="sect"><h4>DADOS</h4>
        <div class="dicebtns">${[4, 6, 8, 10, 12, 20].map(f => `<button data-f="${f}">d${f}</button>`).join('')}</div>
        <div class="row" style="margin-top:6px"><input id="dexpr" placeholder="ex: 2d6+3 ou 4d6kh3" style="padding:6px 9px"><button class="btn sm" id="droll">Rolar</button></div>
      </div>
      <div class="sect"><h4>EVA ${isMaster ? '· PARA O MESTRE' : '· PARA VOCÊ'}</h4><div class="row" style="flex-wrap:wrap;gap:5px" id="evaBtns"></div></div>
      <div id="log"></div>
      <form class="sect row" id="chatF" style="border-top:1px solid var(--line);border-bottom:0"><input id="chatI" placeholder="Fale com a mesa..." autocomplete="off"><button class="btn sm">›</button></form>
    </div></div>`;
  const $ = s => root.querySelector(s);
  const log = (html, cls = '') => { const d = document.createElement('div'); d.className = 'l ' + cls; d.innerHTML = html; $('#log').appendChild(d); $('#log').scrollTop = 1e9; };
  ctx.sb.from('eva_chat').select('username,kind,text').eq('room_code', ctx.room.code).order('created_at', { ascending: false }).limit(30).then(({ data }) => (data || []).reverse().forEach(c => log(`<span class="n">${esc(c.username)}</span><br>${c.kind === 'roll' ? '🎲 ' : ''}${esc(c.text)}`, c.kind === 'roll' ? 'roll' : '')));
  log(`Sala <b>${ctx.room.code}</b> aberta. ${isMaster ? 'Mande esse código para os jogadores.' : 'Bem-vindo à mesa!'}`, 'sys');

  // ---------- tempo real ----------
  const ch = ctx.sb.channel('eva-room-' + ctx.room.code, { config: { broadcast: { self: false }, presence: { key: ctx.me.id } } });
  const send = (event, payload) => ch.send({ type: 'broadcast', event, payload });
  let saveT = null;
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => ctx.sb.from('eva_rooms').update({ state: S, updated_at: new Date().toISOString() }).eq('code', ctx.room.code).then(() => { }), 1200); };
  const pushState = () => { send('state', S); persist(); };
  ch.on('broadcast', { event: 'state' }, ({ payload }) => { Object.assign(S, payload); refresh(); })
    .on('broadcast', { event: 'tok' }, ({ payload }) => { const t = S.tokens.find(t => t.id === payload.id); if (t) { t.x = payload.x; t.y = payload.y; if (payload.rot != null) t.rot = payload.rot; draw2d(); if (S.mode === '3d') syncProps(); } })
    .on('broadcast', { event: 'prop' }, ({ payload }) => { const p = S.props.find(p => p.id === payload.id); if (p) { Object.assign(p, payload); syncProps(); } })
    .on('broadcast', { event: 'mapop' }, ({ payload }) => { if (mv) { mv.applyOp(payload); S.mapa = mv.doc; } else if (payload.t === 'doc') { S.mapa = payload.doc; refresh(); } })
    .on('broadcast', { event: 'walk' }, ({ payload }) => { if (payload.mv) { const t = S.tokens.find(t => t.id === payload.id); if (t) { t.x = payload.x; t.y = payload.y; } if (mv) mv.walkTok(payload.id, payload.x, payload.y); return; } if (S.mode === '3d' && three_walk) three_walk(payload); else { const t = payload.kind === 'tok' ? S.tokens.find(t => t.id === payload.id) : S.props.find(p => p.id === payload.id); if (t) { if (payload.kind === 'tok') { t.x = (payload.to[0] + 15) / 30 * 1000; t.y = (payload.to[2] + 15) / 30 * 1000; draw2d(); } else t.pos = payload.to; } } })
    .on('broadcast', { event: 'roll' }, ({ payload }) => showRoll(payload, false))
    .on('broadcast', { event: 'chat' }, ({ payload }) => log(`<span class="n">${esc(payload.u)}</span><br>${esc(payload.t)}`))
    .on('broadcast', { event: 'cine' }, ({ payload }) => playCine(payload, false))
    .on('broadcast', { event: 'ping' }, ({ payload }) => ping(payload.x, payload.y, payload.c))
    .on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState(); const list = Object.values(st).map(a => a[0]);
      $('#players').innerHTML = list.map(p => `<span class="${p.id === ctx.room.owner ? 'm' : ''}">${p.id === ctx.room.owner ? '👑 ' : ''}${esc(p.u)}</span>`).join('');
    })
    .on('presence', { event: 'join' }, ({ newPresences }) => newPresences.forEach(p => p.id !== ctx.me.id && log(`${esc(p.u)} entrou na mesa`, 'sys')))
    .subscribe(async s => { if (s === 'SUBSCRIBED') await ch.track({ id: ctx.me.id, u: ctx.me.username }); });

  $('#report').onclick = () => {
    const names = Object.values(ch.presenceState()).map(a => a[0].u).filter(u => u !== ctx.me.username);
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="card col"><h3>Denunciar</h3><label class="f">Quem<select id="rpU"><option value="">(a sala em geral)</option>${names.map(n => `<option>${esc(n)}</option>`).join('')}</select></label><label class="f">O que aconteceu<textarea id="rpT" placeholder="Conte o que aconteceu"></textarea></label><div class="row"><div class="sp"></div><button class="btn ghost sm" id="rpX">Cancelar</button><button class="btn red sm" id="rpS">Enviar denúncia</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector('#rpX').onclick = () => m.remove();
    m.querySelector('#rpS').onclick = async () => { const t = m.querySelector('#rpT').value.trim(); if (!t) return; await ctx.sb.from('eva_reports').insert({ reporter: ctx.me.id, target_username: m.querySelector('#rpU').value || null, room_code: ctx.room.code, reason: t }); m.remove(); toast('Denúncia enviada ao dono do site'); };
  };
  $('#code').onclick = () => { navigator.clipboard?.writeText(ctx.room.code); toast('Código copiado: ' + ctx.room.code); };
  let disposed = false;
  const cleanupMesa = () => { if (disposed) return; disposed = true; try { ctx.sb.removeChannel(ch); } catch { } try { three && three.dispose(); } catch { } try { mv && mv.dispose(); } catch { } try { ro.disconnect(); } catch { } window.removeEventListener('eva-roll', onSheetRoll); removeEventListener('keydown', onKey3d); };
  (window.__pageCleanup = window.__pageCleanup || []).push(cleanupMesa);
  $('#leave').onclick = () => { cleanupMesa(); ctx.onLeave(); };

  // ---------- dados ----------
  const doRoll = (expr, label = '', mod = 0) => {
    const r = rollDice(expr); if (!r) return toast('Fórmula inválida. Ex: 1d20+3');
    if (mod) { r.total += mod; r.detail += (mod > 0 ? ' +' : ' ') + mod; r.expr += (mod > 0 ? '+' : '') + mod; }
    const p = { ...r, who: ctx.me.username, label }; showRoll(p, true); send('roll', p); ctx.sb.from('eva_chat').insert({ room_code: ctx.room.code, username: ctx.me.username, kind: 'roll', text: `${label ? label + ': ' : ''}${r.expr} = ${r.total} (${r.detail})` }).then(() => { });
  };
  function showRoll(p, mine) {
    animateRoll(p);
    setTimeout(() => {
      log(`<span class="n">${esc(p.who)}${p.label ? ' · ' + esc(p.label) : ''}</span><br><span class="res">${p.total}</span> <span class="mono" style="font-size:12px;color:var(--mute)">${esc(p.expr)} → ${esc(p.detail)}</span>`, 'roll');
      if (mine && p.nat === 20) Eva.say(null, { key: 'critico' });
      if (mine && p.nat === 1) Eva.say(null, { key: 'falha' });
    }, 1700);
  }
  root.querySelectorAll('.dicebtns button').forEach(b => b.onclick = () => doRoll('1d' + b.dataset.f));
  $('#droll').onclick = () => doRoll($('#dexpr').value || '1d20');
  $('#dexpr').onkeydown = e => { if (e.key === 'Enter') doRoll(e.target.value || '1d20'); };
  const onSheetRoll = e => doRoll(e.detail.expr, e.detail.label, e.detail.mod >= 10 && ctx.sys?.mod?.includes('10') ? Math.floor((e.detail.mod - 10) / 2) : 0);
  window.addEventListener('eva-roll', onSheetRoll);

  // ---------- chat + Eva ----------
  let msgs = [];
  $('#chatF').onsubmit = e => {
    e.preventDefault(); const t = $('#chatI').value.trim(); if (!t) return; $('#chatI').value = '';
    log(`<span class="n">${esc(ctx.me.username)}</span><br>${esc(t)}`); send('chat', { u: ctx.me.username, t }); ctx.sb.from('eva_chat').insert({ room_code: ctx.room.code, username: ctx.me.username, text: t }).then(() => { });
    msgs.push(t);
    if (isMaster && S.objetivo && msgs.length % 6 === 0) {
      const r = rumo(S.objetivo, msgs.slice(-6).join(' '));
      if (r !== null && r < .12) { const tw = Gen.reviravolta(); Eva.say('A história está se afastando do objetivo da campanha. Que tal esta reviravolta para trazer o grupo de volta?', { actions: [{ label: 'Ver ideia', cls: 'teal', fn: () => evaOut('Reviravolta para retomar o rumo', tw) }] }); }
    }
  };
  const evaOut = (title, txt) => { log(`<span class="n" style="color:var(--teal)">EVA · ${esc(title)}</span><br>${esc(txt).replace(/\n/g, '<br>')}${isMaster ? '<br><small style="color:var(--mute)">(só você vê)</small>' : ''}`, 'eva'); };
  const evaB = isMaster ? [
    ['🌀 Reviravolta', () => { Eva.say(null, { key: 'reviravolta' }); evaOut('Reviravolta', Gen.reviravolta()); }],
    ['🏁 Final', () => evaOut('Ideia de final', Gen.final())], ['🧑 NPC', () => evaOut('NPC', Gen.npc())],
    ['🗡 Item', () => evaOut('Item', Gen.item())], ['🪝 Gancho', () => evaOut('Gancho', Gen.gancho())],
    ['🎯 Objetivo', () => { const o = prompt('Qual é o objetivo da campanha? (a Eva avisa se a história fugir muito dele)', S.objetivo || ''); if (o != null) { S.objetivo = o; persist(); toast('Objetivo salvo'); } }]
  ] : [
    ['🤔 Me ajuda a decidir', () => evaOut('Três caminhos', ['Cauteloso: observe antes de agir. Pergunte, investigue, espere a hora certa.', 'Ousado: aja agora, de frente. Assuma o risco e force a cena a andar.', 'Esperto: use o que ninguém notou. Um item, um NPC, um detalhe do cenário.'].join('\n'))],
    ['🗡 Ideia de item', () => evaOut('Item', Gen.item())], ['💬 Fala do personagem', () => evaOut('Fala', pickLine())]
  ];
  evaB.forEach(([l, f]) => { const b = document.createElement('button'); b.className = 'btn ghost sm'; b.textContent = l; b.onclick = f; $('#evaBtns').appendChild(b); });
  const pickLine = () => ['"Eu já vi esse símbolo antes... e da última vez alguém morreu."', '"Confio em vocês. Mas não confio nele."', '"Se a gente voltar agora, nunca vai saber a verdade."', '"Tem algo errado nessa vila. Ninguém aqui tem sombra."'][Math.floor(Math.random() * 4)];

  // ---------- 2D ----------
  const cv = $('#c2d'), g = cv.getContext('2d'); const view = { x: 0, y: 0, z: 1 }; let mapImg = new Image(); let pings = [];
  const loadMap = () => { mapImg = new Image(); mapImg.crossOrigin = 'anonymous'; mapImg.onload = () => { fit(); draw2d(); }; mapImg.src = S.map; };
  function size2d() { if (!$('#stage')) return; const r = $('#stage').getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio; }
  function fit() { if (!$('#stage')) return; const r = $('#stage').getBoundingClientRect(); const W = 1000, H = 1000 * (mapImg.height / mapImg.width || 1); view.z = Math.min(r.width / W, r.height / H) * .95; view.x = (r.width - W * view.z) / 2; view.y = (r.height - H * view.z) / 2; }
  function draw2d() {
    if (mv) mv.setTokens(S.tokens);
    if (S.mode !== '2d' || S.mapa) return;
    const d = devicePixelRatio; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#090706'; g.fillRect(0, 0, cv.width, cv.height);
    g.save(); g.translate(view.x, view.y); g.scale(view.z, view.z);
    const W = 1000, H = 1000 * (mapImg.height / mapImg.width || 1);
    if (mapImg.complete && mapImg.width) g.drawImage(mapImg, 0, 0, W, H);
    if (S.grid) { g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1 / view.z; for (let x = 0; x <= W; x += 50) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y <= H; y += 50) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
    S.tokens.forEach(t => {
      const r = (t.size || 1) * 22;
      g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 8; g.fillStyle = t.c; g.beginPath(); g.arc(t.x, t.y, r, 0, 7); g.fill(); g.shadowBlur = 0;
      if (t.imgEl?.complete && t.imgEl.width) { g.save(); g.beginPath(); g.arc(t.x, t.y, r - 3, 0, 7); g.clip(); g.drawImage(t.imgEl, t.x - r, t.y - r, r * 2, r * 2); g.restore(); }
      else { g.fillStyle = '#fff'; g.font = `bold ${r * .8}px Cinzel`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((t.label || '?').slice(0, 2), t.x, t.y + 1); }
      g.lineWidth = 3; g.strokeStyle = t.id === selTok ? '#ffcb6b' : '#fff'; g.beginPath(); g.arc(t.x, t.y, r, 0, 7); g.stroke();
      if (t.name) { g.font = '13px Crimson Pro'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeText(t.name, t.x, t.y + r + 14); g.fillText(t.name, t.x, t.y + r + 14); }
    });
    const now = performance.now();
    pings = pings.filter(p => now - p.t < 1500);
    pings.forEach(p => { const k = (now - p.t) / 1500; g.strokeStyle = p.c; g.globalAlpha = 1 - k; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, 10 + k * 60, 0, 7); g.stroke(); g.globalAlpha = 1; });
    g.restore();
    if (pings.length) requestAnimationFrame(draw2d);
  }
  const ping = (x, y, c) => { pings.push({ x, y, c, t: performance.now() }); draw2d(); };
  const toWorld = (ex, ey) => { const r = cv.getBoundingClientRect(); return [(ex - r.left - view.x) / view.z, (ey - r.top - view.y) / view.z]; };
  let selTok = null, dragTok = null, pan2 = null, tool = 'mover', lastSend = 0;
  cv.addEventListener('pointerdown', e => {
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    if (tool === 'ping') { const c = '#ffcb6b'; ping(wx, wy, c); send('ping', { x: wx, y: wy, c }); return; }
    const t = [...S.tokens].reverse().find(t => Math.hypot(t.x - wx, t.y - wy) < (t.size || 1) * 24);
    if (t) { selTok = t.id; dragTok = { t, ox: wx - t.x, oy: wy - t.y }; cv.setPointerCapture(e.pointerId); draw2d(); }
    else { selTok = null; pan2 = { sx: e.clientX, sy: e.clientY, x: view.x, y: view.y }; draw2d(); }
  });
  cv.addEventListener('pointermove', e => {
    if (dragTok) { const [wx, wy] = toWorld(e.clientX, e.clientY); dragTok.t.x = wx - dragTok.ox; dragTok.t.y = wy - dragTok.oy; draw2d(); if (performance.now() - lastSend > 60) { lastSend = performance.now(); send('tok', { id: dragTok.t.id, x: dragTok.t.x, y: dragTok.t.y }); } }
    else if (pan2) { view.x = pan2.x + e.clientX - pan2.sx; view.y = pan2.y + e.clientY - pan2.sy; draw2d(); }
  });
  cv.addEventListener('pointerup', () => { if (dragTok) { send('tok', { id: dragTok.t.id, x: dragTok.t.x, y: dragTok.t.y }); persist(); } dragTok = null; pan2 = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); const z = Math.max(.2, Math.min(4, view.z * (e.deltaY < 0 ? 1.1 : .9))); const px = e.clientX - r.left, py = e.clientY - r.top; view.x = px - (px - view.x) * z / view.z; view.y = py - (py - view.y) * z / view.z; view.z = z; draw2d(); }, { passive: false });
  const loadTokImgs = () => S.tokens.forEach(t => { if (t.img && (!t.imgEl || t.imgEl._src !== t.img)) { t.imgEl = new Image(); t.imgEl._src = t.img; t.imgEl.crossOrigin = 'anonymous'; t.imgEl.onload = draw2d; t.imgEl.src = t.img; } });
  // não enviar imgEl na rede
  const _ser = Object.getOwnPropertyDescriptor; S.tokens.forEach(t => Object.defineProperty(t, 'imgEl', { enumerable: false, writable: true, value: null }));
  const newTok = o => { const t = Object.assign({ id: uid() }, o); Object.defineProperty(t, 'imgEl', { enumerable: false, writable: true, value: null }); return t; };

  // ---------- 3D ----------
  let three = null, three_walk = null;
  function init3d() {
    if (three) return three;
    const wrap = $('#c3dWrap');
    const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; wrap.appendChild(renderer.domElement);
    const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(50, 1, .1, 500); camera.position.set(10, 11, 14);
    const controls = new OrbitControls(camera, renderer.domElement); controls.target.set(0, 0, 0); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * .48;
    const hemi = new THREE.HemisphereLight(0xffffff, 0x333322, 1); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(10, 18, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 }); scene.add(sun);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const base = new THREE.Mesh(new THREE.BoxGeometry(31, 1, 31), new THREE.MeshStandardMaterial({ color: 0x2a1d12, roughness: .8 })); base.position.y = -.51; scene.add(base);
    const tc = new TransformControls(camera, renderer.domElement); tc.setSize(.8);
    tc.addEventListener('dragging-changed', e => { controls.enabled = !e.value; if (!e.value && tc.object) { const p = S.props.find(p => p.id === tc.object.userData.id); if (p) { p.pos = tc.object.position.toArray(); p.rot = tc.object.rotation.y; p.scale = tc.object.scale.x; send('prop', { id: p.id, pos: p.pos, rot: p.rot, scale: p.scale }); persist(); } } });
    scene.add(tc.getHelper ? tc.getHelper() : tc);
    const objs = new Map(); const fires = []; const toks = new Map();
    const ray = new THREE.Raycaster(), m = new THREE.Vector2();
    // ---- interação com bonecos: arrastar, clicar-e-andar, ajustar ----
    let m3 = localStorage.evaM3 || 'andar', selFig = null, drag = null, down = null; const walkers = new Map();
    const bar = document.createElement('div'); bar.className = 'm3bar';
    bar.innerHTML = `<button data-m="arrastar">✋ Arrastar</button><button data-m="andar">🚶 Clicar e andar</button>${isMaster ? '<button data-m="ajustar">🔧 Girar / tamanho</button>' : ''}`;
    const tip = document.createElement('div'); tip.className = 'm3tip';
    const lab = document.createElement('div'); lab.className = 'm3lab hidden';
    wrap.append(bar, tip, lab);
    const setM3 = k => { m3 = k; localStorage.evaM3 = k; bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === k)); if (k !== 'ajustar') tc.detach(); if (k !== 'andar') unsel(); hint(); };
    bar.querySelectorAll('button').forEach(b => b.onclick = () => setM3(b.dataset.m));
    const hint = (t) => { tip.innerHTML = t || ({ arrastar: '✋ <b>Arrastar:</b> segure um boneco e solte onde quiser. Dois cliques no boneco abrem a roupa e o rosto.', andar: selFig ? `🚶 <b>${esc(nm(selFig))}</b> selecionado. Clique no chão para onde ele vai.` : '🚶 <b>Clicar e andar:</b> clique num boneco e depois no chão. Perto ele anda, longe ele corre.', ajustar: '🔧 <b>Ajustar:</b> clique num objeto e use as setas. T move, R gira, S muda o tamanho.' })[m3]; };
    const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .72, 40), new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: .9, side: THREE.DoubleSide, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.renderOrder = 5; scene.add(ring);
    const mark = new THREE.Mesh(new THREE.RingGeometry(.25, .42, 32), new THREE.MeshBasicMaterial({ color: 0x5ad1ff, transparent: true, opacity: .9, side: THREE.DoubleSide, depthTest: false })); mark.rotation.x = -Math.PI / 2; mark.visible = false; mark.renderOrder = 5; scene.add(mark);
    const lineG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const line = new THREE.Line(lineG, new THREE.LineDashedMaterial({ color: 0x5ad1ff, dashSize: .35, gapSize: .2, depthTest: false, transparent: true })); line.visible = false; line.renderOrder = 5; scene.add(line);
    const nm = f => (f.kind === 'prop' ? f.ref.name : (f.ref.name || f.ref.label)) || 'Boneco';
    const unsel = () => { selFig = null; ring.visible = mark.visible = line.visible = false; lab.classList.add('hidden'); };
    const setM = e => { const r = renderer.domElement.getBoundingClientRect(); m.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(m, camera); };
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const gpt = () => { const v = new THREE.Vector3(); if (!ray.ray.intersectPlane(plane, v)) return null; v.x = Math.max(-14.5, Math.min(14.5, v.x)); v.z = Math.max(-14.5, Math.min(14.5, v.z)); v.y = 0; return v; };
    function figAt() {
      const list = [...objs.values()].filter(o => o.userData.type === 'boneco').concat([...toks.values()]);
      const h = ray.intersectObjects(list, true); if (!h.length) return null;
      let o = h[0].object; while (o.parent && !o.userData.id && !o.userData.tokId) o = o.parent;
      if (o.userData.tokId) { const t = S.tokens.find(t => t.id === o.userData.tokId); return t && { o, kind: 'tok', ref: t }; }
      const p = S.props.find(p => p.id === o.userData.id); return p && { o, kind: 'prop', ref: p };
    }
    const scr = v => { const r = wrap.getBoundingClientRect(); const q = v.clone().project(camera); return [(q.x + 1) / 2 * r.width, (1 - q.y) / 2 * r.height]; };
    const showLab = (html, v, cls = '') => { const [x, y] = scr(v); lab.innerHTML = html; lab.className = 'm3lab ' + cls; lab.style.left = x + 'px'; lab.style.top = y + 'px'; };
    function commitFig(f, local = true) {
      const o = f.o; if (f.kind === 'prop') { f.ref.pos = o.position.toArray(); f.ref.rot = o.rotation.y; if (local) send('prop', { id: f.ref.id, pos: f.ref.pos, rot: f.ref.rot }); }
      else { f.ref.x = (o.position.x + 15) / 30 * 1000; f.ref.y = (o.position.z + 15) / 30 * 1000; f.ref.rot = o.rotation.y; if (local) send('tok', { id: f.ref.id, x: f.ref.x, y: f.ref.y, rot: f.ref.rot }); draw2d(); }
      if (local) persist();
    }
    function walk(f, to, local = true) {
      const from = f.o.position.clone(); from.y = 0; const d = from.distanceTo(to); if (d < .15) return;
      const run = d > 6, sp = run ? 5.2 : 2.1;
      f.o.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      walkers.set(f.o, { f, from, to: to.clone(), t0: performance.now(), dur: d / sp * 1000, run, d, local });
      const fg = f.o.userData.figObj?.userData.fig; if (fg) fg.move = run ? 2 : 1;
      if (local) send('walk', { kind: f.kind, id: f.ref.id, to: to.toArray(), name: nm(f) });
    }
    three_walk = (pl) => { const o = pl.kind === 'prop' ? objs.get(pl.id) : toks.get('tk_' + pl.id); const ref = pl.kind === 'prop' ? S.props.find(p => p.id === pl.id) : S.tokens.find(t => t.id === pl.id); if (o && ref) walk({ o, kind: pl.kind, ref }, new THREE.Vector3(...pl.to), false); };
    const el = renderer.domElement;
    el.addEventListener('pointerdown', e => {
      if (tc.dragging || e.button > 0) return; setM(e); down = { x: e.clientX, y: e.clientY, f: null };
      const f = figAt();
      if (m3 === 'ajustar') { if (!isMaster) return; const hits = ray.intersectObjects([...objs.values()], true); if (hits.length) { let o = hits[0].object; while (o.parent && !o.userData.id) o = o.parent; if (o.userData.id) { tc.attach(o); sel3 = o.userData.id; } } return; }
      if (f) { sel3 = f.kind === 'prop' ? f.ref.id : null; down.f = f; }
      if (f && m3 === 'arrastar') { walkers.delete(f.o); drag = f; controls.enabled = false; el.style.cursor = 'grabbing'; e.stopImmediatePropagation(); }
    }, true);
    const onMove = e => {
      if (disposed) return; if (!drag && e.target !== el) return; setM(e);
      if (drag) { const v = gpt(); if (v) { drag.o.position.set(v.x, .35, v.z); showLab(`✋ Soltando <b>${esc(nm(drag))}</b> aqui`, drag.o.position.clone().setY(2.6)); } return; }
      if (m3 === 'arrastar') { el.style.cursor = figAt() ? 'grab' : ''; return; }
      if (m3 === 'andar' && selFig && !down) {
        const fh = figAt(); if (fh) { mark.visible = line.visible = false; el.style.cursor = 'pointer'; showLab(fh.o === selFig.o ? `<b>${esc(nm(fh))}</b> está selecionado` : `Clique para escolher <b>${esc(nm(fh))}</b>`, fh.o.position.clone().setY(2.7)); return; }
        const v = gpt(); if (!v) return; el.style.cursor = 'crosshair';
        const from = selFig.o.position.clone().setY(.05); const d = from.distanceTo(v.clone().setY(.05)); const run = d > 6;
        mark.position.set(v.x, .04, v.z); mark.material.color.set(run ? 0xffa53a : 0x5ad1ff); mark.visible = true;
        lineG.setFromPoints([from, v.clone().setY(.05)]); line.computeLineDistances(); line.material.color.set(run ? 0xffa53a : 0x5ad1ff); line.visible = true;
        showLab(`${run ? '🏃' : '🚶'} <b>${esc(nm(selFig))}</b> vai <b class="${run ? 'run' : 'wk'}">${run ? 'CORRER' : 'ANDAR'}</b> até aqui · ${d.toFixed(1).replace('.', ',')} m`, v.clone().setY(.6), run ? 'run' : 'wk');
      }
    };
    const onUp = e => {
      if (disposed || (!drag && !down)) return;
      const moved = down ? Math.hypot(e.clientX - down.x, e.clientY - down.y) : 99; const f = down?.f; down = null; el.style.cursor = '';
      if (drag) { const D = drag; drag = null; controls.enabled = true; D.o.position.y = 0; commitFig(D); lab.classList.add('hidden'); return; }
      if (m3 !== 'andar' || moved > 6) return;
      setM(e);
      if (f) { selFig = f; ring.visible = true; hint(); lab.classList.add('hidden'); return; }
      if (selFig) { const v = gpt(); if (v) { walk(selFig, v); mark.visible = line.visible = false; } }
    };
    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
    (window.__pageCleanup = window.__pageCleanup || []).push(() => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); });
    el.addEventListener('dblclick', e => { setM(e); const f = figAt(); if (f) figEditor(f.ref, f.kind); });
    el.addEventListener('pointerleave', () => { if (!selFig) lab.classList.add('hidden'); mark.visible = line.visible = false; });
    setM3(m3);
    window.__mesa3d = { figs: () => [...toks.values(), ...[...objs.values()].filter(o => o.userData.type === 'boneco')].map(o => { const r = el.getBoundingClientRect(); const [x, y] = scr(o.position.clone().setY(.9)); return { x: r.left + x, y: r.top + y, name: o.userData.name || o.userData.tokId }; }), walking: () => walkers.size };
    const texL = new THREE.TextureLoader();
    let lightning = 0;
    function setLight(k) {
      const L = { dia: [0xbfd9ff, 0xffffff, 2.4, 1.1, null], entardecer: [0x2a1a2a, 0xffa25a, 2.2, .7, [0x3a2230, 30, 90]], noite: [0x05070f, 0x8aa6ff, .7, .35, [0x05070f, 18, 70]], tempestade: [0x101418, 0xb8c4d6, .9, .45, [0x1a1f25, 10, 50]], terror: [0x0a0204, 0xff3b2f, .8, .25, [0x120305, 8, 40]] }[k] || [];
      scene.background = new THREE.Color(L[0]); sun.color.set(L[1]); sun.intensity = L[2]; hemi.intensity = L[3];
      scene.fog = L[4] ? new THREE.Fog(L[4][0], L[4][1], L[4][2]) : null;
      if (k === 'entardecer') sun.position.set(-18, 8, 6); else sun.position.set(10, 18, 8);
    }
    function build(p) {
      const M = (c, r = .8) => new THREE.MeshStandardMaterial({ color: c, roughness: r, flatShading: true });
      const G = new THREE.Group(); const add = (geo, mat, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(geo, mat); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; G.add(k); return k; };
      switch (p.type) {
        case 'boneco': { const F = buildFigure(THREE, Object.assign({ roupa: p.color || '#c9822a' }, p.look || {})); G.add(F); G.userData.figObj = F; if (p.name) { const s = nameSprite(p.name); s.position.y = 2.35 * ((p.look && p.look.altura) || 1); G.add(s); } break; }
        case 'arvore': add(new THREE.CylinderGeometry(.18, .28, 1.4, 7), M('#5a3b22'), 0, .7); add(new THREE.IcosahedronGeometry(1.1, 0), M('#3f6b2f'), 0, 2); add(new THREE.IcosahedronGeometry(.8, 0), M('#4f7d36'), .5, 2.5, .2); break;
        case 'pinheiro': add(new THREE.CylinderGeometry(.15, .22, 1, 6), M('#4a3020'), 0, .5); [0, 1, 2].forEach(i => add(new THREE.ConeGeometry(1.1 - i * .28, 1.3, 7), M('#24502f'), 0, 1.4 + i * .7)); break;
        case 'pedra': { const k = add(new THREE.DodecahedronGeometry(.8, 0), M('#6e6a63', .95), 0, .45); k.scale.set(1.3, .7, 1); break; }
        case 'casa': add(new THREE.BoxGeometry(2.4, 1.6, 2), M('#c9b28a'), 0, .8); { const r = add(new THREE.ConeGeometry(1.95, 1.1, 4), M('#7a2f22'), 0, 2.15); r.rotation.y = Math.PI / 4; } add(new THREE.BoxGeometry(.5, .9, .05), M('#3b2414'), 0, .45, 1.01); break;
        case 'torre': add(new THREE.CylinderGeometry(1, 1.15, 4.5, 10), M('#8d8679', .95), 0, 2.25); add(new THREE.ConeGeometry(1.35, 1.6, 10), M('#3c3a5a'), 0, 5.3); break;
        case 'muro': add(new THREE.BoxGeometry(4, 1.4, .5), M('#7d776c', .95), 0, .7); break;
        case 'bau': add(new THREE.BoxGeometry(.9, .55, .6), M('#6b4423'), 0, .28); add(new THREE.CylinderGeometry(.3, .3, .9, 10, 1, false, 0, Math.PI), M('#7a5030'), 0, .56).rotation.z = Math.PI / 2; break;
        case 'fogueira': { [0, 1, 2, 3].forEach(i => { const l = add(new THREE.CylinderGeometry(.08, .08, 1, 6), M('#4a2c18'), 0, .12); l.rotation.z = Math.PI / 2; l.rotation.y = i * Math.PI / 4; }); const f = add(new THREE.ConeGeometry(.35, .9, 7), new THREE.MeshBasicMaterial({ color: 0xff8a2a }), 0, .55); const pl = new THREE.PointLight(0xff8a3a, 12, 9); pl.position.y = 1; G.add(pl); fires.push({ f, pl }); break; }
        case 'barril': add(new THREE.CylinderGeometry(.4, .4, .9, 12), M('#7a4e2a'), 0, .45); break;
        case 'coluna': add(new THREE.CylinderGeometry(.35, .4, 3.2, 12), M('#cfc6b4', .9), 0, 1.6); add(new THREE.BoxGeometry(.95, .25, .95), M('#cfc6b4'), 0, 3.3); break;
        case 'portal': { const r = add(new THREE.TorusGeometry(1.3, .18, 8, 24), M('#4a4a5a'), 0, 1.5); const inner = add(new THREE.CircleGeometry(1.15, 32), new THREE.MeshBasicMaterial({ color: 0x6a4bff, transparent: true, opacity: .75, side: THREE.DoubleSide }), 0, 1.5); fires.push({ f: inner, portal: true }); break; }
        case 'glb': new GLTFLoader().load(p.url, gl => { const o = gl.scene; const b = new THREE.Box3().setFromObject(o); const s = 2.5 / Math.max(.001, ...b.getSize(new THREE.Vector3()).toArray()); o.scale.setScalar(s); const b2 = new THREE.Box3().setFromObject(o); o.position.y -= b2.min.y; o.traverse(k => { if (k.isMesh) k.castShadow = k.receiveShadow = true; }); G.add(o); }, undefined, () => toast('Não consegui abrir esse modelo 3D')); break;
      }
      G.position.fromArray(p.pos || [0, 0, 0]); G.rotation.y = p.rot || 0; G.scale.setScalar(p.scale || 1); G.userData.id = p.id; return G;
    }
    function nameSprite(t) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = 'bold 34px Cinzel'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 6; x.strokeText(t, 128, 44); x.fillText(t, 128, 44); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); s.scale.set(2, .5, 1); return s; }
    let groundSrc = null;
    function sync() {
      if (groundSrc !== S.map) { groundSrc = S.map; texL.load(S.map, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ground.material.map = t; ground.material.needsUpdate = true; }); }
      const ids = new Set(S.props.map(p => p.id));
      for (const [id, o] of objs) if (!ids.has(id)) { if (tc.object === o) tc.detach(); scene.remove(o); objs.delete(id); }
      S.props.forEach(p => { let o = objs.get(p.id); const lk = JSON.stringify(p.look || null); if (!o || o.userData.type !== p.type || o.userData.name !== p.name || o.userData.lk !== lk) { if (o) { if (tc.object === o) tc.detach(); scene.remove(o); } o = build(p); o.userData.type = p.type; o.userData.name = p.name; o.userData.lk = lk; objs.set(p.id, o); scene.add(o); } else if (!walkers.has(o) && drag?.o !== o) { o.position.fromArray(p.pos); o.rotation.y = p.rot || 0; o.scale.setScalar(p.scale || 1); } });
      setLight(S.light);
      // fichas do mapa 2D aparecem como bonecos no 3D
      const tids = new Set(S.tokens.map(t => 'tk_' + t.id));
      for (const [id, o] of toks) if (!tids.has(id)) { scene.remove(o); toks.delete(id); }
      S.tokens.forEach(t => { const id = 'tk_' + t.id; let o = toks.get(id); const lk = JSON.stringify([t.look || null, t.name || t.label]); if (o && o.userData.lk !== lk) { scene.remove(o); toks.delete(id); if (selFig?.o === o) unsel(); o = null; } if (!o) { o = build({ id, type: 'boneco', color: t.c, name: t.name || t.label, look: t.look }); o.userData.id = null; o.userData.tokId = t.id; o.userData.lk = lk; toks.set(id, o); scene.add(o); } if (!walkers.has(o) && drag?.o !== o) { o.position.set(t.x / 1000 * 30 - 15, 0, t.y / 1000 * 30 - 15); o.rotation.y = t.rot || 0; } });
      if (selFig) { const no = selFig.kind === 'prop' ? objs.get(selFig.ref.id) : toks.get('tk_' + selFig.ref.id); if (!no) unsel(); else selFig.o = no; }
    }
    let cine = null;
    const clock = new THREE.Clock();
    function loop() {
      if (disposed) return; requestAnimationFrame(loop);
      if (S.mode !== '3d') return;
      const r = wrap.getBoundingClientRect(); if (renderer.domElement.width !== Math.floor(r.width * renderer.getPixelRatio())) { renderer.setSize(r.width, r.height); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); }
      const t = clock.getElapsedTime();
      const now = performance.now();
      walkers.forEach((w, o) => { const k = Math.min(1, (now - w.t0) / w.dur); o.position.lerpVectors(w.from, w.to, k); if (selFig?.o === o) showLab(`${w.run ? '🏃 Correndo' : '🚶 Andando'} até o destino · ${(w.d * (1 - k)).toFixed(1).replace('.', ',')} m`, o.position.clone().setY(2.7), w.run ? 'run' : 'wk');
        if (k >= 1) { walkers.delete(o); const fg = o.userData.figObj?.userData.fig; if (fg) fg.move = 0; const own = w.f; if (own.kind === 'prop') { own.ref.pos = o.position.toArray(); own.ref.rot = o.rotation.y; } else { own.ref.x = (o.position.x + 15) / 30 * 1000; own.ref.y = (o.position.z + 15) / 30 * 1000; own.ref.rot = o.rotation.y; draw2d(); } if (w.local !== false) persist(); if (selFig?.o === o) { showLab(`✅ <b>${esc(nm(selFig))}</b> chegou`, o.position.clone().setY(2.7), 'ok'); setTimeout(() => { if (!walkers.has(o)) lab.classList.add('hidden'); }, 1400); } } });
      if (selFig) { ring.position.set(selFig.o.position.x, .04, selFig.o.position.z); ring.material.opacity = .6 + Math.sin(t * 5) * .3; }
      if (drag) showLab(`✋ Soltando <b>${esc(nm(drag))}</b> aqui`, drag.o.position.clone().setY(2.6));
      objs.forEach(o => o.userData.figObj && animFigure(o.userData.figObj, t)); toks.forEach(o => o.userData.figObj && animFigure(o.userData.figObj, t));
      fires.forEach(f => { if (f.portal) f.f.rotation.z = t; else { f.f.scale.y = 1 + Math.sin(t * 13) * .15 + Math.random() * .1; f.pl.intensity = 10 + Math.random() * 5; } });
      if (S.light === 'tempestade') { if (Math.random() < .004) lightning = 1; if (lightning > 0) { hemi.intensity = .45 + lightning * 3; lightning -= .08; } }
      if (cine) {
        const k = (performance.now() - cine.t0) / 1000 / cine.dur; const n = cine.shots.length - 1; const seg = Math.min(n - 1e-6, k * n); const i = Math.floor(seg), f = seg - i; const e = f * f * (3 - 2 * f);
        const A = cine.shots[i], B = cine.shots[Math.min(n, i + 1)];
        camera.position.lerpVectors(new THREE.Vector3(...A.p), new THREE.Vector3(...B.p), e); controls.target.lerpVectors(new THREE.Vector3(...A.t), new THREE.Vector3(...B.t), e); camera.lookAt(controls.target);
        if (k >= 1) { cine.end(); cine = null; }
      } else controls.update();
      renderer.render(scene, camera);
    }
    loop();
    three = { sync, camera, controls, tc, objs, dispose: () => { renderer.dispose(); }, setCine: c => cine = c, get sel() { return sel3; } };
    return three;
  }
  let sel3 = null;
  const syncProps = () => three && three.sync();

  // ---------- cinema ----------
  function playCine(c, mine) {
    if (S.mode !== '3d') { S.mode = '3d'; refresh(); }
    const t = init3d(); if (c.shots.length < 2) return;
    $('#stage').classList.add('cine'); $('#cineTitle').textContent = c.title || ''; setTimeout(() => $('#cineTitle').classList.add('show'), 900);
    t.setCine({ shots: c.shots, dur: (c.shots.length - 1) * 4, t0: performance.now(), end: () => { $('#cineTitle').classList.remove('show'); setTimeout(() => $('#stage').classList.remove('cine'), 600); } });
    if (mine) send('cine', c);
  }

  // ---------- ferramentas ----------
  function tools() {
    const T = S.mapa ? [['token', '⚪', 'Fichas no mapa'], ['mapa', '🗺️', 'Mapas']] : S.mode === '2d'
      ? [['mover', '✋', 'Mover'], ['ping', '📍', 'Marcar ponto'], ['token', '⚪', 'Fichas no mapa'], ['mapa', '🗺️', 'Mapas'], ['grade', '#', 'Grade']]
      : [['prop', '🏗️', 'Objetos 3D'], ['mapa', '🗺️', 'Chão / mapa'], ['luz', '🌅', 'Luz e clima'], ['boneco', '🎭', 'Criar / vestir boneco'], ['cine', '🎬', 'Cenas de cinema'], ['apagar', '🗑', 'Apagar objeto']];
    $('#tools').innerHTML = T.map(([k, i, n]) => `<button data-k="${k}" title="${n}" class="${tool === k ? 'on' : ''}">${i}</button>`).join('');
    $('#tools').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) act(k); };
  }
  const drawer = (html) => { const d = $('#drawer'); if (html === null) return d.classList.add('hidden'); d.innerHTML = html; d.classList.remove('hidden'); return d; };
  function act(k) {
    if (k === 'mover' || k === 'ping') { tool = k; drawer(null); tools(); return; }
    if (k === 'grade') { S.grid = !S.grid; draw2d(); pushState(); return; }
    if (!isMaster && !['token', 'boneco'].includes(k)) return toast('Só o mestre muda o cenário');
    if (k === 'token') {
      const d = drawer(`<h4 style="font-family:var(--fT);color:var(--teal);font-size:12px;letter-spacing:.14em;margin-bottom:8px">NOVA FICHA NO MAPA</h4>
        <label class="f">Nome<input id="tkN" maxlength="18" placeholder="Aria"></label>
        <div class="row" style="flex-wrap:wrap;gap:5px;margin:8px 0">${TCOL.map(c => `<button data-c="${c}" style="width:26px;height:26px;border-radius:50%;background:${c};border:2px solid #fff3"></button>`).join('')}</div>
        <div class="row"><button class="btn sm" id="tkAdd">Adicionar</button><button class="btn sm ghost" id="tkImg">Com foto</button></div>
        <hr style="border-color:var(--line);margin:10px 0"><button class="btn sm ghost" id="tkDel">Apagar ficha selecionada</button>`);
      let col = TCOL[Math.floor(Math.random() * TCOL.length)];
      d.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { col = b.dataset.c; d.querySelectorAll('[data-c]').forEach(x => x.style.borderColor = x === b ? '#ffcb6b' : '#fff3'); });
      const add = img => { const n = d.querySelector('#tkN').value.trim() || 'Herói'; const r = $('#stage').getBoundingClientRect(); const [wx, wy] = S.mapa ? [480 + Math.random() * 40, 500 * S.mapa.h / S.mapa.w + Math.random() * 40] : toWorld(r.left + r.width / 2, r.top + r.height / 2); S.tokens.push(newTok({ x: wx, y: wy, c: col, label: n[0].toUpperCase(), name: n, img })); loadTokImgs(); draw2d(); pushState(); };
      d.querySelector('#tkAdd').onclick = () => add(null);
      d.querySelector('#tkImg').onclick = () => fileIn('image/*', async f => add(await upload(f, 'token')));
      d.querySelector('#tkDel').onclick = () => { if (!selTok) return toast('Toque numa ficha do mapa primeiro'); S.tokens = S.tokens.filter(t => t.id !== selTok); selTok = null; draw2d(); pushState(); };
    }
    if (k === 'mapa') {
      const vivo = `<h4 style="font-family:var(--fT);color:var(--teal);font-size:12px;letter-spacing:.14em;margin-bottom:8px">🌍 MAPA VIVO · 2D E 3D</h4>
        <p style="font-size:13.5px;color:var(--mute);margin:0 0 8px">Um mapa só: de cima parece 2D, e o botão 3D desce a câmera para dentro dele. Tudo pode ser editado.</p>
        <div class="opts">${MV_PRESETS.map(p => `<button data-mv="${p.k}"><span>${({ floresta: '🌲', neve: '❄️', masmorra: '🕯️', vazio: '⬜' })[p.k]}</span>${p.n}</button>`).join('')}</div>
        ${S.mapa ? '<button class="btn sm ghost" style="margin-top:8px;width:100%" id="mvOff">Voltar para mapa de imagem</button>' : ''}<hr style="border-color:var(--line);margin:12px 0">`;
      if (S.mapa) { const d = drawer(vivo); bindVivo(d); return; }
      const d = drawer(vivo + `<h4 style="font-family:var(--fT);color:var(--teal);font-size:12px;letter-spacing:.14em;margin-bottom:8px">MAPAS PRONTOS</h4>
        <div class="mapthumbs">${MAPS.map(m => `<button data-u="${m.u}" style="background-image:url(${m.u})" title="${m.n}"></button>`).join('')}</div>
        <button class="btn sm" style="margin-top:10px;width:100%" id="mpUp">⬆ Enviar meu mapa</button>
        <button class="btn sm ghost" style="margin-top:6px;width:100%" id="mpUrl">🔗 Colar link de imagem</button>`);
      bindVivo(d);
      d.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { S.map = b.dataset.u; loadMap(); syncProps(); pushState(); });
      d.querySelector('#mpUp').onclick = () => fileIn('image/*', async f => { toast('Enviando mapa...'); S.map = await upload(f, 'mapa'); loadMap(); syncProps(); pushState(); });
      d.querySelector('#mpUrl').onclick = () => { const u = prompt('Link direto da imagem (termina em .jpg, .png ou .webp):'); if (u) { S.map = u; loadMap(); syncProps(); pushState(); } };
    }
    if (k === 'prop') {
      const d = drawer(`<h4 style="font-family:var(--fT);color:var(--teal);font-size:12px;letter-spacing:.14em;margin-bottom:8px">OBJETOS 3D</h4>
        <div class="opts">${PROPS.map(([t, i, n]) => `<button data-t="${t}"><span>${i}</span>${n}</button>`).join('')}</div>
        <button class="btn sm" style="margin-top:10px;width:100%" id="glbUp">⬆ Importar modelo 3D (.glb)</button>
        <small style="color:var(--mute);display:block;margin-top:6px">Modelos grátis: sketchfab.com e poly.pizza (baixe em GLB). Toque num objeto para mover; teclas: R gira, S escala, T move.</small>`);
      d.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
        const t = b.dataset.t; const p = { id: uid(), type: t, pos: [(Math.random() - .5) * 8, 0, (Math.random() - .5) * 8], rot: Math.random() * 6, scale: 1 };
        if (t === 'boneco') { p.name = 'Herói'; p.look = Object.assign({}, LOOK_DEF, { roupa: TCOL[Math.floor(Math.random() * TCOL.length)] }); S.props.push(p); syncProps(); pushState(); return figEditor(p); }
        S.props.push(p); syncProps(); pushState();
      });
      d.querySelector('#glbUp').onclick = () => fileIn('.glb,.gltf,model/gltf-binary', async f => { if (f.size > 15e6) return toast('Arquivo muito grande (máx. 15 MB)'); toast('Enviando modelo...'); const u = await upload(f, 'modelo'); S.props.push({ id: uid(), type: 'glb', url: u, pos: [0, 0, 0], rot: 0, scale: 1 }); syncProps(); pushState(); });
    }
    if (k === 'luz') {
      const d = drawer(`<h4 style="font-family:var(--fT);color:var(--teal);font-size:12px;letter-spacing:.14em;margin-bottom:8px">LUZ E CLIMA</h4><div class="opts">${[['dia', '☀️', 'Dia'], ['entardecer', '🌅', 'Entardecer'], ['noite', '🌙', 'Noite'], ['tempestade', '⛈️', 'Tempestade'], ['terror', '🩸', 'Terror']].map(([k, i, n]) => `<button data-l="${k}"><span>${i}</span>${n}</button>`).join('')}</div>`);
      d.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { S.light = b.dataset.l; syncProps(); pushState(); });
    }
    if (k === 'cine') {
      Eva.say(null, { key: 'cinema' });
      const draw = () => { const d = drawer(`<h4 style="font-family:var(--fT);color:var(--teal);font-size:12px;letter-spacing:.14em;margin-bottom:8px">CENA DE CINEMA</h4>
        <label class="f">Título na tela<input id="cnT" value="${esc(S.title)}" placeholder="Capítulo I · A chegada"></label>
        <p style="font-size:14px;color:var(--mute);margin:8px 0">Gire a câmera com o dedo/mouse até o enquadramento que quer e marque. Marque 2 ou mais.</p>
        <div class="row"><button class="btn sm" id="cnAdd">📷 Marcar câmera (${S.shots.length})</button><button class="btn sm ghost" id="cnClr">Limpar</button></div>
        <button class="btn teal" style="margin-top:10px;width:100%" id="cnPlay">▶ Rodar cena para todos</button>`);
        d.querySelector('#cnT').oninput = e => { S.title = e.target.value; persist(); };
        d.querySelector('#cnAdd').onclick = () => { const t = init3d(); S.shots.push({ p: t.camera.position.toArray(), t: t.controls.target.toArray() }); persist(); draw(); };
        d.querySelector('#cnClr').onclick = () => { S.shots = []; persist(); draw(); };
        d.querySelector('#cnPlay').onclick = () => { if (S.shots.length < 2) return toast('Marque pelo menos 2 câmeras'); drawer(null); playCine({ shots: S.shots, title: S.title }, true); };
      }; draw();
    }
    if (k === 'boneco') { const id = three?.sel; let p = id && S.props.find(q => q.id === id && q.type === 'boneco'); if (!p) { p = { id: uid(), type: 'boneco', name: 'Herói', pos: [(Math.random() - .5) * 6, 0, (Math.random() - .5) * 6], rot: 0, scale: 1, look: Object.assign({}, LOOK_DEF) }; S.props.push(p); syncProps(); pushState(); } figEditor(p); }
    if (k === 'apagar') { const id = three?.sel; if (!id) return toast('Toque num objeto 3D primeiro'); three.tc.detach(); S.props = S.props.filter(p => p.id !== id); syncProps(); pushState(); }
  }
  function bindVivo(d) {
    d.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => {
      if (S.mapa && !confirm('Trocar o mapa vivo por outro? O atual some (guarde antes em ✏️ Editar mapa › Mapa › Guardar).')) return;
      const p = MV_PRESETS.find(x => x.k === b.dataset.mv); S.mapa = p.fn(); S.mode = '2d'; drawer(null); if (mv) { mv.applyOp({ t: 'doc', doc: S.mapa }); send('mapop', { t: 'doc', doc: S.mapa }); persist(); } else { refresh(); pushState(); }
      toast('Mapa vivo pronto. ✏️ Editar mapa fica no canto de cima.');
    });
    const off = d.querySelector('#mvOff'); if (off) off.onclick = () => { if (!confirm('Voltar para o mapa de imagem? O mapa vivo sai da mesa.')) return; S.mapa = null; drawer(null); refresh(); pushState(); };
  }
  let mv = null;
  function ensureMv() {
    if (mv) { if (mv.doc !== S.mapa) { if (JSON.stringify(mv.doc) !== JSON.stringify(S.mapa)) mv.applyOp({ t: 'doc', doc: S.mapa }); S.mapa = mv.doc; } mv.setTokens(S.tokens); return; }
    mv = window.__mv = mountMapaVivo($('#mvWrap'), {
      doc: S.mapa, isMaster, tokens: S.tokens, toast, animFigure,
      figure: (t) => { const gr = new THREE.Group(); gr.add(buildFigure(THREE, Object.assign({}, LOOK_DEF, { roupa: t.c || LOOK_DEF.roupa }, t.look || {}))); return gr; },
      onOp: (op) => { S.mapa = mv.doc; send('mapop', op); persist(); },
      onTokMove: (id, x, y, walk) => { if (walk) send('walk', { kind: 'tok', id, mv: 1, x, y }); send('tok', { id, x, y }); persist(); },
      onTokOpen: (id) => { const t = S.tokens.find(t => t.id === id); if (t) figEditor(t, 'tok'); },
      onTokSel: (id) => { selTok = id; },
      onView: (v) => { $('#m2d').className = 'btn sm ' + (v === '2d' ? '' : 'ghost'); $('#m3d').className = 'btn sm ' + (v === '3d' ? '' : 'ghost'); },
    });
  }
  function figEditor(p, kind = 'prop') {
    p.look = Object.assign({}, LOOK_DEF, { roupa: p.color || p.c || LOOK_DEF.roupa }, p.look || {});
    const L = p.look; const seg = (k, arr) => `<div class="figseg">${arr.map(([v, n]) => `<button data-fk="${k}" data-fv="${v}" class="${L[k] === v ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const d = drawer(`<h4 style="font-family:var(--fT);color:var(--teal);font-size:12px;letter-spacing:.14em;margin-bottom:8px">🎭 BONECO</h4>
      <label class="f">Nome<input id="fgN" value="${esc(p.name || p.label || '')}"></label>
      <b class="figh">Classe / roupa</b>${seg('classe', CLASSES)}
      <b class="figh">Rosto</b>${seg('rosto', ROSTOS)}
      <b class="figh">Cabelo</b>${seg('penteado', PENTEADOS)}
      <b class="figh">Pele</b><div class="figsw">${PELES.map(c => `<button data-fk="pele" data-fv="${c}" style="background:${c}" class="${L.pele === c ? 'on' : ''}"></button>`).join('')}</div>
      <div class="figcols"><label>Roupa<input type="color" data-fc="roupa" value="${L.roupa}"></label><label>Detalhe<input type="color" data-fc="roupa2" value="${L.roupa2}"></label><label>Cabelo<input type="color" data-fc="cabelo" value="${L.cabelo}"></label><label>Olhos<input type="color" data-fc="olhos" value="${L.olhos}"></label></div>
      <label class="f">Tamanho<input type="range" id="fgA" min=".6" max="1.6" step=".05" value="${L.altura}"></label>
      <button class="btn sm ghost" style="width:100%;margin-top:6px" id="fgR">🎲 Aleatório</button>
      <small style="color:var(--mute);display:block;margin-top:6px">Dois cliques no boneco abrem este painel de novo. Para mexer, use ✋ Arrastar ou 🚶 Clicar e andar em cima da mesa.</small>`);
    let tm = 0; const commit = (now) => { syncProps(); draw2d(); clearTimeout(tm); tm = setTimeout(pushState, now ? 0 : 350); };
    d.querySelector('#fgN').oninput = e => { p.name = e.target.value; commit(); };
    d.querySelectorAll('[data-fk]').forEach(b => b.onclick = () => { L[b.dataset.fk] = b.dataset.fv; d.querySelectorAll(`[data-fk="${b.dataset.fk}"]`).forEach(x => x.classList.toggle('on', x === b)); commit(1); });
    d.querySelectorAll('[data-fc]').forEach(i => i.oninput = () => { L[i.dataset.fc] = i.value; commit(); });
    d.querySelector('#fgA').oninput = e => { L.altura = +e.target.value; commit(); };
    d.querySelector('#fgR').onclick = () => { const r = a => a[Math.floor(Math.random() * a.length)]; const hex = () => '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'); Object.assign(L, { classe: r(CLASSES)[0], rosto: r(ROSTOS)[0], penteado: r(PENTEADOS)[0], pele: r(PELES), roupa: hex(), roupa2: hex(), cabelo: r(['#1b120c', '#4a2c18', '#8a5a2b', '#d9b46a', '#c0392b', '#e8e8e8', '#5b3fa0']) }); syncProps(); pushState(); figEditor(p); };
  }
  function onKey3d(e) { if (!three || S.mode !== '3d' || e.target.tagName === 'INPUT') return; const m = { t: 'translate', r: 'rotate', s: 'scale' }[e.key.toLowerCase()]; if (m) three.tc.setMode(m); }
  addEventListener('keydown', onKey3d);
  function fileIn(accept, cb) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && cb(i.files[0]); i.click(); }
  async function upload(file, kind) {
    let body = file, ext = (file.name.split('.').pop() || 'bin').toLowerCase();
    if (file.type.startsWith('image/')) { const d = await shrink(file, kind === 'mapa' ? 2000 : 400, .85); body = await (await fetch(d)).blob(); ext = 'jpg'; }
    const path = `${ctx.me.id}/${kind}-${Date.now()}.${ext}`;
    const { error } = await ctx.sb.storage.from('eva').upload(path, body, { contentType: body.type || 'application/octet-stream', upsert: true });
    if (error) { toast('Falha ao enviar: ' + error.message); throw error; }
    return ctx.sb.storage.from('eva').getPublicUrl(path).data.publicUrl;
  }

  function refresh() {
    if (S.mapa) {
      cv.style.display = 'none'; $('#c3dWrap').style.display = 'none'; $('#mvWrap').style.display = 'block';
      S.tokens.forEach(t => { if (!Object.getOwnPropertyDescriptor(t, 'imgEl')) Object.defineProperty(t, 'imgEl', { enumerable: false, writable: true, value: null }); });
      ensureMv(); tools(); drawer(null); return;
    }
    if (mv) { mv.dispose(); mv = null; } $('#mvWrap').style.display = 'none';
    $('#m2d').className = 'btn sm ' + (S.mode === '2d' ? '' : 'ghost'); $('#m3d').className = 'btn sm ' + (S.mode === '3d' ? '' : 'ghost');
    cv.style.display = S.mode === '2d' ? 'block' : 'none'; $('#c3dWrap').style.display = S.mode === '3d' ? 'block' : 'none';
    if (S.mode === '3d') { init3d(); three.sync(); }
    if (mapImg.src.indexOf(S.map.replace(/^\.?\//, '')) < 0) loadMap(); else draw2d();
    S.tokens.forEach(t => { if (!Object.getOwnPropertyDescriptor(t, 'imgEl')) Object.defineProperty(t, 'imgEl', { enumerable: false, writable: true, value: null }); });
    loadTokImgs(); tools(); drawer(null);
  }
  $('#m2d').onclick = () => { if (mv) return mv.setView('2d'); S.mode = '2d'; tool = 'mover'; refresh(); if (isMaster) pushState(); };
  $('#m3d').onclick = () => { if (mv) return mv.setView('3d'); S.mode = '3d'; tool = 'prop'; refresh(); if (isMaster) pushState(); };
  const ro = new ResizeObserver(() => { size2d(); draw2d(); }); ro.observe($('#stage'));
  size2d(); loadMap(); refresh();
  setTimeout(() => Eva.say(null, { key: 'mesa' }), 400);
}
export function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 300); }, 2600); }
