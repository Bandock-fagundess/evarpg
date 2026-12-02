// Mapa Vivo: editor (mestre) + modo jogar (todos). Tudo o que muda vira uma "op" que vai pela sala.
import * as THREE from 'three';
import { createEngine, emptyDoc } from './engine.js';
import { MATS, MI, LAYERS, CATALOG, CAT, CELL, preload } from './assets.js';
import { PRESETS } from './presets.js';

const uid = () => 'o' + Math.random().toString(36).slice(2, 9);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CSS = `
.mv{position:absolute;inset:0;overflow:hidden;background:#0b0908;user-select:none;-webkit-user-select:none}
.mv .bar{position:absolute;display:flex;gap:6px;z-index:5;align-items:center}
.mv .vbar{top:10px;left:50%;transform:translateX(-50%);background:rgba(15,11,8,.82);border:1px solid #4a3826;border-radius:999px;padding:4px}
.mv .vbar button{border:0;background:transparent;color:#e9dcc0;font:700 13px Cinzel,serif;padding:7px 14px;border-radius:999px;cursor:pointer;letter-spacing:.05em}
.mv .vbar button.on{background:linear-gradient(#f0b04c,#c9822a);color:#1b1208}
.mv .ebtn{top:10px;right:10px}
.mv .pill{border:1px solid #6a5034;background:rgba(15,11,8,.85);color:#f3e9d4;font:700 13px Cinzel,serif;padding:8px 13px;border-radius:9px;cursor:pointer}
.mv .pill.on{background:#e8a33d;color:#1b1208;border-color:#ffcb6b}
.mv .tools{top:60px;left:10px;flex-direction:column;background:rgba(15,11,8,.88);border:1px solid #4a3826;border-radius:12px;padding:6px}
.mv .tools button{width:46px;height:44px;border:1px solid transparent;border-radius:9px;background:transparent;color:#f3e9d4;font-size:20px;cursor:pointer;position:relative}
.mv .tools button.on{background:#3a2a1a;border-color:#e8a33d}
.mv .tools button:hover::after{content:attr(data-t);position:absolute;left:52px;top:50%;transform:translateY(-50%);white-space:nowrap;background:#000c;color:#fff;font:600 12px system-ui;padding:4px 8px;border-radius:6px;pointer-events:none}
.mv .tools hr{border:0;border-top:1px solid #4a3826;margin:4px 2px}
.mv .panel{position:absolute;top:60px;right:10px;bottom:10px;width:270px;background:rgba(15,11,8,.93);border:1px solid #4a3826;border-radius:12px;z-index:5;display:flex;flex-direction:column;color:#f3e9d4;font:14px 'Crimson Pro',Georgia,serif}
.mv .panel.min{width:46px;bottom:auto}.mv .panel.min .body,.mv .panel.min .tabs button:not(.mn){display:none}
.mv .panel .tabs button.mn{flex:0;min-width:30px}
.mv .panel .tabs{display:flex;flex-wrap:wrap;gap:3px;padding:6px;border-bottom:1px solid #3d2f22}
.mv .panel .tabs button{flex:1;min-width:60px;border:0;background:#211912;color:#cdbb97;font:700 11px Cinzel,serif;padding:7px 4px;border-radius:7px;cursor:pointer}
.mv .panel .tabs button.on{background:#e8a33d;color:#1b1208}
.mv .panel .body{overflow:auto;padding:10px;flex:1}
.mv .panel h5{font:700 12px Cinzel,serif;letter-spacing:.12em;color:#e8a33d;margin:12px 0 6px}
.mv .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
.mv .it{border:1px solid #3d2f22;background:#1a140f;border-radius:8px;padding:6px 3px;text-align:center;cursor:pointer;color:#f3e9d4;font-size:11.5px;line-height:1.15}
.mv .it b{display:block;font-size:22px;margin-bottom:2px}
.mv .it.on{border-color:#ffcb6b;background:#3a2a1a}
.mv .row{display:flex;gap:6px;align-items:center;margin:6px 0}
.mv .row label{min-width:70px;color:#cdbb97;font-size:13px}
.mv input[type=range]{flex:1;accent-color:#e8a33d}
.mv input[type=text],.mv input[type=number],.mv select{flex:1;background:#0d0b09;border:1px solid #3d2f22;color:#f3e9d4;border-radius:7px;padding:6px 8px;font:14px 'Crimson Pro',serif;min-width:0}
.mv .sbtn{border:1px solid #6a5034;background:#211912;color:#f3e9d4;border-radius:8px;padding:7px 10px;cursor:pointer;font:600 13px 'Crimson Pro',serif}
.mv .sbtn.warn{border-color:#c9473a;color:#ffb3a8}
.mv .sbtn.gold{background:#e8a33d;color:#1b1208;border-color:#ffcb6b;font-weight:700}
.mv .lay{display:flex;align-items:center;gap:6px;padding:6px;border:1px solid #3d2f22;border-radius:8px;margin-bottom:5px;background:#1a140f}
.mv .lay span{flex:1}
.mv .lay button{border:0;background:#2c2118;border-radius:6px;padding:4px 7px;cursor:pointer;font-size:15px}
.mv .lay button.off{opacity:.35}
.mv .tip{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);background:rgba(0,0,0,.75);color:#f3e9d4;font:14px 'Crimson Pro',serif;padding:7px 14px;border-radius:9px;z-index:5;pointer-events:none;max-width:70%;text-align:center}
.mv .tip b{color:#ffcb6b}
.mv .lockmsg{position:absolute;top:58px;left:50%;transform:translateX(-50%);background:#e8a33d;color:#1b1208;font:700 12px Cinzel,serif;padding:5px 12px;border-radius:999px;z-index:5;letter-spacing:.06em}
.mv .note{color:#a8977a;font-size:12.5px;line-height:1.35}
.mv .sw{width:100%;aspect-ratio:1;border-radius:6px;background-size:cover;margin-bottom:3px}
#mesa .mv .tools{top:118px}
#mesa .mv .panel{top:60px}
@media (max-width:760px){.mv .panel{top:auto;left:8px;right:8px;width:auto;height:44%}.mv .tools{top:56px}}
`;

export function mountMapaVivo(root, o) {
  // o: { doc, isMaster, figure(tok), animFigure, tokens, onOp(op), onTokMove(id,x,y,rot), onView(v), toast }
  if (!document.getElementById('mvcss')) { const st = document.createElement('style'); st.id = 'mvcss'; st.textContent = CSS; document.head.appendChild(st); }
  const box = document.createElement('div'); box.className = 'mv'; root.appendChild(box);
  const toast = o.toast || ((t) => console.log(t));
  let doc = o.doc || PRESETS[0].fn(); doc.camadas = doc.camadas || {};
  let tokens = o.tokens || [];
  let eng = null; eng = createEngine(box, { doc, test: o.test, figure: o.figure, onView: (v) => { vb(); o.onView?.(v); }, onFrame: (dt, t) => { if (o.animFigure && eng) for (const tk of eng.toks.values()) { const f = tk.userData.fig?.children?.[0]; if (f && tk.userData.fig.visible) o.animFigure(f, t); } } });
  const loadAll = () => preload([...new Set(doc.objs.map(q => q.a))]);
  loadAll();
  const imgCache = {};
  function pushTokens() { tokens.forEach(t => { if (t.img && !t.imgEl) { t.imgEl = imgCache[t.img] || (imgCache[t.img] = Object.assign(new Image(), { crossOrigin: 'anonymous', src: t.img })); if (!t.imgEl.complete) t.imgEl.onload = () => eng.setTokens(tokens); } }); eng.setTokens(tokens); }
  pushTokens();

  // ---------- barra de visão ----------
  const vbar = document.createElement('div'); vbar.className = 'bar vbar'; vbar.innerHTML = '<button data-v="2d">🗺️ Mapa 2D</button><button data-v="3d">🧊 Ver em 3D</button>'; box.appendChild(vbar);
  const vb = () => vbar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === eng.view));
  vbar.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const focus = sel ? new THREE.Vector3(sel.x, 0, sel.z) : null; eng.setView(b.dataset.v, true, focus); vb(); };
  vb();
  const tip = document.createElement('div'); tip.className = 'tip'; box.appendChild(tip);
  const hint = (h) => { tip.innerHTML = h || ''; tip.style.display = h ? '' : 'none'; };

  // ---------- estado de edição ----------
  let editing = false, tool = 'sel', sel = null, placeK = 'carvalho', paintK = 'grama', brush = 2, hmode = 'subir', snap = true, scatter = false, tab = 'pecas';
  const undo = [], redo = [];
  const snapshot = () => JSON.stringify(doc);
  function commit(before) { undo.push(before); if (undo.length > 60) undo.shift(); redo.length = 0; ubtn(); }
  function emit(op) { o.onOp?.(op); }
  function restore(json) { const keepView = eng.view; doc = JSON.parse(json); doc.camadas = doc.camadas || {}; eng.setDoc(doc, true); loadAll(); pushTokens(); if (sel) sel = doc.objs.find(q => q.id === sel.id) || null; emit({ t: 'doc', doc }); render(); }
  const doUndo = () => { if (!undo.length) return; redo.push(snapshot()); restore(undo.pop()); ubtn(); toast('Desfeito'); };
  const doRedo = () => { if (!redo.length) return; undo.push(snapshot()); restore(redo.pop()); ubtn(); };

  // ---------- botão editar (só mestre) ----------
  const ebar = document.createElement('div'); ebar.className = 'bar ebtn'; box.appendChild(ebar);
  if (o.isMaster) { ebar.innerHTML = '<button class="pill" id="mvEdit">✏️ Editar mapa</button>'; ebar.querySelector('#mvEdit').onclick = () => setEditing(!editing); }
  const tbar = document.createElement('div'); tbar.className = 'bar tools'; box.appendChild(tbar); tbar.style.display = 'none';
  const panel = document.createElement('div'); panel.className = 'panel'; box.appendChild(panel); panel.style.display = 'none';
  const TOOLS = [['sel', '👆', 'Selecionar e mover (V)'], ['put', '➕', 'Colocar peça (P)'], ['paint', '🖌️', 'Pintar o chão (B)'], ['height', '⛰️', 'Morros e buracos (H)'], ['erase', '🧽', 'Apagar peças (X)'], ['pan', '✋', 'Só mexer a visão (espaço)']];
  function drawTools() {
    tbar.innerHTML = TOOLS.map(([k, i, t]) => `<button data-k="${k}" data-t="${t}" class="${tool === k ? 'on' : ''}">${i}</button>`).join('') + `<hr><button data-a="undo" data-t="Desfazer (Ctrl+Z)">↩️</button><button data-a="redo" data-t="Refazer (Ctrl+Y)">↪️</button><button data-a="grid" data-t="Grade on/off (G)" class="${doc.grade ? 'on' : ''}">#️⃣</button><button data-a="snap" data-t="Encaixar na grade" class="${snap ? 'on' : ''}">🧲</button>`;
    ubtn();
  }
  function ubtn() { const u = tbar.querySelector('[data-a=undo]'), r = tbar.querySelector('[data-a=redo]'); if (u) u.style.opacity = undo.length ? 1 : 0.35; if (r) r.style.opacity = redo.length ? 1 : 0.35; }
  tbar.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) setTool(b.dataset.k); const a = b.dataset.a; if (a === 'undo') doUndo(); if (a === 'redo') doRedo(); if (a === 'grid') { const before = snapshot(); eng.setGrid(!doc.grade); commit(before); emit({ t: 'grid', g: doc.grade }); drawTools(); } if (a === 'snap') { snap = !snap; drawTools(); } };
  function setTool(k) {
    tool = k; if (k === 'put') tab = 'pecas'; if (k === 'paint' || k === 'height') tab = 'chao'; if (k === 'sel' && sel) tab = 'sel';
    eng.clearHover(); drawTools(); render(); toolHint();
  }
  function toolHint() {
    if (!editing) return hint(o.isMaster ? 'Arraste as fichas para mover. <b>✏️ Editar mapa</b> abre as ferramentas.' : 'Arraste a sua ficha para mover.');
    hint(({ sel: sel ? `<b>${esc(sel.nome || CAT[sel.a]?.n)}</b> selecionado. Arraste para mover · Q/E gira · Delete apaga` : 'Clique numa peça para selecionar. Só depois de selecionada ela se move.', put: `Clique no mapa para colocar <b>${esc(CAT[placeK]?.n)}</b>${scatter ? ' · arraste para espalhar' : ''}`, paint: `Pintando <b>${esc(MATS[MI[paintK]].n)}</b> · arraste no mapa`, height: `${hmode === 'subir' ? 'Subindo' : hmode === 'descer' ? 'Afundando' : 'Aplainando'} o terreno · arraste no mapa`, erase: 'Clique numa peça para apagar (peças travadas não somem)', pan: 'Arraste para mexer a visão. Nada no mapa muda.' })[tool]);
  }
  function setEditing(b) {
    editing = b; const btn = ebar.querySelector('#mvEdit'); if (btn) { btn.classList.toggle('on', b); btn.textContent = b ? '✅ Terminar edição' : '✏️ Editar mapa'; }
    tbar.style.display = panel.style.display = b ? '' : 'none'; if (!b) { sel = null; eng.clearHover(); selBox.visible = false; }
    drawTools(); render(); toolHint();
  }

  // ---------- painel ----------
  function render() {
    if (!editing) return;
    const tabs = [['pecas', '📦 Peças'], ['chao', '🖌️ Chão'], ['sel', '🔧 Ajustar'], ['camadas', '📚 Camadas'], ['clima', '🌦️ Clima'], ['mapa', '🗺️ Mapa']];
    let h = `<div class="tabs"><button class="mn" data-tab="__min" title="Esconder/mostrar painel">${panel.classList.contains('min') ? '◀' : '▶'}</button>${tabs.map(([k, n]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="body">`;
    if (tab === 'pecas') {
      h += `<div class="row"><input type="text" id="mvQ" placeholder="Procurar peça..."></div><div class="row"><label style="min-width:0"><input type="checkbox" id="mvScat" ${scatter ? 'checked' : ''}> Espalhar arrastando (bom para floresta)</label></div>`;
      for (const L of LAYERS.filter(l => l.k !== 'chao' && l.k !== 'fichas')) { const items = CATALOG.filter(c => c.l === L.k); if (!items.length) continue; h += `<h5>${L.i} ${L.n.toUpperCase()}</h5><div class="grid">${items.map(c => `<div class="it ${placeK === c.k && tool === 'put' ? 'on' : ''}" data-put="${c.k}" data-n="${esc(c.n.toLowerCase())}"><b>${c.i}</b>${esc(c.n)}</div>`).join('')}</div>`; }
    } else if (tab === 'chao') {
      h += `<h5>PINCEL</h5><div class="row"><button class="sbtn ${tool === 'paint' ? 'gold' : ''}" data-tool="paint">🖌️ Pintar</button><button class="sbtn ${tool === 'height' ? 'gold' : ''}" data-tool="height">⛰️ Altura</button></div>
        <div class="row"><label>Tamanho</label><input type="range" id="mvBrush" min="0.6" max="7" step="0.2" value="${brush}"><span>${brush.toFixed(1)}</span></div>`;
      if (tool === 'height') h += `<div class="row">${[['subir', '⬆️ Subir'], ['descer', '⬇️ Afundar'], ['plano', '➖ Aplainar']].map(([k, n]) => `<button class="sbtn ${hmode === k ? 'gold' : ''}" data-h="${k}">${n}</button>`).join('')}</div><p class="note">Água fica sozinha nos lugares fundos quando você pinta 🌊 Água.</p>`;
      h += `<h5>MATERIAL</h5><div class="grid">${MATS.map(m => `<div class="it ${paintK === m.k && tool === 'paint' ? 'on' : ''}" data-mat="${m.k}"><div class="sw" style="background-image:url(assets/tex/${m.tex}_d.jpg);${m.agua ? 'background:linear-gradient(#2a9aa0,#0d3550);' : ''}${m.lava ? 'background:radial-gradient(#ffb040,#7a1a05);' : ''}${m.vazio ? 'background:#050505;' : ''}filter:${m.agua || m.lava || m.vazio ? 'none' : `brightness(${(m.tint[0] + m.tint[1] + m.tint[2]) / 3})`}"></div>${esc(m.n)}</div>`).join('')}</div>
        <h5>CHÃO INTEIRO</h5><div class="row"><button class="sbtn" id="mvFill">🪣 Pintar o mapa todo com ${esc(MATS[MI[paintK]].n)}</button></div>`;
    } else if (tab === 'sel') {
      if (!sel) h += `<p class="note">Escolha a ferramenta 👆 e clique numa peça do mapa.</p>`;
      else {
        const c = CAT[sel.a] || {}; const lk = sel.trava; const deg = Math.round(((sel.r || 0) * 180 / Math.PI) % 360 + 360) % 360;
        h += `<h5>${c.i || ''} ${esc((c.n || '').toUpperCase())}</h5>
        <div class="row"><label>Nome</label><input type="text" id="sNm" value="${esc(sel.nome || '')}" placeholder="${esc(c.n)}" ${lk ? 'disabled' : ''}></div>
        <div class="row"><label>Girar</label><input type="range" id="sR" min="0" max="359" value="${deg}" ${lk ? 'disabled' : ''}><span>${deg}°</span></div>
        <div class="row"><label>Tamanho</label><input type="range" id="sS" min="0.2" max="4" step="0.05" value="${sel.s || 1}" ${lk ? 'disabled' : ''}><span>${(sel.s || 1).toFixed(2)}×</span></div>
        <div class="row"><label>Subir</label><input type="range" id="sY" min="-3" max="6" step="0.1" value="${sel.y || 0}" ${lk ? 'disabled' : ''}><span>${(sel.y || 0).toFixed(1)} m</span></div>
        ${c.cor ? `<div class="row"><label>Cor</label><input type="color" id="sC" value="${sel.cor || c.cor}" ${lk ? 'disabled' : ''}><button class="sbtn" id="sC0">Original</button></div>` : ''}
        <div class="row"><label>Camada</label><select id="sL" ${lk ? 'disabled' : ''}>${LAYERS.filter(l => l.k !== 'chao' && l.k !== 'fichas').map(l => `<option value="${l.k}" ${(sel.l || c.l) === l.k ? 'selected' : ''}>${l.i} ${l.n}</option>`).join('')}</select></div>
        <div class="row" style="flex-wrap:wrap"><button class="sbtn ${lk ? 'gold' : ''}" id="sLock">${lk ? '🔒 Travada' : '🔓 Travar'}</button><button class="sbtn" id="sDup" ${lk ? 'disabled' : ''}>⧉ Duplicar</button><button class="sbtn" id="sHide">${sel.oculto ? '👁️ Mostrar' : '🙈 Esconder dos jogadores'}</button><button class="sbtn warn" id="sDel" ${lk ? 'disabled' : ''}>🗑️ Apagar</button></div>
        <p class="note">Peça travada não mexe, não gira e não apaga, nem sem querer. Para mudar, destrave primeiro.</p>`;
      }
    } else if (tab === 'camadas') {
      h += `<p class="note">👁️ mostra ou esconde · 🔒 trava a camada inteira (nada dela pode ser clicado ou movido).</p>`;
      for (const L of LAYERS) { const st = doc.camadas[L.k] || {}; const n = L.k === 'chao' ? '' : L.k === 'fichas' ? tokens.length : doc.objs.filter(q => (q.l || CAT[q.a]?.l) === L.k).length; h += `<div class="lay"><b>${L.i}</b><span>${L.n} <small class="note">${n}</small></span><button data-lv="${L.k}" class="${st.oculta ? 'off' : ''}">👁️</button><button data-ll="${L.k}" class="${st.trava ? '' : 'off'}">🔒</button></div>`; }
      h += `<h5>TRAVAR TUDO</h5><div class="row"><button class="sbtn" id="lockAll">🔒 Travar todas as peças</button><button class="sbtn" id="unlockAll">🔓 Destravar</button></div>`;
    } else if (tab === 'clima') {
      const c = doc.clima; const hh = c.hora ?? 14;
      h += `<div class="row"><label>Hora</label><input type="range" id="cH" min="0" max="24" step="0.25" value="${hh}"><span>${String(Math.floor(hh)).padStart(2, '0')}:${String(Math.round((hh % 1) * 60)).padStart(2, '0')}</span></div>
        <div class="row" style="flex-wrap:wrap">${[[6, '🌅 Amanhecer'], [13, '☀️ Dia'], [18, '🌇 Fim de tarde'], [23, '🌙 Noite']].map(([v, n]) => `<button class="sbtn" data-hr="${v}">${n}</button>`).join('')}</div>
        <h5>TEMPO</h5><div class="grid">${[['limpo', '☀️', 'Limpo'], ['chuva', '🌧️', 'Chuva'], ['tempestade', '⛈️', 'Tempestade'], ['neve', '❄️', 'Neve'], ['nevoa', '🌫️', 'Névoa']].map(([k, i, n]) => `<div class="it ${c.tempo === k ? 'on' : ''}" data-w="${k}"><b>${i}</b>${n}</div>`).join('')}</div>
        <div class="row"><label>Vento</label><input type="range" id="cV" min="0" max="1" step="0.05" value="${c.vento ?? 0.35}"></div>
        <div class="row"><label>Névoa</label><input type="range" id="cN" min="0" max="1" step="0.05" value="${c.nevoa ?? 0}"></div>
        <div class="row"><label>Neve no chão</label><input type="range" id="cS" min="0" max="1" step="0.05" value="${c.neveChao ?? 0}"></div>
        <p class="note">De noite as tochas, fogueiras, lanternas e janelas acendem sozinhas.</p>`;
    } else if (tab === 'mapa') {
      const saved = lib();
      h += `<div class="row"><label>Nome</label><input type="text" id="mNm" value="${esc(doc.nome || '')}"></div>
        <div class="row"><label>Tamanho</label><input type="number" id="mW" min="10" max="80" value="${doc.w}"> × <input type="number" id="mH" min="10" max="60" value="${doc.h}"><button class="sbtn" id="mRs">OK</button></div>
        <p class="note">${doc.w}×${doc.h} quadrados de 1,5 m (${Math.round(doc.w * CELL)} × ${Math.round(doc.h * CELL)} m).</p>
        <h5>COMEÇAR OUTRO</h5><div class="grid">${PRESETS.map(p => `<div class="it" data-pre="${p.k}"><b>${({ floresta: '🌲', neve: '❄️', masmorra: '🕯️', vazio: '⬜' })[p.k]}</b>${esc(p.n)}</div>`).join('')}</div>
        <h5>MEUS MAPAS (neste aparelho)</h5>
        <div class="row"><button class="sbtn gold" id="mSave">💾 Guardar este mapa</button></div>
        ${saved.map((m, i) => `<div class="lay"><span>${esc(m.nome || 'Sem nome')}</span><button data-open="${i}">📂</button><button data-rm="${i}">🗑️</button></div>`).join('') || '<p class="note">Nenhum ainda.</p>'}
        <h5>ARQUIVO</h5><div class="row"><button class="sbtn" id="mExp">⬇️ Baixar .json</button><label class="sbtn" style="min-width:0">⬆️ Abrir arquivo<input type="file" id="mImp" accept=".json" hidden></label></div>
        <p class="note">Tudo que você muda aparece na hora para quem está na mesa.</p>`;
    }
    panel.innerHTML = h + '</div>';
  }
  const lib = () => { try { return JSON.parse(localStorage.evaMapas || '[]'); } catch { return []; } };
  const objOf = (id) => doc.objs.find(q => q.id === id);
  function setSel(d) { sel = d; if (d) tab = 'sel'; selBox.visible = !!d; render(); toolHint(); }
  function patchSel(p, live = false) { if (!sel || sel.trava && !('trava' in p)) return; const before = live ? null : snapshot(); eng.patchObj(sel.id, p); emit({ t: 'set', id: sel.id, p }); if (before) commit(before); }
  let liveBefore = null; // um gesto de slider = um passo de desfazer
  panel.addEventListener('pointerdown', () => { liveBefore = snapshot(); });
  panel.addEventListener('input', (e) => {
    const t = e.target; const v = t.value; const lab = t.nextElementSibling;
    if (t.id === 'mvQ') { const q = v.toLowerCase(); panel.querySelectorAll('[data-put]').forEach(x => x.style.display = x.dataset.n.includes(q) ? '' : 'none'); return; }
    if (t.id === 'mvBrush') { brush = +v; lab.textContent = brush.toFixed(1); return; }
    if (!sel && t.id[0] === 's') return;
    if (t.id === 'sR') { lab.textContent = v + '°'; patchSel({ r: v * Math.PI / 180 }, true); }
    if (t.id === 'sS') { lab.textContent = (+v).toFixed(2) + '×'; patchSel({ s: +v }, true); }
    if (t.id === 'sY') { lab.textContent = (+v).toFixed(1) + ' m'; patchSel({ y: +v }, true); }
    if (t.id === 'sC') patchSel({ cor: v }, true);
    if (t.id === 'cH') { doc.clima.hora = +v; lab.textContent = `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`; eng.applyClima(); emit({ t: 'clima', c: doc.clima }); }
    if (t.id === 'cV') { doc.clima.vento = +v; eng.applyClima(); emit({ t: 'clima', c: doc.clima }); }
    if (t.id === 'cN') { doc.clima.nevoa = +v; eng.applyClima(); emit({ t: 'clima', c: doc.clima }); }
    if (t.id === 'cS') { doc.clima.neveChao = +v; eng.applyClima(); emit({ t: 'clima', c: doc.clima }); }
  });
  panel.addEventListener('change', (e) => {
    const t = e.target;
    if (['sR', 'sS', 'sY', 'sC', 'cH', 'cV', 'cN', 'cS'].includes(t.id) && liveBefore) { commit(liveBefore); liveBefore = null; }
    if (t.id === 'sNm') patchSel({ nome: t.value.slice(0, 40) });
    if (t.id === 'sL') patchSel({ l: t.value });
    if (t.id === 'mvScat') { scatter = t.checked; toolHint(); }
    if (t.id === 'mNm') { const b = snapshot(); doc.nome = t.value.slice(0, 50); commit(b); emit({ t: 'meta', nome: doc.nome }); }
    if (t.id === 'mImp' && t.files[0]) { t.files[0].text().then(s => { try { const d = JSON.parse(s); if (!d.ter || !d.w) throw 0; const b = snapshot(); restore(JSON.stringify(d)); commit(b); toast('Mapa aberto'); } catch { toast('Esse arquivo não é um mapa'); } }); }
  });
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab],[data-put],[data-mat],[data-tool],[data-h],[data-lv],[data-ll],[data-w],[data-hr],[data-pre],[data-open],[data-rm],button'); if (!b) return;
    const d = b.dataset;
    if (d.tab === '__min') { panel.classList.toggle('min'); render(); return; }
    if (d.tab) { tab = d.tab; panel.classList.remove('min'); render(); return; }
    if (d.put) { placeK = d.put; setTool('put'); return; }
    if (d.mat) { paintK = d.mat; setTool('paint'); return; }
    if (d.tool) { setTool(d.tool); return; }
    if (d.h) { hmode = d.h; render(); toolHint(); return; }
    if (d.lv || d.ll) { const k = d.lv || d.ll; const before = snapshot(); const st = doc.camadas[k] = doc.camadas[k] || {}; if (d.lv) st.oculta = !st.oculta; else st.trava = !st.trava; commit(before); eng.applyLayerVis(); emit({ t: 'lay', camadas: doc.camadas }); if (sel && layerLocked(sel)) setSel(null); render(); return; }
    if (d.w) { const before = snapshot(); doc.clima.tempo = d.w; eng.applyClima(); commit(before); emit({ t: 'clima', c: doc.clima }); render(); return; }
    if (d.hr) { const before = snapshot(); doc.clima.hora = +d.hr; eng.applyClima(); commit(before); emit({ t: 'clima', c: doc.clima }); render(); return; }
    if (d.pre) { if (!confirm('Trocar o mapa inteiro? Dá para voltar com ↩️ Desfazer.')) return; const p = PRESETS.find(x => x.k === d.pre); const before = snapshot(); restore(JSON.stringify(p.fn())); commit(before); return; }
    if (d.open) { const m = lib()[+d.open]; if (!m || !confirm(`Abrir "${m.nome}"? O mapa atual some da mesa (dá para desfazer).`)) return; const before = snapshot(); restore(JSON.stringify(m)); commit(before); return; }
    if (d.rm) { const L = lib(); if (!confirm(`Apagar "${L[+d.rm]?.nome}" da sua lista?`)) return; L.splice(+d.rm, 1); localStorage.evaMapas = JSON.stringify(L); render(); return; }
    switch (b.id) {
      case 'sLock': patchSel({ trava: !sel.trava }); render(); toolHint(); break;
      case 'sDup': { const before = snapshot(); const n = { ...sel, id: uid(), x: sel.x + CELL, z: sel.z + CELL, trava: false }; eng.addObj(n); emit({ t: 'add', o: n }); commit(before); setSel(objOf(n.id)); break; }
      case 'sHide': patchSel({ oculto: !sel.oculto }); render(); break;
      case 'sDel': delSel(); break;
      case 'sC0': patchSel({ cor: null }); render(); break;
      case 'lockAll': case 'unlockAll': { const before = snapshot(); const v = b.id === 'lockAll'; doc.objs.forEach(q => q.trava = v); commit(before); emit({ t: 'doc', doc }); toast(v ? 'Todas as peças travadas' : 'Peças destravadas'); setSel(null); break; }
      case 'mvFill': { if (!confirm(`Pintar o chão inteiro de ${MATS[MI[paintK]].n}?`)) return; const before = snapshot(); doc.ter = String.fromCharCode(65 + MI[paintK]).repeat(doc.w * doc.h); eng.setTer(doc.ter); commit(before); emit({ t: 'ter', ter: doc.ter, alt: doc.alt }); break; }
      case 'mRs': resizeMap(+panel.querySelector('#mW').value, +panel.querySelector('#mH').value); break;
      case 'mSave': { const L = lib(); const i = L.findIndex(m => m.nome === doc.nome); const copy = JSON.parse(snapshot()); if (i >= 0) L[i] = copy; else L.unshift(copy); try { localStorage.evaMapas = JSON.stringify(L.slice(0, 30)); toast('Mapa guardado ✔'); } catch { toast('Sem espaço: baixe como arquivo'); } render(); break; }
      case 'mExp': { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([snapshot()], { type: 'application/json' })); a.download = (doc.nome || 'mapa').replace(/[^\w\- ]+/g, '') + '.json'; a.click(); break; }
    }
  });
  function resizeMap(w, h) {
    w = Math.max(10, Math.min(80, w | 0)); h = Math.max(10, Math.min(60, h | 0)); if (w === doc.w && h === doc.h) return;
    const before = snapshot(); const nd = emptyDoc(w, h); const fill = doc.ter[0];
    let ter = '', alt = ''; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) ter += (x < doc.w && y < doc.h) ? doc.ter[y * doc.w + x] : fill;
    for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) alt += (x <= doc.w && y <= doc.h) ? doc.alt[y * (doc.w + 1) + x] : 'K';
    const dx = (w - doc.w) * CELL / 2, dz = (h - doc.h) * CELL / 2;
    const next = { ...doc, w, h, ter, alt, objs: doc.objs.map(q => ({ ...q, x: q.x - dx, z: q.z - dz })) };
    restore(JSON.stringify(next)); commit(before); void nd;
  }
  function delSel() { if (!sel || sel.trava) return; const before = snapshot(); const id = sel.id; eng.delObj(id); emit({ t: 'del', id }); commit(before); setSel(null); toast('Apagado. Ctrl+Z desfaz.'); }
  const layerOf = (q) => q.l || CAT[q.a]?.l;
  const layerLocked = (q) => !!doc.camadas[layerOf(q)]?.trava;
  const pickable = (id) => { const q = objOf(id); return q && !layerLocked(q) && !doc.camadas[layerOf(q)]?.oculta; };

  // ---------- caixa de seleção ----------
  const selBox = new THREE.BoxHelper(new THREE.Object3D(), 0xffcb6b); selBox.visible = false; selBox.material.depthTest = false; selBox.renderOrder = 9; eng.scene.add(selBox);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 48), new THREE.MeshBasicMaterial({ color: 0xffcb6b, depthTest: false, transparent: true, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 9; ring.visible = false; eng.scene.add(ring);
  setInterval(() => { if (sel && selBox.visible) { const p = eng.pieces.get(sel.id); if (p) { selBox.setFromObject(p); selBox.material.color.set(sel.trava ? 0x5ad1ff : 0xffcb6b); } } }, 60);

  // ---------- ponteiro ----------
  const el = eng.renderer.domElement; let act = null; let spaceDown = false;
  const snapP = (x, z) => snap ? [Math.round((x + doc.w * CELL / 2) / CELL - 0.5) * CELL + CELL / 2 - doc.w * CELL / 2, Math.round((z + doc.h * CELL / 2) / CELL - 0.5) * CELL + CELL / 2 - doc.h * CELL / 2] : [x, z];
  const inMap = (p) => p && Math.abs(p.x) <= doc.w * CELL / 2 && Math.abs(p.z) <= doc.h * CELL / 2;
  function placeAt(p) {
    const c = CAT[placeK]; let [x, z] = snapP(p.x, p.z); if (scatter) { x = p.x; z = p.z; }
    const nat = c.l === 'vegetacao' || c.l === 'pedras';
    const n = { id: uid(), a: placeK, x, z, r: nat ? Math.random() * 6.28 : 0, s: nat ? 0.8 + Math.random() * 0.45 : 1 };
    eng.addObj(n); emit({ t: 'add', o: n }); return n;
  }
  function paintAt(p) {
    const [gx, gy] = eng.worldToGrid(p.x, p.z); const r = brush; const code = String.fromCharCode(65 + MI[paintK]);
    const arr = doc.ter.split(''); let ch = false;
    for (let y = Math.floor(gy - r); y <= Math.ceil(gy + r); y++) for (let x = Math.floor(gx - r); x <= Math.ceil(gx + r); x++) { if (x < 0 || y < 0 || x >= doc.w || y >= doc.h) continue; if (Math.hypot(x + 0.5 - gx, y + 0.5 - gy) > r) continue; if (arr[y * doc.w + x] !== code) { arr[y * doc.w + x] = code; ch = true; } }
    if (ch) { doc.ter = arr.join(''); eng.setTer(doc.ter); }
  }
  function heightAt(p, start) {
    const [gx, gy] = eng.worldToGrid(p.x, p.z); const r = brush; const arr = doc.alt.split(''); const W = doc.w + 1; let ch = false;
    for (let y = Math.floor(gy - r); y <= Math.ceil(gy + r); y++) for (let x = Math.floor(gx - r); x <= Math.ceil(gx + r); x++) {
      if (x < 0 || y < 0 || x > doc.w || y > doc.h) continue; const d = Math.hypot(x - gx, y - gy); if (d > r) continue;
      const cur = arr[y * W + x].charCodeAt(0); let nv = cur;
      if (hmode === 'subir') nv = Math.min(75 + 30, cur + (d < r * 0.6 || Math.random() < 0.5 ? 1 : 0));
      else if (hmode === 'descer') nv = Math.max(75 - 10, cur - (d < r * 0.6 || Math.random() < 0.5 ? 1 : 0));
      else nv = start;
      if (nv !== cur) { arr[y * W + x] = String.fromCharCode(nv); ch = true; }
    }
    if (ch) { doc.alt = arr.join(''); eng.setTer(null, doc.alt); }
  }
  function tokAt(e) { return eng.tokHit(e); }
  el.addEventListener('pointerdown', (e) => {
    if (eng.animating) return;
    const middle = e.button === 1 || e.button === 2; const p = eng.groundHit(e);
    if (middle || spaceDown || (editing && tool === 'pan')) { eng.startPan(e); return; }
    if (!editing) { // jogar: mexer fichas
      if (doc.camadas.fichas?.trava && !o.isMaster) { eng.startPan(e); return; }
      const id = tokAt(e); if (id) { const t = tokens.find(t => t.id === id); act = { k: 'tok', id, t, moved: false }; eng.setEditLock(true); el.setPointerCapture(e.pointerId); return; }
      if (selTok && p && eng.view === '3d') { const t = tokens.find(t => t.id === selTok); if (t) moveTok(t, p, true); return; }
      eng.startPan(e); return;
    }
    if (tool === 'sel') {
      const id = eng.pieceHit(e, pickable);
      if (id && sel && sel.id === id) { if (sel.trava) { toast('🔒 Peça travada. Destrave em 🔧 Ajustar.'); return; } act = { k: 'move', before: snapshot(), off: p ? [sel.x - p.x, sel.z - p.z] : [0, 0], moved: false }; eng.setEditLock(true); el.setPointerCapture(e.pointerId); return; }
      if (id) { setSel(objOf(id)); return; }
      if (sel) setSel(null); eng.startPan(e); return;
    }
    if (tool === 'erase') { const id = eng.pieceHit(e, pickable); if (id) { const q = objOf(id); if (q.trava) { toast('🔒 Peça travada'); return; } const before = snapshot(); eng.delObj(id); emit({ t: 'del', id }); commit(before); if (sel?.id === id) setSel(null); } else eng.startPan(e); return; }
    if (!inMap(p)) { eng.startPan(e); return; }
    if (tool === 'put') { const before = snapshot(); const n = placeAt(p); act = { k: 'put', before, last: p.clone(), n }; if (!scatter) { commit(before); act = null; setSel(objOf(n.id)); tool = 'put'; tab = 'pecas'; render(); toolHint(); } else { eng.setEditLock(true); el.setPointerCapture(e.pointerId); } return; }
    if (tool === 'paint') { if (doc.camadas.chao?.trava) { toast('🔒 Camada Chão travada'); return; } act = { k: 'paint', before: snapshot() }; eng.setEditLock(true); el.setPointerCapture(e.pointerId); paintAt(p); return; }
    if (tool === 'height') { if (doc.camadas.chao?.trava) { toast('🔒 Camada Chão travada'); return; } const [gx, gy] = eng.worldToGrid(p.x, p.z); const start = doc.alt.charCodeAt(Math.round(gy) * (doc.w + 1) + Math.round(gx)); act = { k: 'height', before: snapshot(), start, t: 0 }; eng.setEditLock(true); el.setPointerCapture(e.pointerId); heightAt(p, start); return; }
  }, true);
  el.addEventListener('pointermove', (e) => {
    const p = (editing && (tool === 'paint' || tool === 'height' || act)) || (!editing && act) ? eng.groundHit(e) : null;
    if (editing && (tool === 'paint' || tool === 'height') && p) eng.setHover(p.x, p.z, brush * CELL, tool === 'height');
    if (!act || !p) return;
    if (act.k === 'move') { const [x, z] = snapP(p.x + act.off[0], p.z + act.off[1]); act.moved = true; eng.patchObj(sel.id, { x, z }); }
    else if (act.k === 'paint') paintAt(p);
    else if (act.k === 'height') { const now = performance.now(); if (now - act.t > 90) { act.t = now; heightAt(p, act.start); } }
    else if (act.k === 'put' && scatter) { if (p.distanceTo(act.last) > Math.max(1.4, CAT[placeK].sz * 0.55) && inMap(p)) { act.last = p.clone(); placeAt(p); } }
    else if (act.k === 'tok') { act.moved = true; const o3 = eng.toks.get(act.id); if (o3) { o3.userData.drag = true; o3.position.set(p.x, eng.groundY(p.x, p.z) + 0.3, p.z); } }
  });
  const up = (e) => {
    if (!act) return; const a = act; act = null; eng.setEditLock(false);
    if (a.k === 'move' && a.moved) { emit({ t: 'set', id: sel.id, p: { x: sel.x, z: sel.z } }); commit(a.before); }
    if (a.k === 'paint' || a.k === 'height') { emit({ t: 'ter', ter: doc.ter, alt: doc.alt }); commit(a.before); }
    if (a.k === 'put') { commit(a.before); toast('Peças espalhadas. Ctrl+Z desfaz tudo de uma vez.'); }
    if (a.k === 'tok') {
      const o3 = eng.toks.get(a.id); if (o3) o3.userData.drag = false;
      if (!a.moved) { selTok = selTok === a.id ? null : a.id; o.onTokSel?.(selTok); if (eng.view === '3d') hint(selTok ? 'Clique no chão para a ficha andar até lá.' : ''); return; }
      const p = eng.groundHit(e); if (p && a.t) moveTok(a.t, p, false);
    }
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('dblclick', (e) => { if (!editing) { const id = tokAt(e); if (id) o.onTokOpen?.(id); } });
  let selTok = null;
  function moveTok(t, p, walk) {
    const W = doc.w * CELL; let [x, z] = [p.x, p.z]; if (doc.grade) [x, z] = snapP(x, z);
    t.x = (x + W / 2) / W * 1000; t.y = (z + doc.h * CELL / 2) / W * 1000;
    if (walk) eng.walkTok(t.id, x, z, Math.hypot(x - eng.toks.get(t.id).position.x, z - eng.toks.get(t.id).position.z) > 6); else eng.setTokens(tokens);
    o.onTokMove?.(t.id, t.x, t.y, walk);
  }
  const onKey = (e) => {
    if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (e.code === 'Space') { spaceDown = e.type === 'keydown'; return; }
    if (e.type !== 'keydown' || !editing) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); doRedo(); return; }
    if (k === 'escape') { setSel(null); return; }
    if ((k === 'delete' || k === 'backspace') && sel) { e.preventDefault(); delSel(); return; }
    if ((k === 'q' || k === 'e') && sel && !sel.trava) { const before = snapshot(); patchSel({ r: (sel.r || 0) + (k === 'q' ? -1 : 1) * Math.PI / 12 }, true); commit(before); render(); return; }
    const m = { v: 'sel', p: 'put', b: 'paint', h: 'height', x: 'erase' }[k]; if (m) setTool(m);
    if (k === 'g') { eng.setGrid(!doc.grade); emit({ t: 'grid', g: doc.grade }); drawTools(); }
  };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  toolHint();

  // ---------- recebendo da sala ----------
  function applyOp(op) {
    switch (op.t) {
      case 'add': if (!objOf(op.o.id)) { eng.addObj(op.o); preload([op.o.a]); } break;
      case 'del': eng.delObj(op.id); if (sel?.id === op.id) setSel(null); break;
      case 'set': eng.patchObj(op.id, op.p); break;
      case 'ter': eng.setTer(op.ter, op.alt); break;
      case 'clima': doc.clima = op.c; eng.applyClima(); break;
      case 'lay': doc.camadas = op.camadas; eng.applyLayerVis(); break;
      case 'grid': eng.setGrid(op.g); break;
      case 'meta': doc.nome = op.nome; break;
      case 'doc': doc = op.doc; doc.camadas = doc.camadas || {}; eng.setDoc(doc, true); loadAll(); pushTokens(); sel = null; break;
    }
    if (editing) render();
  }
  return {
    eng, applyOp, get doc() { return doc; },
    setTokens: (list) => { tokens = list; pushTokens(); },
    walkTok: (id, x, y) => { const W = doc.w * CELL; eng.walkTok(id, x / 1000 * W - W / 2, y / 1000 * W - doc.h * CELL / 2, false); },
    setView: (v) => { eng.setView(v); vb(); },
    edit: setEditing,
    dispose: () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); eng.dispose(); box.remove(); },
  };
}
