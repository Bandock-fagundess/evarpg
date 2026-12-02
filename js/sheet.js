// Ficha em mapa mental (v2: redimensionar, personalizar, atalhos, multi-seleção, linhas apagáveis, bloquear, rolagens, tela cheia)
import { Eva, rollDice } from './eva.js';
import { animateRoll } from './dice3d.js';
let uid = () => Math.random().toString(36).slice(2, 9);

const TIPOS = { texto: 'ANOTAÇÃO', numero: 'ATRIBUTO', barra: 'VIDA', lista: 'ITENS', imagem: 'RETRATO', dado: 'ATAQUE' };
const VALS = { texto: 'Escreva aqui', numero: 10, barra: 10, lista: 'item 1\nitem 2', imagem: '', dado: '1d8+2' };
const CORES = ['', 'red', 'amber', 'teal', 'green', 'blue', 'purple', 'gray'];
const ORDEM = ['texto', 'numero', 'barra', 'lista', 'imagem', 'dado'];
const NOME = { texto: 'Texto', numero: 'Número', barra: 'Barra', lista: 'Lista', imagem: 'Imagem', dado: 'Dado' };
const ICON = { texto: '📝', numero: '🔢', barra: '❤️', lista: '📋', imagem: '🖼️', dado: '🎲' };

export function sheetFromSystem(sys, name = 'Novo personagem') {
  const nodes = [{ id: 'c', type: 'center', x: 0, y: 0, t: name.toUpperCase(), v: sys ? sys.name : 'Personagem' }];
  const links = [];
  const add = (n, ang, r) => { n.id = uid(); n.x = Math.cos(ang) * r; n.y = Math.sin(ang) * r; nodes.push(n); links.push(['c', n.id]); return n; };
  if (sys) {
    const habs = (sys.habilidades || []).filter(h => h.dano).slice(0, 3);
    const total = sys.attrs.length + sys.recursos.length + 2 + habs.length;
    let k = 0;
    sys.recursos.forEach(r => add({ type: 'barra', t: r.name.toUpperCase(), v: r.base, max: r.base, color: /vida/i.test(r.name) ? 'red' : /mana|esfor/i.test(r.name) ? 'teal' : 'amber' }, (k++ / total) * Math.PI * 2 - Math.PI / 2, 260));
    sys.attrs.forEach(a => add({ type: 'numero', t: a.name.toUpperCase(), v: a.def }, (k++ / total) * Math.PI * 2 - Math.PI / 2, 300));
    habs.forEach(h => add({ type: 'dado', t: h.name.toUpperCase(), v: h.dano }, (k++ / total) * Math.PI * 2 - Math.PI / 2, 330));
    add({ type: 'lista', t: 'ITENS', v: 'Mochila\nTocha\n10 moedas' }, (k++ / total) * Math.PI * 2 - Math.PI / 2, 290);
    add({ type: 'texto', t: 'HISTÓRIA', v: 'Quem é, de onde veio, o que busca.' }, (k++ / total) * Math.PI * 2 - Math.PI / 2, 300);
  }
  return { nodes, links, sysName: sys ? sys.name : '', view: { x: 0, y: 0, z: 1 }, roll: { dice: (sys && sys.dice) || '1d20', mod: (sys && sys.mod) || 'v' } };
}

// fórmula de bônus segura: só v, números, + - * / ( ) e floor/ceil/round/min/max/abs
function calcMod(f, v) {
  const s = String(f ?? 'v').trim() || '0';
  if (!/^[\dv\s+\-*/().,]*$/.test(s.replace(/\b(floor|ceil|round|min|max|abs)\b/g, ''))) return +v || 0;
  try { const r = Function('v', 'const {floor,ceil,round,min,max,abs}=Math;return (' + s + ')')(+v || 0); return Number.isFinite(r) ? Math.trunc(r) : 0; } catch { return 0; }
}

const ATALHOS = [
  ['1 a 6', 'criar Texto, Número, Barra, Lista, Imagem, Dado'], ['Delete', 'apagar bloco(s) ou linha selecionada'], ['Ctrl+Z / Ctrl+Y', 'desfazer / refazer'],
  ['Ctrl+D', 'duplicar'], ['Ctrl+C / Ctrl+V', 'copiar / colar blocos'], ['Ctrl+A', 'selecionar tudo'], ['Shift+clique', 'somar blocos à seleção'],
  ['Shift+arrastar no fundo', 'selecionar vários com uma caixa'], ['L', 'ligar o bloco selecionado a outro'], ['R', 'rolar o bloco selecionado'],
  ['B', 'bloquear / desbloquear'], ['Setas', 'mover 10 px (Shift: 1 px)'], ['Enter', 'editar o título'], ['F', 'tela cheia'], ['Shift+3 (#)', 'ligar / desligar o modo 3D'], ['No 3D: arrastar o fundo', 'girar o mapa'], ['0', 'ajustar tudo na tela'],
  ['+ / −', 'zoom'], ['Esc', 'limpar seleção / sair da tela cheia'], ['?', 'mostrar esta lista'], ['O', 'organizar tudo em volta do centro'], ['Duplo clique no fundo', 'cria um bloco de texto ali'], ['Clique direito', 'menu com todas as opções'], ['+ em volta do bloco', 'cria um bloco já ligado']
];

export function mountSheet(root, data, onChange) {
  data.links = data.links || []; data.roll = data.roll || { dice: '1d20', mod: 'v' };
  root.innerHTML = `<div id="mm"><div class="world"><svg class="links" width="20000" height="20000" style="left:-10000px;top:-10000px"></svg></div><div class="mmbox hidden"></div></div>
  <div class="mmtools">
    <div class="grp">${ORDEM.map((a, i) => `<button class="btn sm" data-a="${a}" title="Atalho: ${i + 1}">+ ${{ texto: 'Texto', numero: 'Número', barra: 'Barra', lista: 'Lista', imagem: 'Imagem', dado: 'Dado' }[a]}</button>`).join('')}</div>
    <div class="grp">
      <button class="btn sm ghost" data-a="modoSel" title="Arraste no fundo para selecionar vários (ou segure Shift)">⬚ Selecionar</button>
      <button class="btn sm teal" data-a="link" title="Atalho: L">🔗 Ligar</button>
      <button class="btn sm ghost" data-a="undo" title="Ctrl+Z">↶</button><button class="btn sm ghost" data-a="redo" title="Ctrl+Y">↷</button>
      <button class="btn sm ghost" data-a="cfgDado" title="Sistema e rolagem dos atributos">🎲 <span class="rl"></span></button>
    </div>
    <div class="grp">
      <button class="btn sm ghost" data-a="zout" title="−">−</button><button class="btn sm ghost" data-a="zin" title="+">+</button>
      <button class="btn sm ghost" data-a="centro" title="Atalho: 0">⌖ Ajustar</button>
      <button class="btn sm ghost" data-a="d3" title="Atalho: 3 com Shift (#) — arraste o fundo para girar">🧊 3D</button>
      <button class="btn sm ghost" data-a="full" title="Atalho: F">⛶ Tela cheia</button>
      <button class="btn sm ghost" data-a="estilo" title="Visual da ficha: fundo, blocos, linhas e letra">🎨 Estilo</button>
      <button class="btn sm ghost" data-a="organizar" title="Organiza os blocos em volta do centro (O)">✨ Organizar</button>
      <button class="btn sm ghost" data-a="help" title="Atalho: ?">⌨ Atalhos</button>
    </div>
  </div>
  <div class="mnbar hidden"></div><div class="mmroll hidden"></div><div class="mmpop hidden"></div><div class="mmctx hidden"></div>
  <div class="mmtip${localStorage.evaTipFicha ? ' hidden' : ''}"><b>Dicas rápidas</b> · clique duas vezes no fundo para criar um bloco · clique direito para ver opções · use os <i>+</i> em volta do bloco para criar um ligado · ✨ Organizar arruma tudo <button title="Fechar dicas">✕</button></div>`;
  const mm = root.querySelector('#mm'), world = mm.querySelector('.world'), svg = mm.querySelector('svg'), bar = root.querySelector('.mnbar'), box = mm.querySelector('.mmbox');
  const pop = root.querySelector('.mmpop'), rollBox = root.querySelector('.mmroll');
  let sel = new Set(), selLink = null, linking = null, relink = null, modoSel = false, clip = null;
  const v = data.view || (data.view = { x: 0, y: 0, z: 1 });
  const ZMIN = .2, ZMAX = 2.5;
  const d3 = data.view3d || (data.view3d = { on: false, rx: 48, rz: -10 });
  const fresh = new Set(), freshL = new Set();
  const st = data.style || (data.style = { fundo: 'pontos', bloco: 'madeira', linha: 'curva', fonte: 'classica', corLinha: '' });
  const ctx = root.querySelector('.mmctx');
  const applyStyle = () => {
    mm.className = mm.className.replace(/\b(fx|bk|ln|ft)-\S+/g, '').trim() + ` fx-${st.fundo} bk-${st.bloco} ln-${st.linha} ft-${st.fonte}`;
    if (st.corLinha) mm.style.setProperty('--lnc', st.corLinha); else mm.style.removeProperty('--lnc');
  };
  root.querySelector('.mmtip button')?.addEventListener('click', () => { localStorage.evaTipFicha = 1; root.querySelector('.mmtip').classList.add('hidden'); });
  const smooth = () => { world.classList.add('smooth'); clearTimeout(world._s); world._s = setTimeout(() => world.classList.remove('smooth'), 420); };
  const save = () => onChange && onChange(data);
  const apply = () => {
    mm.classList.toggle('is3d', d3.on);
    if (d3.on) { const cx = mm.clientWidth / 2, cy = mm.clientHeight / 2; world.style.transformOrigin = '0 0'; world.style.transform = `translate(${cx}px,${cy}px) rotateX(${d3.rx}deg) rotateZ(${d3.rz}deg) translate(${-cx}px,${-cy}px) translate(${v.x}px,${v.y}px) scale(${v.z})`; }
    else world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`;
    placeBar();
  };
  const byId = id => data.nodes.find(n => n.id === id);
  const isLocked = n => !!n?.locked;
  const rlTxt = () => { const sn = data.sysName || ''; root.querySelector('.rl').textContent = (sn ? sn + ' · ' : '') + data.roll.dice + (String(data.roll.mod).trim() === '0' ? '' : ' + bônus'); };
  rlTxt();

  // ---------- desfazer / refazer ----------
  const undo = [], redo = [];
  const snap = () => JSON.stringify({ nodes: data.nodes, links: data.links });
  const pushHist = (s = snap()) => { undo.push(s); if (undo.length > 80) undo.shift(); redo.length = 0; };
  const restore = s => { const o = JSON.parse(s); data.nodes = o.nodes; data.links = o.links; sel = new Set([...sel].filter(byId)); selLink = null; render(); save(); };
  const doUndo = () => { if (!undo.length) return; redo.push(snap()); restore(undo.pop()); };
  const doRedo = () => { if (!redo.length) return; undo.push(snap()); restore(redo.pop()); };

  // ---------- desenho ----------
  function html(n) {
    const ce = isLocked(n) ? 'false' : 'true';
    const t = `<div class="t" contenteditable="${ce}" spellcheck="false">${esc(n.t)}</div>`;
    const dice = `<button class="rb" data-roll="1" title="Rolar (R)">🎲</button>`;
    switch (n.type) {
      case 'center': return `<div class="t" contenteditable="${ce}">${esc(n.t)}</div><div class="v" contenteditable="${ce}">${esc(n.v)}</div>`;
      case 'numero': { const m = calcMod(data.roll.mod, n.v); return t + `<div class="num"><button data-d="-1">−</button><span class="nv">${n.v}</span><button data-d="1">+</button><span class="md">${m >= 0 ? '+' : ''}${m}</span>${dice}</div>`; }
      case 'barra': return t + `<div class="barw"><i style="width:${Math.max(0, Math.min(100, n.v / (n.max || 1) * 100))}%"></i></div><div class="num" style="font-size:calc(15px * var(--fs,1))"><button data-d="-1">−</button><span class="nv">${n.v}</span> / <span class="mx" contenteditable="${ce}">${n.max}</span><button data-d="1">+</button></div>`;
      case 'imagem': return t + (n.v ? `<img src="${esc(n.v)}" draggable="false">` : `<div class="v" style="color:var(--mute)">toque 2x para escolher imagem</div>`);
      case 'dado': return t + `<div class="num dd"><span class="v dx" contenteditable="${ce}" spellcheck="false">${esc(n.v)}</span>${dice}</div>`;
      default: return t + `<div class="v" contenteditable="${ce}" spellcheck="false">${esc(n.v)}</div>`;
    }
  }
  function render() {
    world.querySelectorAll('.mn,.lx').forEach(e => e.remove());
    data.nodes.forEach(n => {
      const e = document.createElement('div');
      e.className = 'mn' + (fresh.has(n.id) ? ' pop' : '') + (n.type === 'center' ? ' center' : '') + (n.color ? ' c-' + n.color : '') + (n.locked ? ' locked' : '') + (sel.has(n.id) ? ' sel' : '') + (linking === n.id ? ' linking' : '');
      e.dataset.id = n.id; e.style.left = n.x + 'px'; e.style.top = n.y + 'px';
      if (n.w) { e.style.width = n.w + 'px'; e.style.maxWidth = 'none'; }
      if (n.h) e.style.height = n.h + 'px';
      if (n.fs) e.style.setProperty('--fs', n.fs);
      if (n.bg) { e.style.background = n.bg; e.style.borderColor = n.bg; }
      if (n.fg) e.style.setProperty('--fg', n.fg);
      if (n.fg) e.classList.add('fg');
      e.innerHTML = html(n) + (n.locked ? '<span class="lk" title="Bloqueado">🔒</span>' : '<span class="rz" title="Arraste para mudar o tamanho"></span>');
      e.style.setProperty('--z', (n.type === 'center' ? 70 : n.type === 'barra' ? 40 : 28) + 'px'); e.style.animationDelay = (Math.random() * -4).toFixed(2) + 's';
      world.appendChild(e); bind(e, n);
    });
    fresh.clear(); lines(); placeBar();
  }
  function lines() {
    const P = id => { const e = world.querySelector(`.mn[data-id="${id}"]`); const n = byId(id); return e && n ? [n.x + e.offsetWidth / 2, n.y + e.offsetHeight / 2] : null; };
    let h = '';
    data.links.forEach(([a, b], i) => {
      const p = P(a), q = P(b); if (!p || !q) return; const mx = (p[0] + q[0]) / 2;
      const d = st.linha === 'reta' ? `M${p[0]} ${p[1]} L${q[0]} ${q[1]}` : `M${p[0]} ${p[1]} C${mx} ${p[1]},${mx} ${q[1]},${q[0]} ${q[1]}`;
      h += `<path class="ln${i === selLink ? ' on' : ''}${freshL.has(a + '>' + b) ? ' draw' : ''}" pathLength="1" d="${d}"/><path class="hit" data-l="${i}" d="${d}"><title>Clique para selecionar a linha</title></path>`;
    });
    freshL.clear();
    svg.innerHTML = '<g transform="translate(10000 10000)">' + h + '</g>';
    world.querySelectorAll('.lx').forEach(e => e.remove());
    if (selLink != null && data.links[selLink]) {
      const p = P(data.links[selLink][0]), q = P(data.links[selLink][1]);
      if (p && q) {
        const mk = (cls, txt, tt, dx, fn) => { const x = document.createElement('button'); x.className = 'lx ' + cls; x.title = tt; x.textContent = txt; x.style.left = (p[0] + q[0]) / 2 + dx + 'px'; x.style.top = (p[1] + q[1]) / 2 + 'px'; x.onpointerdown = ev => ev.stopPropagation(); x.onclick = fn; world.appendChild(x); };
        mk('', '✕', 'Apagar linha (Delete)', -18, () => delLink());
        mk('ch', '⇄', 'Mudar a ponta desta linha para outro bloco', 18, () => { relink = selLink; Eva.say('Toque no bloco que vai ser o novo destino da linha. Esc cancela.'); world.querySelector(`.mn[data-id="${data.links[relink][1]}"]`)?.classList.add('linking'); });
      }
    }
  }
  svg.addEventListener('pointerdown', ev => {
    const h = ev.target.closest('.hit'); if (!h) return; ev.stopPropagation();
    selLink = +h.dataset.l; sel.clear(); world.querySelectorAll('.mn.sel').forEach(x => x.classList.remove('sel')); lines(); placeBar();
  });
  const delLink = () => { if (selLink == null) return; const i = selLink; const ln = svg.querySelectorAll('path.ln')[i]; ln?.classList.add('gone'); world.querySelectorAll('.lx').forEach(x => x.remove()); setTimeout(() => { pushHist(); data.links.splice(i, 1); selLink = null; lines(); save(); }, 220); };

  // ---------- barra do bloco selecionado ----------
  function plusH() {
    world.querySelectorAll('.plus').forEach(x => x.remove());
    if (sel.size !== 1 || d3.on) return; const n = byId([...sel][0]); const e = world.querySelector(`.mn[data-id="${n?.id}"]`); if (!n || !e) return;
    const W = e.offsetWidth, H = e.offsetHeight;
    [['r', n.x + W + 14, n.y + H / 2, n.x + W + 120, n.y], ['l', n.x - 14, n.y + H / 2, n.x - 260, n.y], ['b', n.x + W / 2, n.y + H + 14, n.x, n.y + H + 90], ['t', n.x + W / 2, n.y - 14, n.x, n.y - 130]].forEach(([d, x, y, nx, ny]) => {
      const b = document.createElement('button'); b.className = 'plus p-' + d; b.textContent = '+'; b.title = 'Criar bloco ligado aqui (clique) · escolher o tipo (clique direito)';
      b.style.left = x + 'px'; b.style.top = y + 'px';
      b.onpointerdown = ev => ev.stopPropagation();
      b.onclick = () => addNode('texto', [nx, ny]);
      b.oncontextmenu = ev => { ev.preventDefault(); ev.stopPropagation(); menu(ev.clientX, ev.clientY, ORDEM.map(a => [ICON[a] + ' ' + NOME[a], () => addNode(a, [nx, ny])])); };
      world.appendChild(b);
    });
  }
  function placeBar() {
    plusH();
    const ids = [...sel];
    if (!ids.length) { bar.classList.add('hidden'); return; }
    const first = byId(ids[0]); if (!first) { bar.classList.add('hidden'); return; }
    const many = ids.length > 1, locked = ids.every(id => isLocked(byId(id)));
    const canRoll = !many && (first.type === 'numero' || first.type === 'dado');
    const key = ids.join(',') + '|' + locked + '|' + canRoll;
    if (bar.dataset.k !== key) {
      bar.dataset.k = key;
      bar.innerHTML = (many ? `<span class="cnt">${ids.length} blocos</span>` : '') +
        (canRoll ? `<button data-b="roll" title="Rolar (R)">🎲</button>` : '') +
        `<button data-b="cor" title="Cor">🎨</button><button data-b="fsm" title="Texto menor">A−</button><button data-b="fsp" title="Texto maior">A+</button>` +
        (many ? '' : `<button data-b="link" title="Ligar (L)">🔗</button>`) +
        `<button data-b="lock" title="${locked ? 'Desbloquear' : 'Bloquear'} (B)">${locked ? '🔓' : '🔒'}</button><button data-b="dup" title="Duplicar (Ctrl+D)">⧉</button>` +
        (sel.has('c') && !many ? '' : `<button data-b="del" class="del" title="Apagar (Delete)">✕</button>`);
    }
    bar.classList.remove('hidden');
    // posiciona acima do primeiro bloco selecionado
    const e = world.querySelector(`.mn[data-id="${ids[0]}"]`); if (!e) return;
    const r = e.getBoundingClientRect(), R = root.getBoundingClientRect();
    let x = r.left - R.left, y = r.top - R.top - bar.offsetHeight - 8;
    if (y < 52) y = r.bottom - R.top + 8;
    bar.style.left = Math.max(6, Math.min(R.width - bar.offsetWidth - 6, x)) + 'px'; bar.style.top = y + 'px';
  }
  bar.addEventListener('pointerdown', ev => ev.stopPropagation());
  bar.addEventListener('click', ev => {
    const b = ev.target.closest('button')?.dataset.b; if (!b) return;
    const ns = [...sel].map(byId).filter(Boolean);
    if (b === 'roll') rollNode(ns[0]);
    if (b === 'cor') return showColors(ev.target.closest('button'));
    if (b === 'fsm' || b === 'fsp') { pushHist(); ns.forEach(n => { n.fs = Math.round(Math.max(.7, Math.min(2.2, (n.fs || 1) + (b === 'fsp' ? .15 : -.15))) * 100) / 100; }); render(); save(); }
    if (b === 'link') startLink();
    if (b === 'lock') toggleLock();
    if (b === 'dup') duplicate();
    if (b === 'del') delSel();
  });
  function showColors(btn) {
    const r = btn.getBoundingClientRect(), R = root.getBoundingClientRect();
    const f = byId([...sel][0]) || {};
    pop.innerHTML = `<div class="col" style="gap:8px"><b style="font-family:var(--fT);font-size:12px;color:var(--amber2)">ESTILOS PRONTOS</b><div class="sw">${CORES.map(c => `<button class="cs c-${c || 'base'}" data-c="${c}" title="${c || 'padrão'}"></button>`).join('')}</div>
      <div class="row" style="gap:12px"><label class="pk">Fundo<input type="color" id="pBg" value="${f.bg || '#2d2218'}"></label><label class="pk">Letra<input type="color" id="pFg" value="${f.fg || '#e9dcc0'}"></label><button class="btn sm ghost" id="pRs">Limpar</button></div></div>`;
    const apl = (k, val) => { [...sel].map(byId).filter(Boolean).forEach(n => { if (val) n[k] = val; else delete n[k]; }); render(); save(); };
    let hp = false; const once = () => { if (!hp) { pushHist(); hp = true; } };
    pop.querySelector('#pBg').oninput = e => { once(); apl('bg', e.target.value); };
    pop.querySelector('#pFg').oninput = e => { once(); apl('fg', e.target.value); };
    pop.querySelector('#pRs').onclick = () => { pushHist(); apl('bg'); apl('fg'); delete (byId([...sel][0]) || {}).color; [...sel].map(byId).filter(Boolean).forEach(n => delete n.color); render(); save(); pop.classList.add('hidden'); };
    pop.style.left = (r.left - R.left) + 'px'; pop.style.top = (r.bottom - R.top + 6) + 'px'; pop.classList.remove('hidden');
    pop.onclick = e => { const c = e.target.dataset.c; if (c == null) return; pushHist(); [...sel].map(byId).filter(Boolean).forEach(n => { if (c) n.color = c; else delete n.color; delete n.bg; delete n.fg; }); pop.classList.add('hidden'); render(); save(); };
  }
  pop.addEventListener('pointerdown', ev => ev.stopPropagation());

  // ---------- ações ----------
  const addNode = (a, at) => {
    pushHist();
    const c = at || [(mm.clientWidth / 2 - v.x) / v.z + (Math.random() * 80 - 40), (mm.clientHeight / 2 - v.y) / v.z + (Math.random() * 80 - 40)];
    const n = { id: uid(), type: a, x: c[0], y: c[1], t: TIPOS[a], v: VALS[a], max: 10, color: a === 'barra' ? 'red' : '' };
    data.nodes.push(n); fresh.add(n.id); if (sel.size === 1) { data.links.push([[...sel][0], n.id]); freshL.add([...sel][0] + '>' + n.id); }
    sel = new Set([n.id]); selLink = null; render(); save();
    if (a === 'imagem') pickImg(n);
    else setTimeout(() => focusEl(world.querySelector(`.mn[data-id="${n.id}"] .t`)), 30);
  };
  const focusEl = el => { if (!el || el.contentEditable !== 'true') return; el.focus(); const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
  const delSel = () => {
    if (selLink != null) return delLink();
    const ids = [...sel].filter(id => id !== 'c' && !isLocked(byId(id)));
    if (!ids.length) { if (sel.size) Eva.say(sel.has('c') ? 'O bloco central não pode ser apagado.' : 'Esse bloco está bloqueado. Desbloqueie (B) antes de apagar.'); return; }
    ids.forEach(id => world.querySelector(`.mn[data-id="${id}"]`)?.classList.add('out')); bar.classList.add('hidden');
    setTimeout(() => { pushHist(); data.nodes = data.nodes.filter(n => !ids.includes(n.id)); data.links = data.links.filter(l => !ids.some(id => l.includes(id))); sel.clear(); render(); save(); }, 190);
  };
  const toggleLock = () => { const ns = [...sel].map(byId).filter(Boolean); if (!ns.length) return; pushHist(); const to = !ns.every(isLocked); ns.forEach(n => { if (to) n.locked = true; else delete n.locked; }); render(); save(); };
  const cloneNodes = (ns, dx = 30, dy = 30) => {
    const map = {}; const out = ns.filter(n => n.type !== 'center').map(n => { const c = JSON.parse(JSON.stringify(n)); c.id = uid(); map[n.id] = c.id; c.x += dx; c.y += dy; delete c.locked; return c; });
    const lk = data.links.filter(([a, b]) => map[a] && map[b]).map(([a, b]) => [map[a], map[b]]);
    return { out, lk };
  };
  const duplicate = () => {
    const ns = [...sel].map(byId).filter(Boolean); const { out, lk } = cloneNodes(ns); if (!out.length) return;
    pushHist(); data.nodes.push(...out); data.links.push(...lk); out.forEach(n => fresh.add(n.id)); lk.forEach(([a, b]) => freshL.add(a + '>' + b)); sel = new Set(out.map(n => n.id)); render(); save();
  };
  const startLink = () => {
    if (sel.size !== 1) return Eva.say('Toque primeiro num bloco, depois em Ligar, e depois no bloco de destino.');
    linking = [...sel][0]; world.querySelector(`.mn[data-id="${linking}"]`)?.classList.add('linking'); Eva.say('Agora toque no bloco que você quer ligar. Esc cancela.');
  };
  const cancelLink = () => { linking = null; relink = null; mm.querySelectorAll('.linking').forEach(x => x.classList.remove('linking')); };

  // ---------- rolagens ----------
  function rollNode(n) {
    if (!n) return Eva.say('Selecione um bloco de Número (atributo) ou de Dado para rolar.');
    let expr, label = n.t, mod = 0;
    if (n.type === 'numero') { mod = calcMod(data.roll.mod, n.v); expr = data.roll.dice + (mod ? (mod > 0 ? '+' : '') + mod : ''); }
    else if (n.type === 'dado') expr = String(n.v).trim();
    else return Eva.say('Só blocos de Número ou de Dado rolam. Use + Dado para ataques e magias.');
    const r = rollDice(expr);
    if (!r) return Eva.say(`Não entendi "${expr}". Use algo como 1d20+3, 2d6 ou 4d6kh3.`);
    // dentro da mesa a rolagem também vai para o chat
    window.dispatchEvent(new CustomEvent('eva-roll', { detail: { expr: data.roll.dice, label, mod: +n.v } }));
    try { animateRoll(r); } catch { }
    const crit = r.nat === 20 ? ' crit' : r.nat === 1 ? ' fail' : '';
    rollBox.className = 'mmroll hidden'; void rollBox.offsetWidth; rollBox.className = 'mmroll' + crit;
    rollBox.innerHTML = `<button class="x" title="Fechar">✕</button><div class="lb">${esc(label)}</div><div class="tt">${r.total}</div><div class="dt">${esc(expr)} → ${esc(r.detail)}</div>${r.nat === 20 ? '<div class="nt">Crítico!</div>' : r.nat === 1 ? '<div class="nt">Falha crítica</div>' : ''}`;
    rollBox.querySelector('.x').onclick = () => rollBox.classList.add('hidden');
    clearTimeout(rollBox._t); rollBox._t = setTimeout(() => rollBox.classList.add('hidden'), 9000);
    if (r.nat === 20) Eva.say(null, { key: 'critico' }); else if (r.nat === 1) Eva.say(null, { key: 'falha' });
  }
  function cfgDado(btn) {
    const r = btn.getBoundingClientRect(), R = root.getBoundingClientRect();
    pop.innerHTML = `<div class="col" style="gap:8px;width:250px"><b style="font-family:var(--fT);color:var(--amber2)">Sistema: ${esc(data.sysName || 'livre')}</b><div style="font-size:14px;color:var(--mute)">Cada atributo rola o dado abaixo + o bônus. Clique no 🎲 do bloco ou aperte R.</div>
      <label class="f">Dado<input id="pDice" value="${esc(data.roll.dice)}" placeholder="1d20"></label>
      <label class="f">Bônus do atributo (v = valor)<input id="pMod" value="${esc(data.roll.mod)}" placeholder="v, floor((v-10)/2) ou 0"></label>
      <div class="err" id="pErr"></div><div class="row"><div class="sp"></div><button class="btn sm ghost" id="pX">Cancelar</button><button class="btn sm" id="pOk">Salvar</button></div></div>`;
    pop.style.left = Math.min(r.left - R.left, R.width - 280) + 'px'; pop.style.top = (r.bottom - R.top + 6) + 'px'; pop.classList.remove('hidden'); pop.onclick = null;
    pop.querySelector('#pX').onclick = () => pop.classList.add('hidden');
    pop.querySelector('#pOk').onclick = () => {
      const d = pop.querySelector('#pDice').value.trim() || '1d20', m = pop.querySelector('#pMod').value.trim() || '0';
      if (!rollDice(d)) return pop.querySelector('#pErr').textContent = 'Dado inválido. Ex: 1d20, 2d6, 3d6.';
      data.roll = { dice: d, mod: m }; rlTxt(); pop.classList.add('hidden'); render(); save();
    };
  }

  // ---------- eventos dos blocos ----------
  let drag = null;
  function bind(e, n) {
    e.querySelectorAll('[contenteditable]').forEach(c => {
      c.addEventListener('pointerdown', ev => { if (c.contentEditable === 'true' && document.activeElement === c) ev.stopPropagation(); else if (c.contentEditable === 'true') { ev.preventDefault(); ev.__edit = c; } });
      let before = null;
      c.addEventListener('focus', () => { before = snap(); });
      c.addEventListener('blur', () => { if (before && before !== snap()) { pushHist(before); } before = null; });
      c.addEventListener('input', () => {
        if (c.classList.contains('t')) n.t = c.textContent; else if (c.classList.contains('mx')) { n.max = +c.textContent || 1; } else n.v = c.innerText.replace(/\n$/, '');
        lines(); save();
      });
      c.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); c.blur(); } if (ev.key === 'Enter' && (c.classList.contains('t') || c.classList.contains('mx') || c.classList.contains('dx'))) { ev.preventDefault(); c.blur(); } });
    });
    e.querySelectorAll('button[data-d]').forEach(b => { b.addEventListener('pointerdown', ev => ev.stopPropagation()); b.onclick = () => { if (isLocked(n)) return; pushHist(); n.v = (+n.v || 0) + (+b.dataset.d); render(); save(); const nv = world.querySelector(`.mn[data-id="${n.id}"] .nv`); nv?.classList.add('bump'); }; });
    e.querySelectorAll('button[data-roll]').forEach(b => { b.addEventListener('pointerdown', ev => ev.stopPropagation()); b.onclick = () => rollNode(n); });
    e.addEventListener('dblclick', () => { if (n.type === 'imagem' && !isLocked(n)) pickImg(n); });
    const rz = e.querySelector('.rz');
    if (rz) rz.addEventListener('pointerdown', ev => {
      ev.stopPropagation(); ev.preventDefault(); const s = { sx: ev.clientX, sy: ev.clientY, w: e.offsetWidth, h: e.offsetHeight, snap: snap() };
      rz.setPointerCapture(ev.pointerId);
      const mv = m => { n.w = Math.round(Math.max(90, s.w + (m.clientX - s.sx) / v.z)); n.h = Math.round(Math.max(44, s.h + (m.clientY - s.sy) / v.z)); e.style.width = n.w + 'px'; e.style.maxWidth = 'none'; e.style.height = n.h + 'px'; lines(); placeBar(); };
      const up = () => { rz.removeEventListener('pointermove', mv); rz.removeEventListener('pointerup', up); if (s.snap !== snap()) { pushHist(s.snap); save(); } };
      rz.addEventListener('pointermove', mv); rz.addEventListener('pointerup', up);
    });
    e.addEventListener('pointerdown', ev => {
      ev.stopPropagation(); pop.classList.add('hidden'); closeCtx(); if (ev.button === 2) return;
      if (relink != null) { const L = data.links[relink]; if (L && L[0] !== n.id && !data.links.some(l => l.includes(L[0]) && l.includes(n.id))) { pushHist(); L[1] = n.id; freshL.add(L[0] + '>' + n.id); save(); } relink = null; selLink = null; cancelLink(); lines(); return; }
      if (linking) { if (linking !== n.id && !data.links.some(l => l.includes(linking) && l.includes(n.id))) { pushHist(); data.links.push([linking, n.id]); freshL.add(linking + '>' + n.id); save(); } cancelLink(); lines(); return; }
      selLink = null;
      if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { sel.has(n.id) ? sel.delete(n.id) : sel.add(n.id); refreshSel(); lines(); return; }
      if (!sel.has(n.id)) { sel = new Set([n.id]); refreshSel(); lines(); }
      if (d3.on) { if (ev.__edit) { ev.__edit.focus(); } return; }
      const W = toWorld(ev.clientX, ev.clientY);
      drag = { edit: ev.__edit, at: [ev.clientX, ev.clientY], w0: W, last: [ev.clientX, ev.clientY], moved: false, snap: snap(), items: [...sel].map(byId).filter(m => m && !isLocked(m)).map(m => ({ n: m, x: m.x, y: m.y })) };
      e.setPointerCapture(ev.pointerId);
    });
    e.addEventListener('pointermove', ev => { if (!drag) return; drag.last = [ev.clientX, ev.clientY]; moveDrag(); });
    e.addEventListener('pointerup', () => endDrag());
    e.addEventListener('lostpointercapture', () => endDrag());
  }
  const toWorld = (cx, cy) => { const r = mm.getBoundingClientRect(); return [(cx - r.left - v.x) / v.z, (cy - r.top - v.y) / v.z]; };
  function moveDrag() {
    if (!drag) return; const W = toWorld(...drag.last); const dx = W[0] - drag.w0[0], dy = W[1] - drag.w0[1];
    if (Math.abs(drag.last[0] - drag.at[0]) + Math.abs(drag.last[1] - drag.at[1]) > 4) drag.moved = true; if (!drag.moved) return;
    drag.items.forEach(it => { it.n.x = it.x + dx; it.n.y = it.y + dy; const el = world.querySelector(`.mn[data-id="${it.n.id}"]`); if (el) { el.style.left = it.n.x + 'px'; el.style.top = it.n.y + 'px'; } });
    lines(); placeBar();
  }
  function endDrag() {
    if (!drag) return; const d = drag; drag = null;
    if (d.moved) { pushHist(d.snap); save(); return; }
    // clique sem arrastar no texto: começa a editar ali mesmo
    if (d.edit && d.edit.isConnected) { d.edit.focus(); const r = document.caretRangeFromPoint?.(d.at[0], d.at[1]); if (r && d.edit.contains(r.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); } }
  }
  // tela anda sozinha quando o bloco chega na borda
  (function edgeLoop() {
    if (!root.isConnected) return;
    if (drag && drag.items.length) {
      const r = mm.getBoundingClientRect(), [x, y] = drag.last, E = 50, S = 14;
      const vx = x < r.left + E ? S : x > r.right - E ? -S : 0, vy = y < r.top + E + 40 ? S : y > r.bottom - E ? -S : 0;
      if (vx || vy) { v.x += vx; v.y += vy; apply(); moveDrag(); }
    }
    requestAnimationFrame(edgeLoop);
  })();
  const refreshSel = () => { world.querySelectorAll('.mn').forEach(x => x.classList.toggle('sel', sel.has(x.dataset.id))); placeBar(); };
  function pickImg(n) {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
    i.onchange = async () => { if (!i.files[0]) return; pushHist(); n.v = await shrink(i.files[0], 360); render(); save(); }; i.click();
  }

  // ---------- fundo: mover a tela ou selecionar com caixa ----------
  let pan = null, boxS = null, orbit = null;
  mm.addEventListener('pointerdown', ev => {
    if (ev.button === 2) return; closeCtx();
    if (ev.target.closest('.mmtools')) return;
    pop.classList.add('hidden'); if (linking || relink != null) cancelLink();
    if (document.activeElement?.isContentEditable) document.activeElement.blur();
    if (d3.on && !ev.shiftKey) { orbit = { sx: ev.clientX, sy: ev.clientY, rx: d3.rx, rz: d3.rz }; sel.clear(); selLink = null; refreshSel(); lines(); mm.style.cursor = 'grabbing'; return; }
    if (d3.on && ev.shiftKey) { pan = { sx: ev.clientX, sy: ev.clientY, x: v.x, y: v.y }; return; }
    if (ev.shiftKey || modoSel) {
      ev.preventDefault(); getSelection().removeAllRanges(); const r = mm.getBoundingClientRect(); boxS = { x: ev.clientX - r.left, y: ev.clientY - r.top, add: ev.shiftKey && sel.size ? new Set(sel) : new Set() };
      Object.assign(box.style, { left: boxS.x + 'px', top: boxS.y + 'px', width: 0, height: 0 }); box.classList.remove('hidden'); mm.setPointerCapture(ev.pointerId); return;
    }
    pan = { sx: ev.clientX, sy: ev.clientY, x: v.x, y: v.y }; mm.style.cursor = 'grabbing';
    sel.clear(); selLink = null; refreshSel(); lines();
  });
  const onMove = ev => {
    if (orbit) { d3.rz = orbit.rz + (ev.clientX - orbit.sx) * .3; d3.rx = Math.max(0, Math.min(72, orbit.rx - (ev.clientY - orbit.sy) * .3)); apply(); return; }
    if (boxS) {
      const r = mm.getBoundingClientRect(); const x = ev.clientX - r.left, y = ev.clientY - r.top;
      const L = Math.min(x, boxS.x), T = Math.min(y, boxS.y), Wd = Math.abs(x - boxS.x), Ht = Math.abs(y - boxS.y);
      Object.assign(box.style, { left: L + 'px', top: T + 'px', width: Wd + 'px', height: Ht + 'px' });
      sel = new Set(boxS.add);
      world.querySelectorAll('.mn').forEach(e => { const b = e.getBoundingClientRect(); const bl = b.left - r.left, bt = b.top - r.top; if (bl < L + Wd && bl + b.width > L && bt < T + Ht && bt + b.height > T) sel.add(e.dataset.id); });
      refreshSel(); return;
    }
    if (!pan) return; v.x = pan.x + ev.clientX - pan.sx; v.y = pan.y + ev.clientY - pan.sy; apply();
  };
  const onUp = () => { if (orbit) { orbit = null; mm.style.cursor = ''; save(); } if (boxS) { boxS = null; box.classList.add('hidden'); } if (pan) { pan = null; mm.style.cursor = ''; save(); } };
  addEventListener('pointermove', onMove); addEventListener('pointerup', onUp);
  const zoomAt = (z, px = mm.clientWidth / 2, py = mm.clientHeight / 2) => { z = Math.max(ZMIN, Math.min(ZMAX, z)); v.x = px - (px - v.x) * z / v.z; v.y = py - (py - v.y) * z / v.z; v.z = z; apply(); };
  mm.addEventListener('wheel', ev => {
    ev.preventDefault(); const r = mm.getBoundingClientRect();
    if (ev.ctrlKey || Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) && !ev.shiftKey && ev.deltaMode === 0 && Math.abs(ev.deltaY) > 40 || ev.deltaMode === 1) zoomAt(v.z * (ev.deltaY < 0 ? 1.1 : .9), ev.clientX - r.left, ev.clientY - r.top);
    else { v.x -= ev.deltaX; v.y -= ev.deltaY; apply(); }
  }, { passive: false });
  function fitAll() {
    if (!data.nodes.length) return; const els = [...world.querySelectorAll('.mn')];
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    data.nodes.forEach(n => { const e = els.find(x => x.dataset.id === n.id); const w = e ? e.offsetWidth : 140, h = e ? e.offsetHeight : 60; a = Math.min(a, n.x); b = Math.min(b, n.y); c = Math.max(c, n.x + w); d = Math.max(d, n.y + h); });
    const top = (root.querySelector('.mmtools').offsetHeight || 40) + 20, W = mm.clientWidth - 60, H = mm.clientHeight - top - 40;
    v.z = Math.max(ZMIN, Math.min(1.2, W / (c - a || 1), H / (d - b || 1)));
    v.x = (mm.clientWidth - (c - a) * v.z) / 2 - a * v.z; v.y = top + (H - (d - b) * v.z) / 2 - b * v.z; apply(); save();
  }
  const toggleFull = (on) => { const f = on ?? !root.classList.contains('mmfull'); root.classList.toggle('mmfull', f); root.querySelector('[data-a=full]').textContent = f ? '⛶ Sair da tela cheia' : '⛶ Tela cheia'; setTimeout(() => { placeBar(); }, 30); };
  function toggle3d(on) {
    d3.on = on ?? !d3.on; smooth(); apply(); save();
    root.querySelector('[data-a=d3]').classList.toggle('ghost', !d3.on);
    if (d3.on) Eva.say('Modo 3D: arraste o fundo para girar, Shift+arrastar move a tela. Para arrastar blocos, volte ao 2D.');
  }
  function help() {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="card"><h3>Atalhos da ficha</h3><div class="keys">${ATALHOS.map(([k, d]) => `<div><kbd>${esc(k)}</kbd><span>${esc(d)}</span></div>`).join('')}</div><div class="row" style="margin-top:12px"><div class="sp"></div><button class="btn sm ghost">Fechar</button></div></div>`;
    m.onclick = e => { if (e.target === m || e.target.closest('button')) m.remove(); }; document.body.appendChild(m);
  }

  root.querySelector('.mmtools').addEventListener('pointerdown', ev => ev.stopPropagation());
  root.querySelector('.mmtools').onclick = ev => {
    const btn = ev.target.closest('button'); const a = btn?.dataset.a; if (!a) return;
    if (ORDEM.includes(a)) addNode(a);
    else if (a === 'link') startLink();
    else if (a === 'modoSel') { modoSel = !modoSel; btn.classList.toggle('ghost', !modoSel); if (modoSel) Eva.say('Modo seleção: arraste no fundo para pegar vários blocos. Clique de novo para voltar a mover a tela.'); }
    else if (a === 'undo') doUndo(); else if (a === 'redo') doRedo();
    else if (a === 'cfgDado') cfgDado(btn);
    else if (a === 'zin') { smooth(); zoomAt(v.z * 1.2); } else if (a === 'zout') { smooth(); zoomAt(v.z / 1.2); }
    else if (a === 'estilo') estilo(btn); else if (a === 'organizar') organizar();
    else if (a === 'centro') { smooth(); fitAll(); } else if (a === 'full') toggleFull(); else if (a === 'd3') toggle3d(); else if (a === 'help') help();
  };

  // ---------- estilo da ficha ----------
  const OPC = {
    fundo: [['pontos', '· Pontos'], ['grade', '▦ Grade'], ['pergaminho', '📜 Pergaminho'], ['estrelas', '✦ Estrelas'], ['nevoa', '☁ Névoa'], ['liso', '▢ Liso']],
    bloco: [['madeira', '🪵 Madeira'], ['vidro', '🔮 Vidro'], ['pergaminho', '📜 Papel'], ['neon', '⚡ Neon'], ['minimal', '◻ Simples'], ['pedra', '🪨 Pedra']],
    linha: [['curva', '〰 Curva'], ['reta', '／ Reta'], ['tracejada', '┅ Tracejada'], ['brilho', '✨ Brilho'], ['grossa', '▬ Grossa']],
    fonte: [['classica', 'Clássica'], ['livro', 'Livro'], ['maquina', 'Máquina'], ['redonda', 'Redonda']]
  };
  function estilo(btn) {
    const r = btn.getBoundingClientRect(), R = root.getBoundingClientRect();
    const seg = k => `<div class="seg" data-k="${k}">${OPC[k].map(([v, l]) => `<button data-v="${v}" class="${st[k] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    pop.innerHTML = `<div class="col est" style="gap:8px;width:min(430px,86vw)"><b class="ph">FUNDO</b>${seg('fundo')}<b class="ph">BLOCOS</b>${seg('bloco')}<b class="ph">LINHAS</b>${seg('linha')}
      <div class="row" style="gap:10px"><label class="pk">Cor das linhas<input type="color" id="pLn" value="${st.corLinha || '#b98a4e'}"></label><button class="btn sm ghost" id="pLnR">Cor do tema</button></div>
      <b class="ph">LETRA</b>${seg('fonte')}<div class="row"><div class="sp"></div><button class="btn sm ghost" id="pStR">Voltar ao padrão</button></div></div>`;
    pop.onclick = e => {
      const b = e.target.closest('.seg button'); if (b) { st[b.parentNode.dataset.k] = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); applyStyle(); lines(); save(); return; }
      if (e.target.id === 'pLnR') { st.corLinha = ''; applyStyle(); save(); }
      if (e.target.id === 'pStR') { Object.assign(st, { fundo: 'pontos', bloco: 'madeira', linha: 'curva', fonte: 'classica', corLinha: '' }); applyStyle(); lines(); save(); estilo(btn); }
    };
    pop.querySelector('#pLn').oninput = e => { st.corLinha = e.target.value; applyStyle(); save(); };
    pop.style.left = Math.max(6, Math.min(R.width - 450, r.left - R.left - 200)) + 'px'; pop.style.top = (r.bottom - R.top + 6) + 'px'; pop.classList.remove('hidden');
  }

  // ---------- organizar automático ----------
  function organizar() {
    const ns = data.nodes; if (ns.length < 2) return;
    const els = Object.fromEntries([...world.querySelectorAll('.mn')].map(e => [e.dataset.id, e]));
    const sz = n => [els[n.id]?.offsetWidth || 150, els[n.id]?.offsetHeight || 60];
    const root0 = byId('c') || ns[0]; const adj = {}; ns.forEach(n => adj[n.id] = []);
    data.links.forEach(([a, b]) => { if (adj[a] && adj[b]) { adj[a].push(b); adj[b].push(a); } });
    const kids = {}, seen = new Set([root0.id]); let q = [root0.id];
    while (q.length) { const nq = []; q.forEach(id => { kids[id] = adj[id].filter(x => !seen.has(x)); kids[id].forEach(x => { seen.add(x); nq.push(x); }); }); q = nq; }
    const leaves = id => (kids[id] || []).length ? kids[id].reduce((s, k) => s + leaves(k), 0) : 1;
    const [cw, ch] = sz(root0); const cx = root0.x + cw / 2, cy = root0.y + ch / 2;
    pushHist(); world.classList.add('arrange');
    const lvl = {}; const walk = (id, d) => (kids[id] || []).forEach(k => { (lvl[d] = lvl[d] || []).push(k); walk(k, d + 1); }); walk(root0.id, 0);
    const RR = []; let acc = 0;
    Object.keys(lvl).sort((a, b) => a - b).forEach(d => { const ws = lvl[d].map(k => sz(byId(k))); const need = ws.reduce((s, [w, h]) => s + Math.max(w, h * 1.6) + 36, 0) / (2 * Math.PI); const maxw = Math.max(...ws.map(x => x[0])); acc = Math.max(need, acc + maxw + 90, d == 0 ? Math.max(cw, ch) / 2 + maxw / 2 + 110 : 0); RR[d] = acc; });
    const place = (id, a0, a1, depth) => {
      const ks = kids[id] || []; const tot = ks.reduce((s, k) => s + leaves(k), 0) || 1; let a = a0;
      ks.forEach(k => { const span = (a1 - a0) * leaves(k) / tot; const ang = a + span / 2; const n = byId(k); const [w, h] = sz(n); const R = RR[depth];
        n.x = Math.round(cx + Math.cos(ang) * R - w / 2); n.y = Math.round(cy + Math.sin(ang) * R * .82 - h / 2); place(k, a, a + span, depth + 1); a += span; });
    };
    place(root0.id, -Math.PI / 2, Math.PI * 1.5, 0);
    const solo = ns.filter(n => !seen.has(n.id)); let x = cx - solo.length * 90, y = cy + (RR[RR.length - 1] || 250) * .82 + 140;
    solo.forEach(n => { n.x = Math.round(x); n.y = Math.round(y); x += sz(n)[0] + 24; });
    ns.forEach(n => { const e = els[n.id]; if (e) { e.style.left = n.x + 'px'; e.style.top = n.y + 'px'; } });
    const t0 = performance.now(); const tick = () => { lines(); if (performance.now() - t0 < 600) requestAnimationFrame(tick); else { world.classList.remove('arrange'); render(); smooth(); fitAll(); setTimeout(placeBar, 450); } }; tick();
    save(); Eva.say('Pronto, organizei tudo em volta do centro. Ctrl+Z desfaz.');
  }

  // ---------- menu do clique direito ----------
  function menu(x, y, items) {
    const R = root.getBoundingClientRect();
    ctx.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : `<button data-i="${i}"${it[2] ? ' class="del"' : ''}>${it[0]}</button>`).join('');
    ctx.classList.remove('hidden'); ctx.style.left = Math.min(x - R.left, R.width - ctx.offsetWidth - 6) + 'px'; ctx.style.top = Math.min(y - R.top, R.height - ctx.offsetHeight - 6) + 'px';
    ctx.onclick = e => { const b = e.target.closest('button'); if (!b) return; ctx.classList.add('hidden'); items[+b.dataset.i][1](); };
  }
  const closeCtx = () => ctx.classList.add('hidden');
  ctx.addEventListener('pointerdown', ev => ev.stopPropagation());
  mm.addEventListener('contextmenu', ev => {
    ev.preventDefault(); pop.classList.add('hidden');
    const ne = ev.target.closest('.mn');
    if (ne) {
      const n = byId(ne.dataset.id); if (!sel.has(n.id)) { sel = new Set([n.id]); refreshSel(); lines(); }
      const ns = [...sel].map(byId).filter(Boolean), one = ns.length === 1;
      const it = [];
      if (one && !isLocked(n)) it.push(['✏️ Editar texto', () => focusEl(world.querySelector(`.mn[data-id="${n.id}"] .t`))]);
      if (one && (n.type === 'numero' || n.type === 'dado')) it.push(['🎲 Rolar', () => rollNode(n)]);
      if (one) it.push(['➕ Criar bloco ligado', () => menu(ev.clientX, ev.clientY, ORDEM.map(a => [ICON[a] + ' ' + NOME[a], () => addNode(a, [n.x + 230, n.y + 20])]))], ['🔗 Ligar a outro bloco', startLink]);
      it.push(['🎨 Cor', () => { placeBar(); const b = bar.querySelector('[data-b=cor]'); if (b) showColors(b); }], ['⧉ Duplicar', duplicate], [ns.every(isLocked) ? '🔓 Desbloquear' : '🔒 Bloquear', toggleLock]);
      if (!sel.has('c')) it.push('-', ['✕ Apagar', delSel, 1]);
      menu(ev.clientX, ev.clientY, it);
    } else {
      const at = toWorld(ev.clientX, ev.clientY);
      menu(ev.clientX, ev.clientY, [...ORDEM.map(a => [ICON[a] + ' ' + NOME[a] + ' aqui', () => { sel.clear(); addNode(a, at); }]), '-',
        ...(clip ? [['📋 Colar', () => onKey({ key: 'v', ctrlKey: true, target: document.body, preventDefault() { } })]] : []),
        ['✨ Organizar tudo', organizar], ['⌖ Ajustar na tela', () => { smooth(); fitAll(); }], ['🎨 Estilo da ficha', () => estilo(root.querySelector('[data-a=estilo]'))], ['🧊 ' + (d3.on ? 'Voltar ao 2D' : 'Ver em 3D'), () => toggle3d()]]);
    }
  });
  mm.addEventListener('dblclick', ev => {
    if (ev.target.closest('.mn,.plus,.lx') || d3.on) return;
    const [x, y] = toWorld(ev.clientX, ev.clientY); sel.clear(); addNode('texto', [x - 70, y - 25]);
  });

  // ---------- atalhos ----------
  const onKey = ev => {
    if (!root.isConnected) return cleanup();
    if (document.querySelector('.modal')) return;
    const t = ev.target, editing = t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
    const k = ev.key, ctrl = ev.ctrlKey || ev.metaKey;
    if (ctrl && k.toLowerCase() === 'z' && !editing) { ev.preventDefault(); ev.shiftKey ? doRedo() : doUndo(); return; }
    if (ctrl && k.toLowerCase() === 'y' && !editing) { ev.preventDefault(); doRedo(); return; }
    if (editing) return;
    if (ctrl && k.toLowerCase() === 'd') { ev.preventDefault(); duplicate(); return; }
    if (ctrl && k.toLowerCase() === 'a') { ev.preventDefault(); sel = new Set(data.nodes.map(n => n.id)); refreshSel(); return; }
    if (ctrl && k.toLowerCase() === 'c') { const ns = [...sel].map(byId).filter(Boolean); if (ns.length) clip = JSON.parse(JSON.stringify({ ns, lk: data.links.filter(([a, b]) => sel.has(a) && sel.has(b)) })); return; }
    if (ctrl && k.toLowerCase() === 'v') { if (!clip) return; ev.preventDefault(); const tmp = data.links; data.links = clip.lk; const { out, lk } = cloneNodes(clip.ns, 40, 40); data.links = tmp; if (!out.length) return; pushHist(); data.nodes.push(...out); data.links.push(...lk); sel = new Set(out.map(n => n.id)); clip.ns = out; clip.lk = lk; render(); save(); return; }
    if (ctrl) return;
    if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); delSel(); return; }
    if (k === 'Escape') { if (linking || relink != null) cancelLink(); else if (sel.size || selLink != null) { sel.clear(); selLink = null; refreshSel(); lines(); } else toggleFull(false); pop.classList.add('hidden'); closeCtx(); return; }
    if (/^[1-6]$/.test(k)) { addNode(ORDEM[+k - 1]); ev.preventDefault(); return; }
    const one = sel.size === 1 ? byId([...sel][0]) : null;
    if (k === 'l' || k === 'L') startLink();
    else if (k === 'r' || k === 'R') rollNode(one);
    else if (k === 'b' || k === 'B') toggleLock();
    else if (k === 'f' || k === 'F') toggleFull();
    else if (k === '0') { smooth(); fitAll(); }
    else if (k === 'o' || k === 'O') organizar();
    else if (k === '#') toggle3d();
    else if (k === '+' || k === '=') zoomAt(v.z * 1.2);
    else if (k === '-' || k === '_') zoomAt(v.z / 1.2);
    else if (k === '?') help();
    else if (k === 'Enter' && one) { ev.preventDefault(); focusEl(world.querySelector(`.mn[data-id="${one.id}"] .t`)); }
    else if (k.startsWith('Arrow') && sel.size) {
      ev.preventDefault(); const s = ev.shiftKey ? 1 : 10; const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[k];
      pushHist(); [...sel].map(byId).filter(n => n && !isLocked(n)).forEach(n => { n.x += d[0]; n.y += d[1]; }); render(); save();
    }
  };
  addEventListener('keydown', onKey);
  function cleanup() { removeEventListener('keydown', onKey); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); }
  (window.__pageCleanup = window.__pageCleanup || []).push(cleanup);

  applyStyle(); apply(); render(); if (d3.on) root.querySelector('[data-a=d3]').classList.remove('ghost');
  if (!v.x && !v.y) requestAnimationFrame(fitAll);
  return { render, flush: save };
}

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function shrink(file, max = 1200, q = .82) {
  return new Promise(res => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const s = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q)); }; im.src = r.result; }; r.readAsDataURL(file); });
}
