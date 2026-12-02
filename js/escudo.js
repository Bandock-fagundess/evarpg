// 🛡️ Escudo do Mestre (exclusivo para apoiadores)
// Um "navegador" de abas no estilo livro antigo: cada aba é um quadro livre onde o mestre solta notas,
// imagens, vídeos, GIFs, listas, dados e fichas prontas, liga tudo como mapa mental, redimensiona e organiza.
// Fica salvo neste computador (IndexedDB), com backup em arquivo para levar para outro aparelho.
import { esc } from './sheet.js';
import { toast } from './table.js';
import { rollDice, Gen } from './eva.js';

let DB = 'evaEscudo';
// Cada conta tem o seu próprio Escudo neste aparelho (nada se mistura entre contas).
export function setEscudoUser(id) { DB = id ? 'evaEscudo:' + id : 'evaEscudo'; }
const uid = () => Math.random().toString(36).slice(2, 10);
function idb() { return new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('doc'); r.result.createObjectStore('media'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
async function dbGet(st, k) { const d = await idb(); return new Promise(ok => { const q = d.transaction(st).objectStore(st).get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); }); }
async function dbPut(st, k, v) { const d = await idb(); return new Promise(ok => { const t = d.transaction(st, 'readwrite'); t.objectStore(st).put(v, k); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }); }
async function dbDel(st, k) { const d = await idb(); return new Promise(ok => { const t = d.transaction(st, 'readwrite'); t.objectStore(st).delete(k); t.oncomplete = () => ok(true); }); }

const CORES = ['#f3e3bf', '#e9d29c', '#d9e7c6', '#cfe0f2', '#ecd0d0', '#ddd0ee', '#2a2118', '#1d3878'];
const TPL = {
  npc: ['👤', 'NPC', () => `<h4>${esc(Gen.nome())}</h4><p><b>Papel:</b> taverneira desconfiada</p><p><b>Quer:</b> </p><p><b>Teme:</b> </p><p><b>Segredo:</b> </p><p><b>Voz / jeito:</b> </p><p><b>Frase marcante:</b> “ ”</p>`],
  monstro: ['🐉', 'Monstro', () => `<h4>Nome do monstro</h4><table><tr><th>PV</th><th>Defesa</th><th>Desloc.</th></tr><tr><td>30</td><td>14</td><td>9 m</td></tr></table><p><b>Ataques:</b> Garra +5 (1d8+3)</p><p><b>Poderes:</b> </p><p><b>Fraqueza:</b> </p><p><b>Tática:</b> </p>`],
  loot: ['💰', 'Tesouro', () => `<h4>Tesouro</h4><ul><li>${esc(Gen.item().split('\n')[0])}</li><li>120 moedas de ouro</li><li>Poção de cura</li><li>Mapa rasgado</li></ul>`],
  condicoes: ['⚠️', 'Condições', () => `<h4>Condições rápidas</h4><ul><li><b>Atordoado:</b> perde a próxima ação</li><li><b>Caído:</b> −2 para atacar, levantar gasta movimento</li><li><b>Envenenado:</b> −2 em testes, 1d4 de dano por rodada</li><li><b>Cego:</b> ataques com desvantagem</li><li><b>Agarrado:</b> sem deslocamento</li><li><b>Assustado:</b> não se aproxima da fonte do medo</li></ul>`],
  cena: ['🎬', 'Cena', () => `<h4>Cena</h4><p><b>Onde:</b> ${esc(Gen.lugar())}</p><p><b>Clima:</b> chuva fina, cheiro de fumaça</p><p><b>O que acontece:</b> </p><p><b>Gancho:</b> ${esc(Gen.gancho())}</p><p><b>Se der errado:</b> </p>`],
  sessao: ['📅', 'Roteiro da sessão', () => `<h4>Roteiro da sessão</h4><ol><li>Abertura: recapitular a última sessão</li><li>Cena 1: </li><li>Combate ou desafio: </li><li>Revelação: </li><li>Gancho para a próxima: </li></ol><p><b>Lembretes:</b> </p>`],
  regras: ['📖', 'Regras da mesa', () => `<h4>Regras rápidas</h4><p><b>Teste:</b> 1d20 + atributo ≥ dificuldade</p><table><tr><th>Fácil</th><th>Médio</th><th>Difícil</th><th>Heroico</th></tr><tr><td>10</td><td>15</td><td>20</td><td>25</td></tr></table><p><b>Crítico:</b> 20 natural dobra o dano</p><p><b>Falha crítica:</b> 1 natural, algo dá errado</p>`]
};
const BLANK = () => ({ tabs: [{ id: uid(), title: 'Sessão 1', icon: '📜', cards: [], links: [], view: { x: 0, y: 0, z: 1 } }], active: null, v: 1 });

export async function pEscudo(el, { me, go, askCode }) {
  if (!me.vip) {
    el.innerHTML = `<div class="page"><div class="card eslock"><div style="font-size:64px">🛡️</div><h2>Escudo do Mestre</h2><p class="lead">Exclusivo para apoiadores do EVA RPG. Se você tem um código de apoiador, resgate aqui.</p><button class="btn" id="esCod">🎁 Tenho um código</button></div></div>`;
    el.querySelector('#esCod').onclick = () => askCode(); return;
  }
  const KEY = 'doc:' + me.id;
  let D = (await dbGet('doc', KEY)) || null;
  if (!D) { D = BLANK(); seed(D); }
  if (!D.active) D.active = D.tabs[0].id;
  const urls = new Map(); // media id -> objectURL
  const hist = [D.active]; let hi = 0;
  let saveT = 0; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => dbPut('doc', KEY, D), 350); };
  const tab = () => D.tabs.find(t => t.id === D.active) || D.tabs[0];

  el.innerHTML = `<div class="esc">
    <div class="eschrome"><div class="estabs" id="esTabs"></div><button class="esnew" id="esNew" title="Nova aba (Ctrl+T)">＋</button><div class="sp"></div><span class="esvip">⭐ Apoiador</span></div>
    <div class="esbar"><button class="esnav" id="esBack" title="Voltar">◀</button><button class="esnav" id="esFwd" title="Avançar">▶</button><button class="esnav" id="esHome" title="Centralizar">⌂</button>
      <div class="esaddr"><span>🛡️ escudo://</span><b id="esAddr"></b></div>
      <div class="essearch"><input id="esQ" placeholder="🔍 Buscar em todas as abas"><div class="esres" id="esRes"></div></div></div>
    <div class="estools">
      <button data-a="nota">📝 Nota</button><button data-a="midia">🖼️ Imagem, vídeo ou GIF</button>
      <div class="esdrop"><button data-a="tpl">📋 Ficha pronta ▾</button><div class="esmenu" id="esTpl">${Object.entries(TPL).map(([k, [i, n]]) => `<button data-t="${k}">${i} ${n}</button>`).join('')}</div></div>
      <button data-a="lista">✅ Lista</button><button data-a="ini">⚔️ Iniciativa</button><button data-a="dado">🎲 Dados</button><button data-a="titulo">🏷️ Título</button>
      <span class="essep"></span><button data-a="ligar" id="esLink" title="Clique em um bloco e depois em outro para ligar">🔗 Ligar</button><button data-a="org" title="Arruma os blocos em grade">✨ Organizar</button>
      <span class="essep"></span><button data-a="zm">−</button><b id="esZ">100%</b><button data-a="zp">+</button>
      <div class="sp"></div><button data-a="exp" title="Salvar tudo em um arquivo">💾 Backup</button><button data-a="imp">📂 Abrir backup</button>
      <input type="file" id="esFile" accept="image/*,video/*" multiple hidden><input type="file" id="esImp" accept=".escudo,application/json" hidden></div>
    <div class="esboard" id="esB"><div class="eslayer" id="esL"><svg class="eslinks" id="esS"></svg></div><div class="eshelp" id="esHelp">Arraste o fundo para andar · roda do mouse para zoom · solte arquivos aqui · Ctrl+V cola imagem</div></div>
  </div>`;
  const $ = s => el.querySelector(s), B = $('#esB'), L = $('#esL'), S = $('#esS');
  let linking = null;

  // ---------- abas ----------
  function drawTabs() {
    $('#esTabs').innerHTML = D.tabs.map(t => `<div class="etab${t.id === D.active ? ' on' : ''}" draggable="true" data-id="${t.id}" title="Duplo clique para renomear"><span class="eti">${esc(t.icon)}</span><span class="ett">${esc(t.title)}</span><button class="etx" data-x="${t.id}">✕</button></div>`).join('');
    $('#esAddr').textContent = tab().title;
    $('#esBack').disabled = hi <= 0; $('#esFwd').disabled = hi >= hist.length - 1;
  }
  function openTab(id, push = true) { if (!D.tabs.find(t => t.id === id)) return; D.active = id; if (push) { hist.splice(hi + 1); hist.push(id); hi = hist.length - 1; } save(); drawTabs(); drawBoard(); }
  $('#esTabs').onclick = e => {
    const x = e.target.closest('[data-x]'); if (x) { e.stopPropagation(); return closeTab(x.dataset.x); }
    const t = e.target.closest('.etab'); if (t) openTab(t.dataset.id);
  };
  $('#esTabs').ondblclick = e => { const t = e.target.closest('.etab'); if (!t) return; const T = D.tabs.find(x => x.id === t.dataset.id); const n = prompt('Nome da aba (pode começar com um emoji):', T.icon + ' ' + T.title); if (n == null) return; const m = n.trim().match(/^(\p{Extended_Pictographic}\uFE0F?)\s*(.*)$/u); if (m) { T.icon = m[1]; T.title = m[2] || 'Aba'; } else T.title = n.trim() || 'Aba'; save(); drawTabs(); };
  let dragTab = null;
  $('#esTabs').ondragstart = e => { dragTab = e.target.closest('.etab')?.dataset.id; e.dataTransfer.effectAllowed = 'move'; };
  $('#esTabs').ondragover = e => { if (dragTab) e.preventDefault(); };
  $('#esTabs').ondrop = e => { e.preventDefault(); const t = e.target.closest('.etab'); if (!t || !dragTab || t.dataset.id === dragTab) return; const a = D.tabs.findIndex(x => x.id === dragTab), [T] = D.tabs.splice(a, 1); D.tabs.splice(D.tabs.findIndex(x => x.id === t.dataset.id) + (e.offsetX > t.offsetWidth / 2 ? 1 : 0), 0, T); dragTab = null; save(); drawTabs(); };
  function newTab() { const icons = ['🗺️', '👥', '🏰', '🐉', '📜', '⚔️', '🔮', '🌲']; const t = { id: uid(), title: 'Nova aba', icon: icons[D.tabs.length % icons.length], cards: [], links: [], view: { x: 0, y: 0, z: 1 } }; D.tabs.push(t); openTab(t.id); }
  function closeTab(id) {
    const T = D.tabs.find(t => t.id === id); if (T.cards.length && !confirm(`Fechar a aba "${T.title}" e apagar os ${T.cards.length} blocos dela?`)) return;
    T.cards.forEach(c => c.media && dbDel('media', c.media));
    D.tabs = D.tabs.filter(t => t.id !== id); if (!D.tabs.length) D.tabs.push(BLANK().tabs[0]);
    if (D.active === id) D.active = D.tabs[Math.max(0, D.tabs.length - 1)].id; save(); drawTabs(); drawBoard();
  }
  $('#esNew').onclick = newTab;
  $('#esBack').onclick = () => { if (hi > 0) openTab(hist[--hi], false); };
  $('#esFwd').onclick = () => { if (hi < hist.length - 1) openTab(hist[++hi], false); };

  // ---------- quadro ----------
  const view = () => tab().view;
  function applyView() { const v = view(); L.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`; $('#esZ').textContent = Math.round(v.z * 100) + '%'; B.style.backgroundPosition = `${v.x}px ${v.y}px`; B.style.backgroundSize = `${40 * v.z}px ${40 * v.z}px, cover`; }
  function center() { const T = tab(); if (!T.cards.length) { T.view = { x: 40, y: 30, z: 1 }; return applyView(); } const xs = T.cards.map(c => c.x), ys = T.cards.map(c => c.y), x2 = T.cards.map(c => c.x + c.w), y2 = T.cards.map(c => c.y + c.h); const minx = Math.min(...xs), miny = Math.min(...ys), w = Math.max(...x2) - minx, h = Math.max(...y2) - miny; const z = Math.max(.3, Math.min(1.2, Math.min((B.clientWidth - 60) / w, (B.clientHeight - 60) / h))); T.view = { z, x: (B.clientWidth - w * z) / 2 - minx * z, y: (B.clientHeight - h * z) / 2 - miny * z }; applyView(); save(); }
  $('#esHome').onclick = center;
  const toBoard = (cx, cy) => { const r = B.getBoundingClientRect(), v = view(); return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z }; };
  const midPt = () => { const r = B.getBoundingClientRect(); const p = toBoard(r.left + r.width / 2, r.top + r.height / 2); return { x: p.x - 130 + Math.random() * 60, y: p.y - 90 + Math.random() * 60 }; };

  function drawBoard() {
    L.querySelectorAll('.ecard').forEach(n => n.remove());
    const T = tab(); T.cards.forEach(c => L.appendChild(cardEl(c))); drawLinks(); applyView();
    $('#esHelp').style.display = T.cards.length ? 'none' : '';
  }
  function drawLinks() {
    const T = tab(), m = new Map(T.cards.map(c => [c.id, c]));
    S.innerHTML = T.links.map((l, i) => { const a = m.get(l.a), b = m.get(l.b); if (!a || !b) return ''; const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2, mx = (ax + bx) / 2; return `<path d="M${ax},${ay} C${mx},${ay} ${mx},${by} ${bx},${by}" data-l="${i}"/><circle cx="${(ax + bx) / 2}" cy="${(ay + by) / 2}" r="9" data-l="${i}" class="lx"/>`; }).join('');
  }
  S.onclick = e => { const i = e.target.dataset?.l; if (i == null) return; if (confirm('Apagar esta ligação?')) { tab().links.splice(+i, 1); save(); drawLinks(); } };

  function cardEl(c) {
    const n = document.createElement('div'); n.className = 'ecard t-' + c.type + (c.lock ? ' lock' : ''); n.dataset.id = c.id;
    Object.assign(n.style, { left: c.x + 'px', top: c.y + 'px', width: c.w + 'px', height: c.h + 'px', zIndex: c.zi || 1 }); n.style.setProperty('--bg', c.cor || CORES[0]);
    const dark = ['#2a2118', '#1d3878'].includes(c.cor); n.classList.toggle('dark', dark);
    n.innerHTML = `<div class="ech"><span class="eci">${esc(c.icon || '📝')}</span><input class="ect" value="${esc(c.title || '')}" placeholder="Título"><button data-b="cor" title="Cor">🎨</button><button data-b="lock" title="Travar">${c.lock ? '🔒' : '🔓'}</button><button data-b="dup" title="Duplicar">⧉</button><button data-b="del" title="Apagar">✕</button></div><div class="ecb"></div><div class="ers" title="Arraste para mudar o tamanho"></div><div class="elk" title="Ligar a outro bloco">◉</div>`;
    const body = n.querySelector('.ecb');
    if (c.type === 'nota' || c.type === 'ficha' || c.type === 'titulo') { body.innerHTML = `<div class="ece" contenteditable="true" spellcheck="false">${c.html || ''}</div>`; body.firstChild.oninput = e => { c.html = e.target.innerHTML; save(); }; }
    if (c.type === 'midia') {
      body.innerHTML = '<div class="emload">Carregando...</div>';
      mediaURL(c.media).then(u => { if (!u) return body.innerHTML = '<div class="emload">Arquivo não encontrado neste computador</div>'; body.innerHTML = c.kind === 'video' ? `<video src="${u}" ${c.gif ? 'autoplay loop muted playsinline' : 'controls'}></video>` : `<img src="${u}" alt="">`; });
    }
    if (c.type === 'lista') {
      const draw = () => { body.innerHTML = `<div class="elst">${(c.items || []).map((it, i) => `<label class="${it.ok ? 'ok' : ''}"><input type="checkbox" ${it.ok ? 'checked' : ''} data-i="${i}"><span contenteditable="true" data-t="${i}">${esc(it.t)}</span><button data-r="${i}">✕</button></label>`).join('')}<button class="eadd">＋ item</button></div>`; };
      draw();
      body.onclick = e => { if (e.target.dataset.r != null) { c.items.splice(+e.target.dataset.r, 1); save(); draw(); } if (e.target.classList.contains('eadd')) { (c.items ||= []).push({ t: 'Novo item', ok: false }); save(); draw(); body.querySelector(`[data-t="${c.items.length - 1}"]`)?.focus(); } };
      body.onchange = e => { if (e.target.dataset.i != null) { c.items[+e.target.dataset.i].ok = e.target.checked; save(); draw(); } };
      body.oninput = e => { if (e.target.dataset.t != null) { c.items[+e.target.dataset.t].t = e.target.textContent; save(); } };
    }
    if (c.type === 'ini') {
      const draw = () => { const R = c.rows || []; body.innerHTML = `<table class="eini"><tr><th></th><th>Nome</th><th>Inic.</th><th>PV</th><th></th></tr>${R.map((r, i) => `<tr class="${i === (c.turn || 0) ? 'vez' : ''}"><td>${i === (c.turn || 0) ? '▶' : ''}</td><td contenteditable="true" data-f="n" data-i="${i}">${esc(r.n)}</td><td contenteditable="true" data-f="i" data-i="${i}">${esc(r.i)}</td><td contenteditable="true" data-f="p" data-i="${i}">${esc(r.p)}</td><td><button data-r="${i}">✕</button></td></tr>`).join('')}</table><div class="row" style="gap:6px;margin-top:6px"><button class="eadd" data-k="add">＋</button><button class="eadd" data-k="sort">Ordenar</button><button class="eadd" data-k="next">Próximo ▶</button><span class="eround">Rodada ${c.round || 1}</span></div>`; };
      draw();
      body.onclick = e => { const k = e.target.dataset.k; if (e.target.dataset.r != null) { c.rows.splice(+e.target.dataset.r, 1); } else if (k === 'add') (c.rows ||= []).push({ n: 'Nome', i: '10', p: '10' }); else if (k === 'sort') c.rows.sort((a, b) => (+b.i || 0) - (+a.i || 0)); else if (k === 'next') { c.turn = ((c.turn || 0) + 1); if (c.turn >= c.rows.length) { c.turn = 0; c.round = (c.round || 1) + 1; } } else return; save(); draw(); };
      body.oninput = e => { const f = e.target.dataset.f; if (f) { c.rows[+e.target.dataset.i][f] = e.target.textContent; save(); } };
    }
    if (c.type === 'dado') {
      body.innerHTML = `<div class="edado"><div class="edq">${['1d4', '1d6', '1d8', '1d10', '1d12', '1d20', '1d100', '2d6'].map(d => `<button data-d="${d}">${d}</button>`).join('')}</div><div class="row" style="gap:6px"><input value="${esc(c.expr || '1d20+5')}" class="edin"><button class="eadd" data-d="go">Rolar</button></div><div class="edres">${c.last || '—'}</div></div>`;
      body.onclick = e => { const d = e.target.dataset.d; if (!d) return; const ex = d === 'go' ? body.querySelector('.edin').value : d; const r = rollDice(ex); if (!r) return toast('Fórmula inválida. Ex.: 2d6+3'); c.expr = ex; c.last = `<b>${r.total}</b><small>${esc(ex)} · ${esc(r.detail)}</small>${r.nat === 20 ? '<i>CRÍTICO!</i>' : r.nat === 1 ? '<i class="f">FALHA!</i>' : ''}`; const o = body.querySelector('.edres'); o.innerHTML = c.last; o.classList.remove('pop'); void o.offsetWidth; o.classList.add('pop'); save(); };
    }
    n.querySelector('.ect').oninput = e => { c.title = e.target.value; save(); };
    n.querySelector('.ech').onclick = e => {
      const b = e.target.dataset.b; if (!b) return;
      if (b === 'del') { if (!confirm('Apagar este bloco?')) return; const T = tab(); T.cards = T.cards.filter(x => x !== c); T.links = T.links.filter(l => l.a !== c.id && l.b !== c.id); if (c.media) dbDel('media', c.media); save(); drawBoard(); }
      if (b === 'lock') { c.lock = !c.lock; save(); drawBoard(); }
      if (b === 'dup') { const k = JSON.parse(JSON.stringify(c)); k.id = uid(); k.x += 30; k.y += 30; if (c.media) { k.media = uid(); dbGet('media', c.media).then(bl => bl && dbPut('media', k.media, bl)); } tab().cards.push(k); save(); setTimeout(drawBoard, 60); }
      if (b === 'cor') { const i = CORES.indexOf(c.cor || CORES[0]); c.cor = CORES[(i + 1) % CORES.length]; save(); drawBoard(); }
    };
    // mover / redimensionar / ligar
    n.addEventListener('pointerdown', e => {
      if (linking) { e.stopPropagation(); e.preventDefault(); if (linking === true) { linking = c.id; n.classList.add('lsel'); toast('Agora clique no bloco para ligar'); } else if (linking !== c.id) { tab().links.push({ a: linking, b: c.id }); linking = null; $('#esLink').classList.remove('on'); B.classList.remove('linking'); L.querySelectorAll('.lsel').forEach(x => x.classList.remove('lsel')); save(); drawLinks(); } return; }
      const rs = e.target.classList.contains('ers'), lk = e.target.classList.contains('elk');
      const top = Math.max(1, ...tab().cards.map(x => x.zi || 1)); if ((c.zi || 1) < top) { c.zi = top + 1; n.style.zIndex = c.zi; }
      if (lk) { e.stopPropagation(); linking = c.id; n.classList.add('lsel'); B.classList.add('linking'); $('#esLink').classList.add('on'); toast('Clique no bloco para ligar'); return; }
      if (!rs && !e.target.closest('.ech')) return; if (e.target.closest('button') && !rs) return; if (c.lock) return;
      const inInp = e.target.tagName === 'INPUT'; e.stopPropagation(); if (!inInp) e.preventDefault();
      const z = view().z, sx = e.clientX, sy = e.clientY, o = { x: c.x, y: c.y, w: c.w, h: c.h }; let moved = !inInp;
      if (moved) n.classList.add('drag');
      const mv = ev => { if (!moved) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return; moved = true; e.target.blur(); n.classList.add('drag'); } ev.preventDefault(); const dx = (ev.clientX - sx) / z, dy = (ev.clientY - sy) / z; if (rs) { c.w = Math.max(140, o.w + dx); c.h = Math.max(90, o.h + dy); n.style.width = c.w + 'px'; n.style.height = c.h + 'px'; } else { c.x = Math.round((o.x + dx) / 10) * 10; c.y = Math.round((o.y + dy) / 10) * 10; n.style.left = c.x + 'px'; n.style.top = c.y + 'px'; } drawLinks(); };
      const up = () => { n.classList.remove('drag'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); save(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    });
    return n;
  }
  async function mediaURL(id) { if (!id) return null; if (urls.has(id)) return urls.get(id); const b = await dbGet('media', id); if (!b) return null; const u = URL.createObjectURL(b); urls.set(id, u); return u; }

  function add(c, at) { const p = at || midPt(); c = { id: uid(), x: Math.round(p.x), y: Math.round(p.y), w: 280, h: 200, cor: CORES[0], ...c }; tab().cards.push(c); save(); drawBoard(); const n = L.querySelector(`[data-id="${c.id}"]`); n?.classList.add('born'); return c; }
  async function addFiles(files, at) {
    let k = 0;
    for (const f of files) {
      if (!/^(image|video)\//.test(f.type)) { toast('Só imagens, vídeos e GIFs'); continue; }
      if (f.size > 200 * 1024 * 1024) { toast(f.name + ' é grande demais (máx. 200 MB)'); continue; }
      const id = uid(); await dbPut('media', id, f);
      const p = at ? { x: at.x + k * 30, y: at.y + k * 30 } : null; k++;
      const kind = f.type.startsWith('video') ? 'video' : 'img', gif = f.type === 'image/gif';
      const dims = await new Promise(ok => { const u = URL.createObjectURL(f); urls.set(id, u); if (kind === 'img') { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok([4, 3]); i.src = u; } else { const v = document.createElement('video'); v.onloadedmetadata = () => ok([v.videoWidth || 16, v.videoHeight || 9]); v.onerror = () => ok([16, 9]); v.src = u; } });
      const w = 320, h = Math.round(w * dims[1] / dims[0]) + 38;
      add({ type: 'midia', icon: kind === 'video' ? '🎞️' : gif ? '✨' : '🖼️', title: f.name.replace(/\.[^.]+$/, ''), media: id, kind, gif, w, h: Math.min(h, 520), cor: '#2a2118' }, p);
    }
  }
  $('#esFile').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
  B.ondragover = e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); B.classList.add('dropping'); } };
  B.ondragleave = () => B.classList.remove('dropping');
  B.ondrop = e => { e.preventDefault(); B.classList.remove('dropping'); if (e.dataTransfer.files.length) addFiles([...e.dataTransfer.files], toBoard(e.clientX, e.clientY)); };
  const onPaste = e => { if (!document.body.contains(el) || e.target.closest?.('[contenteditable],input')) return; const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); addFiles(fs); } };
  document.addEventListener('paste', onPaste);

  // ferramentas
  el.querySelector('.estools').onclick = e => {
    const t = e.target.closest('[data-t]'); if (t) { const [i, nm, f] = TPL[t.dataset.t]; add({ type: 'ficha', icon: i, title: nm, html: f(), w: 300, h: 300, cor: CORES[1] }); $('#esTpl').classList.remove('show'); return; }
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'tpl') return $('#esTpl').classList.toggle('show');
    $('#esTpl').classList.remove('show');
    if (a === 'nota') add({ type: 'nota', icon: '📝', title: 'Nota', html: '' });
    if (a === 'midia') $('#esFile').click();
    if (a === 'lista') add({ type: 'lista', icon: '✅', title: 'Lista', items: [{ t: 'Preparar o mapa', ok: false }, { t: 'Revisar os NPCs', ok: false }], h: 180 });
    if (a === 'ini') add({ type: 'ini', icon: '⚔️', title: 'Iniciativa', rows: [{ n: 'Herói', i: '15', p: '24' }, { n: 'Goblin', i: '12', p: '7' }], w: 320, h: 230, cor: CORES[4] });
    if (a === 'dado') add({ type: 'dado', icon: '🎲', title: 'Dados', w: 290, h: 210, cor: CORES[3] });
    if (a === 'titulo') add({ type: 'titulo', icon: '🏷️', title: '', html: '<h2>Título</h2>', w: 360, h: 110, cor: '#1d3878' });
    if (a === 'ligar') { linking = linking ? null : true; e.target.classList.toggle('on', !!linking); B.classList.toggle('linking', !!linking); if (linking) toast('Clique em um bloco e depois em outro'); }
    if (a === 'org') { const T = tab(), cols = Math.max(1, Math.round(Math.sqrt(T.cards.length * 1.6))); let x = 0, y = 0, rowH = 0; T.cards.forEach((c, i) => { if (i && i % cols === 0) { x = 0; y += rowH + 40; rowH = 0; } c.x = x; c.y = y; x += c.w + 40; rowH = Math.max(rowH, c.h); }); save(); drawBoard(); center(); }
    if (a === 'zp' || a === 'zm') zoom(a === 'zp' ? 1.2 : 1 / 1.2, B.clientWidth / 2, B.clientHeight / 2);
    if (a === 'exp') exportar();
    if (a === 'imp') $('#esImp').click();
  };
  function zoom(f, px, py) { const v = view(), z = Math.max(.25, Math.min(2.5, v.z * f)); v.x = px - (px - v.x) * z / v.z; v.y = py - (py - v.y) * z / v.z; v.z = z; applyView(); save(); }
  B.addEventListener('wheel', e => { if (e.target.closest('.ecb') && !e.ctrlKey) return; e.preventDefault(); const r = B.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  B.addEventListener('pointerdown', e => {
    if (e.target !== B && e.target !== L && e.target !== S) return;
    if (linking) { linking = null; $('#esLink').classList.remove('on'); B.classList.remove('linking'); L.querySelectorAll('.lsel').forEach(x => x.classList.remove('lsel')); }
    const v = view(), sx = e.clientX - v.x, sy = e.clientY - v.y; B.classList.add('pan');
    const mv = ev => { v.x = ev.clientX - sx; v.y = ev.clientY - sy; applyView(); };
    const up = () => { B.classList.remove('pan'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); save(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  B.ondblclick = e => { if (e.target === B || e.target === L) add({ type: 'nota', icon: '📝', title: 'Nota', html: '' }, toBoard(e.clientX - 140, e.clientY - 20)); };

  // busca
  $('#esQ').oninput = e => {
    const q = e.target.value.trim().toLowerCase(), R = $('#esRes'); if (!q) return R.classList.remove('show');
    const hits = []; D.tabs.forEach(t => t.cards.forEach(c => { const txt = ((c.title || '') + ' ' + (c.html || '').replace(/<[^>]+>/g, ' ') + ' ' + (c.items || []).map(i => i.t).join(' ') + ' ' + (c.rows || []).map(r => r.n).join(' ')).toLowerCase(); if (txt.includes(q)) hits.push([t, c]); }));
    R.innerHTML = hits.length ? hits.slice(0, 12).map(([t, c]) => `<button data-tab="${t.id}" data-c="${c.id}">${esc(c.icon || '')} ${esc(c.title || 'Sem título')}<small>${esc(t.icon)} ${esc(t.title)}</small></button>`).join('') : '<div class="emload">Nada encontrado</div>'; R.classList.add('show');
  };
  $('#esRes').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; openTab(b.dataset.tab); const c = tab().cards.find(x => x.id === b.dataset.c); const v = view(); v.x = B.clientWidth / 2 - (c.x + c.w / 2) * v.z; v.y = B.clientHeight / 2 - (c.y + c.h / 2) * v.z; applyView(); const n = L.querySelector(`[data-id="${c.id}"]`); n?.classList.add('flash'); setTimeout(() => n?.classList.remove('flash'), 1600); $('#esRes').classList.remove('show'); $('#esQ').value = ''; };

  // backup
  async function exportar() {
    toast('Preparando o backup...');
    const media = {}; for (const t of D.tabs) for (const c of t.cards) if (c.media) { const b = await dbGet('media', c.media); if (b) media[c.media] = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); }
    const blob = new Blob([JSON.stringify({ escudo: D, media })], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `escudo-do-mestre-${new Date().toISOString().slice(0, 10)}.escudo`; a.click();
  }
  $('#esImp').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!j.escudo?.tabs) throw 0; if (!confirm('Abrir este backup? As abas dele entram junto com as suas.')) return;
      for (const [id, du] of Object.entries(j.media || {})) await dbPut('media', id, await (await fetch(du)).blob());
      const have = new Set(D.tabs.map(t => t.id)); j.escudo.tabs.forEach(t => { if (have.has(t.id)) t.id = uid(); D.tabs.push(t); }); save(); drawTabs(); drawBoard(); toast('Backup aberto!');
    } catch { toast('Esse arquivo não é um backup do Escudo.'); }
  };

  // atalhos
  const onKey = e => {
    if (!document.body.contains(el)) return; if (e.target.closest?.('[contenteditable],input,textarea')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') { e.preventDefault(); newTab(); }
    if (e.key === 'Escape' && linking) { linking = null; $('#esLink').classList.remove('on'); B.classList.remove('linking'); }
  };
  document.addEventListener('keydown', onKey);
  (window.__pageCleanup ||= []).push(() => { document.removeEventListener('paste', onPaste); document.removeEventListener('keydown', onKey); clearTimeout(saveT); dbPut('doc', KEY, D); urls.forEach(u => URL.revokeObjectURL(u)); });
  window.__escudo = { D: () => D, add, addFiles };

  drawTabs(); drawBoard(); if (!tab().view.x && !tab().view.y) center();
}

function seed(D) {
  const T = D.tabs[0];
  T.cards.push(
    { id: uid(), type: 'titulo', icon: '🏷️', title: '', html: '<h2>Meu Escudo do Mestre</h2>', x: 0, y: 0, w: 420, h: 110, cor: '#1d3878' },
    { id: uid(), type: 'nota', icon: '✨', title: 'Bem-vindo, Apoiador!', html: '<p>Este é o seu escudo. Cada <b>aba</b> lá em cima é como uma página de navegador: crie uma para cada sessão, mapa ou grupo de NPCs.</p><p>Arraste arquivos do computador para cá: imagens, vídeos e GIFs.</p><p>Use <b>◉</b> para ligar blocos como um mapa mental.</p>', x: 0, y: 150, w: 320, h: 250, cor: CORES[1] },
    { id: uid(), type: 'ini', icon: '⚔️', title: 'Iniciativa', rows: [{ n: 'Herói', i: '15', p: '24' }, { n: 'Goblin', i: '12', p: '7' }], x: 360, y: 150, w: 320, h: 230, cor: CORES[4] },
    { id: uid(), type: 'dado', icon: '🎲', title: 'Dados', x: 720, y: 150, w: 290, h: 210, cor: CORES[3] },
    { id: uid(), type: 'ficha', icon: '📅', title: 'Roteiro da sessão', html: TPL.sessao[2](), x: 460, y: -30, w: 300, h: 150, cor: CORES[2] }
  );
  T.links.push({ a: T.cards[1].id, b: T.cards[2].id });
  D.tabs.push({ id: uid(), title: 'Mapas', icon: '🗺️', cards: [], links: [], view: { x: 0, y: 0, z: 1 } }, { id: uid(), title: 'NPCs', icon: '👥', cards: [{ id: uid(), type: 'ficha', icon: '👤', title: 'NPC', html: TPL.npc[2](), x: 0, y: 0, w: 300, h: 320, cor: CORES[1] }], links: [], view: { x: 0, y: 0, z: 1 } });
}
