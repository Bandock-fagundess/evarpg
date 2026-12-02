import { SISTEMAS, SISTEMA_VAZIO, DICAS_LOAD } from './data.js';
import { Eva, analisar, Gen } from './eva.js';
import { runTour } from './tour.js';
import { mountSheet, sheetFromSystem, esc } from './sheet.js';
import { mountTable, toast } from './table.js';
import { pDono } from './admin.js';
import { initEvaLive, evaLivePage } from './evacontrol.js';
import * as Theme from './theme.js';
import { pComunidade } from './community.js';
import { initCodigos, askCode } from './codigo.js';
import { pEscudo, setEscudoUser } from './escudo.js';
Theme.mountBg();

export const APP_V = '18'; window.__APP_V = APP_V;
const SB_URL = 'https://kgbedlednyumxetrfcbc.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtnYmVkbGVkbnl1bXhldHJmY2JjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM1NTc5MzYsImV4cCI6MjEwOTEzMzkzNn0.PjG4s78hN2kOQFUi_DC3JpBrdeJzKaRn4ESKup4Q_WI';
const sb = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, storageKey: 'eva-rpg-auth' } });
const $ = id => document.getElementById(id);
const show = id => ['loader', 'tour', 'evaIntro', 'auth', 'app'].forEach(s => $(s).classList.toggle('hidden', s !== id));
let me = null;

// ---------- 1. Carregamento (5 s) ----------
function loader() {
  show('loader');
  const t0 = performance.now(), D = 5000; let tip = 0;
  const it = setInterval(() => { $('loadTip').textContent = DICAS_LOAD[++tip % DICAS_LOAD.length]; }, 900);
  const f = () => {
    const k = Math.min(1, (performance.now() - t0) / D); const e = 1 - Math.pow(1 - k, 2.2);
    $('loadBar').style.width = (e * 100) + '%'; $('loadPct').textContent = Math.round(e * 100) + '%';
    if (k < 1) requestAnimationFrame(f); else { clearInterval(it); setTimeout(() => { show('tour'); runTour(evaIntro); }, 250); }
  };
  requestAnimationFrame(f);
}

// ---------- 2. Eva se apresenta ----------
function evaIntro() {
  show('evaIntro');
  const txt = Eva.line('intro') || 'Olá! Eu sou a Eva.';
  const words = txt.split(' ');
  $('introSay').innerHTML = words.map(w => `<span>${esc(w)}</span> `).join('');
  const spans = [...$('introSay').querySelectorAll('span')];
  const a = new Audio('audio/eva_intro.mp3?v=2');
  let raf, startT = performance.now(), playing = false;
  const per = 0.36; // segundos por palavra (fallback sem áudio)
  const hl = () => {
    const t = playing && a.duration ? a.currentTime / a.duration * words.length : (performance.now() - startT) / 1000 / per;
    spans.forEach((s, i) => s.classList.toggle('on', i < t));
    if (t < words.length + 1) raf = requestAnimationFrame(hl);
  };
  a.onplay = () => { playing = true; $('introPortrait').classList.add('talk'); $('introWave').classList.add('on'); };
  a.onended = () => { $('introPortrait').classList.remove('talk'); $('introWave').classList.remove('on'); spans.forEach(s => s.classList.add('on')); };
  a.play().catch(() => { startT = performance.now(); });
  hl();
  const done = (v) => {
    cancelAnimationFrame(raf); a.pause();
    if (v) { Eva.voice = v === 'voz'; Eva.say(null, { key: v === 'voz' ? 'voz' : 'texto' }); }
    afterIntro();
  };
  $('introChoice').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v) done(v); };
  $('introSkip').onclick = () => done(null);
}

// ---------- 3. Conta ----------
async function afterIntro() {
  const { data } = await sb.auth.getSession();
  if (data.session) { try { await loadMe(data.session.user); return openApp(); } catch { return; } }
  show('auth');
  setTimeout(() => Eva.say(null, { key: 'conta' }), 1500);
}
let authMode = 'criar';
document.querySelectorAll('#auth .tabs button').forEach(b => b.onclick = () => {
  authMode = b.dataset.t; document.querySelectorAll('#auth .tabs button').forEach(x => x.classList.toggle('on', x === b));
  $('aConfWrap').classList.toggle('hidden', authMode !== 'criar'); $('aBtn').textContent = authMode === 'criar' ? 'Criar conta' : 'Entrar'; $('aErr').textContent = '';
});
$('authForm').onsubmit = async e => {
  e.preventDefault(); $('aErr').textContent = '';
  const u = $('aUser').value.trim().toLowerCase(), p = $('aPass').value;
  if (!/^[a-z0-9_.]{3,20}$/.test(u)) return $('aErr').textContent = 'Use de 3 a 20 letras minúsculas, números, _ ou ponto.';
  if (p.length < 6) return $('aErr').textContent = 'A senha precisa ter pelo menos 6 caracteres.';
  const email = u + '@evarpg.app';
  $('aBtn').disabled = true;
  try {
    if (authMode === 'criar') {
      if (p !== $('aConf').value) throw new Error('As senhas não são iguais.');
      const { data, error } = await sb.auth.signUp({ email, password: p, options: { data: { username: u } } });
      if (error) throw new Error(/registered|exists/i.test(error.message) ? 'Esse nome de usuário já existe. Escolha outro.' : error.message);
      const { error: e2 } = await sb.from('eva_profiles').insert({ id: data.user.id, username: u });
      if (e2 && !/duplicate/i.test(e2.message)) throw new Error(e2.message);
      await loadMe(data.user);
    } else {
      const { data, error } = await sb.auth.signInWithPassword({ email, password: p });
      if (error) throw new Error('Usuário ou senha incorretos.');
      await loadMe(data.user);
    }
    openApp();
  } catch (err) { $('aErr').textContent = err.message; }
  $('aBtn').disabled = false;
};
async function loadMe(user) {
  const { data } = await sb.from('eva_profiles').select('username').eq('id', user.id).maybeSingle();
  let username = data?.username || user.user_metadata?.username || user.email.split('@')[0];
  if (!data) await sb.from('eva_profiles').insert({ id: user.id, username }).then(() => { });
  me = { id: user.id, username, meta: user.user_metadata || {} };
  setEscudoUser(user.id);
  Theme.sync(sb, me);
  const { data: t } = await sb.rpc('eva_touch');
  me.is_admin = !!t?.is_admin;
  me.banned = !!t?.banned;
}
// Outra aba trocou de conta neste navegador? Recarrega para nunca mostrar dados de duas contas juntas.
addEventListener('storage', e => { if (e.key === 'eva-rpg-auth' && me) { const n = (() => { try { return JSON.parse(e.newValue || 'null')?.user?.id; } catch { return null; } })(); if (n !== me.id) location.reload(); } });
$('prefsBtn').onclick = () => Theme.openPanel();
// Sair recarrega a página: nenhum dado, tema, canal ao vivo ou título da conta anterior fica na memória.
$('logout').onclick = async () => { try { await sb.auth.signOut(); } catch { } location.reload(); };

// ---------- 4. App ----------
function openApp() {
  show('app');
  initCodigos({ sb, me, go, onVip: drawMe }); drawMe();
  watchBan(); prefetchItems(); initEvaLive({ sb, me }); checaVersao();
  $('nav').querySelector('[data-p=dono]')?.remove();
  if (me.is_admin) { const b = document.createElement('button'); b.dataset.p = 'dono'; b.textContent = '👑 Dono'; b.onclick = () => go('dono'); $('nav').appendChild(b); }
  if (new URLSearchParams(location.search).get('convite')) go('comunidade'); else go('inicio');
  setTimeout(() => Eva.say(null, { key: 'inicio' }), 700);
  // Eva sugere coisas do nada, de vez em quando
  setInterval(() => { if (document.hidden || !$('app') || $('app').classList.contains('hidden')) return; if (Math.random() < .5) suggest(); }, 240000);
}
// Suspensão ao vivo: o dono clica e a pessoa logada vê na hora; reativou, libera na hora.
let banCh = null, banT = 0;
function setBan(v) {
  me.banned = !!v; let o = document.getElementById('banOv');
  if (me.banned && !o) { o = document.createElement('div'); o.id = 'banOv'; o.innerHTML = `<div class="card"><div style="font-size:54px">⛔</div><h2>Conta suspensa temporariamente</h2><p>O dono do EVA RPG suspendeu esta conta por enquanto. Assim que ela for reativada, esta tela some sozinha.</p><button class="btn ghost" id="banOut">Sair da conta</button></div>`; document.body.appendChild(o); o.querySelector('#banOut').onclick = async () => { await sb.auth.signOut(); location.reload(); }; }
  if (!me.banned && o) { o.remove(); toast('Sua conta foi reativada!'); }
}
function watchBan() {
  setBan(me.banned);
  banCh?.unsubscribe?.(); clearInterval(banT);
  banCh = sb.channel('ban-' + me.id).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'eva_profiles', filter: 'id=eq.' + me.id }, p => setBan(p.new?.banned)).subscribe();
  const chk = async () => { if (!me || document.hidden) return; const { data } = await sb.from('eva_profiles').select('banned').eq('id', me.id).maybeSingle(); if (data && !!data.banned !== me.banned) setBan(data.banned); };
  banT = setInterval(chk, 8000); document.addEventListener('visibilitychange', chk);
}
function drawMe() {
  $('meName').innerHTML = (me.is_admin ? '👑 ' : '') + '@' + esc(me.username) + (me.vip ? ' <span class="vipt" title="Apoiador do EVA RPG">⭐ Apoiador</span>' : '');
  document.documentElement.classList.toggle('vip', !!me.vip);
  const n = $('nav'); n.querySelector('[data-p=escudo]')?.remove();
  if (me.vip) { const b = document.createElement('button'); b.dataset.p = 'escudo'; b.className = 'navvip'; b.textContent = '🛡️ Escudo'; b.onclick = () => go('escudo'); const d = n.querySelector('[data-p=dono]'); d ? n.insertBefore(b, d) : n.appendChild(b); }
}
function suggest() {
  const ops = [['Tive uma ideia de NPC para a sua próxima sessão.', () => modal('NPC da Eva', Gen.npc())], ['Quer um gancho para começar uma aventura hoje?', () => modal('Gancho', Gen.gancho())], ['Achei um item que combina com a sua mesa.', () => modal('Item', Gen.item())]];
  const [t, f] = ops[Math.floor(Math.random() * ops.length)];
  Eva.say(t, { actions: [{ label: 'Mostrar', cls: 'teal', fn: f }, { label: 'Agora não', fn: () => { } }] });
}
const PAGES = { dono: (el) => pDono(el, { sb, me, go }), inicio: pInicio, sistemas: pSistemas, campanhas: pCampanhas, fichas: pFichas, mesa: pMesa, comunidade: (el, arg) => pComunidade(el, { sb, me, arg, go }), escudo: (el) => pEscudo(el, { me, go, askCode }) };
let current = '';
let navId = 0;
function go(p, arg) {
  (window.__pageCleanup || []).splice(0).forEach(f => { try { f(); } catch { } });
  navId++;
  current = p; evaLivePage(p); document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.p === p));
  const ORD = ['inicio', 'sistemas', 'campanhas', 'fichas', 'mesa', 'comunidade', 'escudo', 'dono'];
  const dir = ORD.indexOf(p) >= ORD.indexOf(go._last || 'inicio') ? 'fwd' : 'back'; go._last = p;
  const M = $('main'); M.classList.remove('enter', 'fwd', 'back', 'done'); clearTimeout(M._dn); M.innerHTML = ''; M.classList.add(dir); M.scrollTop = 0; PAGES[p](M, arg); void M.offsetWidth; M.classList.add('enter'); M._dn = setTimeout(() => M.classList.add('done'), 700);
}
document.querySelectorAll('#nav button').forEach(b => b.onclick = () => { go(b.dataset.p); const k = { sistemas: 'sistemas', fichas: 'fichas', campanhas: 'campanhas' }[b.dataset.p]; if (k && !sessionStorage['said_' + k]) { sessionStorage['said_' + k] = 1; Eva.say(null, { key: k }); } });

export function modal(title, text, actions = []) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card"><h3>${esc(title)}</h3><div class="gen">${esc(text)}</div><div class="row" style="margin-top:12px;flex-wrap:wrap"><div class="sp"></div></div></div>`;
  const row = m.querySelector('.row');
  [...actions, { label: 'Fechar', cls: 'ghost', fn: () => { } }].forEach(a => { const b = document.createElement('button'); b.className = 'btn sm ' + (a.cls || ''); b.textContent = a.label; b.onclick = () => { if (a.fn() !== false) m.remove(); }; row.appendChild(b); });
  m.onclick = e => { if (e.target === m) m.remove(); };
  document.body.appendChild(m);
}

// ---- dados salvos ----
// Guarda na memória (só desta conta, some ao sair) para as abas abrirem na hora; atualiza por trás.
const IC = new Map();
const fetchItems = kind => sb.from('eva_items').select('*').eq('kind', kind).eq('owner', me.id).order('updated_at', { ascending: false }).then(({ data }) => { if (data) IC.set(kind, data); return data || IC.get(kind) || []; });
async function listItems(kind) { if (IC.has(kind)) { fetchItems(kind); return IC.get(kind).map(x => ({ ...x })); } return fetchItems(kind); }
function prefetchItems() { ['sistema', 'campanha', 'ficha'].forEach(k => fetchItems(k).catch(() => { })); }
async function saveItem(it) {
  IC.delete(it.kind);
  const row = { kind: it.kind, name: it.name, data: it.data, updated_at: new Date().toISOString() };
  if (it.id) { await sb.from('eva_items').update(row).eq('id', it.id); return it; }
  const { data, error } = await sb.from('eva_items').insert(row).select().single(); if (error) { toast(error.message); return it; } return data;
}
async function delItem(id) { await sb.from('eva_items').delete().eq('id', id); IC.clear(); }
async function allSystems() { const mine = await listItems('sistema'); return window.__evaSystems = [...SISTEMAS.map(s => ({ ...s, pronto: true })), ...mine.map(m => ({ ...m.data, id: m.id, _row: m }))]; }

// ---------- Início ----------
function pInicio(el) {
  el.innerHTML = `<div class="page">
    <div class="hero"><div><h2>Olá, ${esc(me.username)}.</h2><p style="color:var(--parch2)">O que vamos jogar hoje?</p></div></div>
    <div class="grid tiles">
      <div class="card tile" data-g="mesa"><span class="tag chip">ao vivo</span><h3>🎲 Abrir uma mesa</h3><p>Crie uma sala, passe o código e jogue com os amigos.</p></div>
      <div class="card tile" data-g="mesa" data-j="1"><h3>🔑 Entrar com código</h3><p>Recebeu um código? Entre na mesa do seu mestre.</p></div>
      <div class="card tile" data-g="campanhas"><h3>📜 Nova campanha</h3><p>Dê uma ideia e a Eva monta a história com você.</p></div>
      <div class="card tile" data-g="fichas"><h3>🧠 Criar ficha</h3><p>Fichas em mapa mental, do seu jeito.</p></div>
      <div class="card tile" data-g="sistemas"><h3>⚙️ Criar sistema</h3><p>Monte suas regras. A Eva confere o equilíbrio.</p></div>
      <div class="card tile" id="tSug"><span class="tag chip" style="color:var(--teal);border-color:var(--teal)">Eva</span><h3>✨ Me surpreenda</h3><p>Uma ideia aleatória da Eva para a sua mesa.</p></div>
    </div></div>`;
  el.querySelectorAll('[data-g]').forEach(t => t.onclick = () => go(t.dataset.g, t.dataset.j ? 'join' : null));
  el.querySelector('#tSug').onclick = suggest;
}

// ---------- Sistemas ----------
async function pSistemas(el, edit) {
  if (edit) return sysEditor(el, edit);
  el.innerHTML = `<div class="page"><h2>Sistemas</h2><p class="lead">Use um sistema pronto ou crie o seu, do mais simples ao mais complexo.</p>
    <div class="row" style="margin-bottom:14px"><button class="btn" id="novo">+ Criar sistema</button></div><div class="grid tiles" id="lst"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div></div>`;
  el.querySelector('#novo').onclick = () => go('sistemas', SISTEMA_VAZIO());
  const my = navId; const all = await allSystems(); if (my !== navId) return;
  el.querySelector('#lst').innerHTML = all.map((s, i) => `<div class="card tile" data-i="${i}"><span class="tag chip">${s.pronto ? 'pronto' : 'seu'}</span><h3>${esc(s.name)}</h3><p style="color:var(--teal);font-size:14px">${esc(s.genre || '')}</p><p>${esc(s.desc || '')}</p></div>`).join('');
  el.querySelectorAll('[data-i]').forEach(t => t.onclick = () => { const s = all[t.dataset.i]; go('sistemas', s.pronto ? { ...JSON.parse(JSON.stringify(s)), pronto: false, id: 'novo', name: s.name + ' (minha versão)', _base: true } : s); });
}
function sysEditor(el, sys) {
  const row = sys._row; delete sys._row;
  el.innerHTML = `<div class="page"><div class="row" style="margin-bottom:12px"><button class="btn ghost sm" id="back">‹ Sistemas</button><div class="sp"></div><button class="btn" id="save">Salvar sistema</button></div>
    <div class="grid sys-ed"><div class="card" id="form"></div><div class="card report" style="position:sticky;top:10px"><h3 style="color:var(--teal);font-size:16px;margin-bottom:10px">EVA CONFERINDO</h3><div id="rep"></div></div></div></div>`;
  const F = el.querySelector('#form');
  const listEd = (key, cols, tpl) => `<div class="sec"><h3>${{ attrs: 'Atributos', recursos: 'Recursos (vida, mana...)', habilidades: 'Ataques e habilidades', pericias: 'Perícias' }[key]}<button class="btn sm ghost" data-add="${key}">+ adicionar</button></h3>
    <div class="lst">${(sys[key] || []).map((it, i) => `<div class="it" style="grid-template-columns:${cols}">${tpl(it, i)}<button class="x" data-del="${key}" data-i="${i}">×</button></div>`).join('')}</div></div>`;
  const inp = (k, i, f, v, ph = '', type = 'text') => `<input data-k="${k}" data-i="${i}" data-f="${f}" value="${esc(v)}" placeholder="${ph}" type="${type}">`;
  function render() {
    F.innerHTML = `<div class="sec"><h3>Básico</h3><div class="col">
      <label class="f">Nome<input data-top="name" value="${esc(sys.name)}"></label>
      <label class="f">Gênero e dado (aparece no card)<input data-top="genre" value="${esc(sys.genre)}"></label>
      <label class="f">Descrição curta<input data-top="desc" value="${esc(sys.desc)}"></label>
      <div class="row"><label class="f" style="flex:1">Dado principal<input data-top="dice" value="${esc(sys.dice)}" placeholder="1d20"></label>
      <label class="f" style="flex:1">Como vence<select data-top="resolve"><option value="maior">Tirar igual ou maior que o alvo</option><option value="menor">Tirar igual ou menor que o atributo</option><option value="faixas">Faixas de resultado</option></select></label>
      <label class="f" style="width:90px">Alvo<input data-top="alvo" type="number" value="${sys.alvo}"></label></div>
      <label class="f">Fórmula do bônus do atributo (v = valor)<input data-top="mod" value="${esc(sys.mod)}" placeholder="floor((v-10)/2) ou v ou 0"></label>
      <label class="f">Vida de um inimigo comum<input data-top="inimigoVida" type="number" value="${sys.inimigoVida}"></label></div></div>
      ${listEd('attrs', '2fr 1fr 1fr 1fr auto', (a, i) => inp('attrs', i, 'name', a.name, 'nome') + inp('attrs', i, 'min', a.min, 'mín', 'number') + inp('attrs', i, 'max', a.max, 'máx', 'number') + inp('attrs', i, 'def', a.def, 'inicial', 'number'))}
      ${listEd('recursos', '2fr 1fr 2fr auto', (a, i) => inp('recursos', i, 'name', a.name, 'nome') + inp('recursos', i, 'base', a.base, 'base', 'number') + inp('recursos', i, 'por', a.por, '+ atributo (opcional)'))}
      ${listEd('habilidades', '2fr 1fr 1fr auto', (a, i) => inp('habilidades', i, 'name', a.name, 'nome') + inp('habilidades', i, 'custo', a.custo, 'custo', 'number') + inp('habilidades', i, 'dano', a.dano, 'dano ex 2d6'))}
      ${listEd('pericias', '1fr auto', (a, i) => `<input data-pk="${i}" value="${esc(a)}">`)}
      <div class="sec"><h3>Regras especiais</h3><textarea data-top="regras" placeholder="Crítico, falha, vantagem, magia...">${esc(sys.regras)}</textarea></div>`;
    F.querySelector('[data-top="resolve"]').value = sys.resolve;
    report();
  }
  const report = () => { el.querySelector('#rep').innerHTML = analisar(sys).map(w => `<div class="w ${w.lvl}"><b>${esc(w.t)}</b><br>${esc(w.x)}</div>`).join(''); };
  let rt;
  F.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.top) sys[t.dataset.top] = t.type === 'number' ? +t.value : t.value;
    else if (t.dataset.k) { const v = t.type === 'number' ? +t.value : t.value; sys[t.dataset.k][t.dataset.i][t.dataset.f] = v; }
    else if (t.dataset.pk != null) sys.pericias[t.dataset.pk] = t.value;
    clearTimeout(rt); rt = setTimeout(report, 350);
  });
  F.addEventListener('change', e => { if (e.target.tagName === 'SELECT') { sys.resolve = e.target.value; report(); } });
  F.addEventListener('click', e => {
    const a = e.target.dataset.add, d = e.target.dataset.del;
    if (a) { sys[a] = sys[a] || []; sys[a].push({ attrs: { name: 'Novo', min: 1, max: 10, def: 3 }, recursos: { name: 'Recurso', base: 5, por: '' }, habilidades: { name: 'Habilidade', custo: 1, dano: '1d6' }, pericias: 'Nova perícia' }[a]); render(); }
    if (d) { sys[d].splice(+e.target.dataset.i, 1); render(); }
  });
  el.querySelector('#back').onclick = () => go('sistemas');
  el.querySelector('#save').onclick = async () => {
    const r = await saveItem({ id: row?.id || (sys.id && sys.id !== 'novo' && !String(sys.id).match(/^(fantasia|horror|paranormal|simples)$/) ? sys.id : null), kind: 'sistema', name: sys.name, data: sys });
    if (r?.id) { sys.id = r.id; toast('Sistema salvo'); }
  };
  render();
}

// ---------- Campanhas ----------
async function pCampanhas(el, edit) {
  if (edit) return campEditor(el, edit);
  el.innerHTML = `<div class="page"><h2>Campanhas</h2><p class="lead">Escreva uma ideia, mesmo pequena. A Eva cria título, vilão, lugares, personagens, atos, reviravolta e final.</p>
    <div class="card" style="margin-bottom:16px"><label class="f">Sua ideia<textarea id="idea" placeholder="ex: um grupo de mercenários precisa proteger uma criança que enxerga o futuro"></textarea></label>
    <div class="row" style="margin-top:10px;flex-wrap:wrap"><button class="btn teal" id="gen">✨ Eva, cria a campanha</button><button class="btn ghost" id="blank">Começar em branco</button></div></div>
    <h3 style="color:var(--amber2);font-size:16px;margin-bottom:10px">Suas campanhas</h3><div class="grid tiles" id="lst"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div></div>`;
  el.querySelector('#gen').onclick = () => { const c = Gen.campanha(el.querySelector('#idea').value); go('campanhas', { name: c.titulo, data: { texto: c.texto, objetivo: c.ideia, notas: '' } }); };
  el.querySelector('#blank').onclick = () => go('campanhas', { name: 'Nova campanha', data: { texto: '', objetivo: '', notas: '' } });
  const myc = navId; const l = await listItems('campanha'); if (myc !== navId) return;
  el.querySelector('#lst').innerHTML = l.length ? l.map((c, i) => `<div class="card tile" data-i="${i}"><h3>${esc(c.name)}</h3><p>${esc((c.data.texto || '').slice(0, 120))}...</p></div>`).join('') : '<div class="empty">Nenhuma campanha ainda.</div>';
  el.querySelectorAll('[data-i]').forEach(t => t.onclick = () => go('campanhas', l[t.dataset.i]));
}
function campEditor(el, c) {
  el.innerHTML = `<div class="page"><div class="row" style="margin-bottom:12px;flex-wrap:wrap"><button class="btn ghost sm" id="back">‹ Campanhas</button><div class="sp"></div><button class="btn ghost sm" id="del">Apagar</button><button class="btn" id="save">Salvar</button></div>
    <div class="grid sys-ed"><div class="card col">
      <label class="f">Título<input id="cn" value="${esc(c.name)}"></label>
      <label class="f">Objetivo da campanha (a Eva usa para avisar se a história fugir dele)<input id="co" value="${esc(c.data.objetivo || '')}"></label>
      <label class="f">História<textarea id="ct" style="min-height:320px">${esc(c.data.texto || '')}</textarea></label>
      <label class="f">Anotações das sessões<textarea id="cnotes" style="min-height:140px">${esc(c.data.notas || '')}</textarea></label></div>
      <div class="card col"><h3 style="color:var(--teal);font-size:16px">EVA AJUDA</h3>
        ${[['rev', '🌀 Sugerir reviravolta'], ['fim', '🏁 Sugerir final'], ['npc', '🧑 Criar NPC'], ['item', '🗡 Criar item'], ['gan', '🪝 Gancho de sessão'], ['rumo', '🧭 A história está no rumo?']].map(([k, l]) => `<button class="btn ghost" data-e="${k}" style="justify-content:flex-start">${l}</button>`).join('')}
      </div></div></div>`;
  const ctxOf = () => ({});
  const addTxt = (title, t) => modal(title, t, [{ label: 'Colar na história', cls: 'teal', fn: () => { const a = el.querySelector('#ct'); a.value += `\n\n[${title}] ${t}`; } }]);
  el.querySelectorAll('[data-e]').forEach(b => b.onclick = () => {
    const k = b.dataset.e;
    if (k === 'rev') { Eva.say(null, { key: 'reviravolta' }); addTxt('Reviravolta', Gen.reviravolta(ctxOf())); }
    if (k === 'fim') addTxt('Final', Gen.final(ctxOf()));
    if (k === 'npc') addTxt('NPC', Gen.npc()); if (k === 'item') addTxt('Item', Gen.item()); if (k === 'gan') addTxt('Gancho', Gen.gancho());
    if (k === 'rumo') {
      const r = (await_rumo(el.querySelector('#co').value, el.querySelector('#cnotes').value));
      if (r === null) Eva.say('Escreva o objetivo e algumas anotações das sessões, que eu comparo os dois.');
      else if (r < .15) Eva.say('As últimas sessões estão bem longe do objetivo. Que tal uma reviravolta para puxar o grupo de volta?', { actions: [{ label: 'Ver ideia', cls: 'teal', fn: () => addTxt('Reviravolta', Gen.reviravolta()) }] });
      else Eva.say('A história está no rumo. Pode seguir assim!');
    }
  });
  el.querySelector('#back').onclick = () => go('campanhas');
  el.querySelector('#del').onclick = async () => { if (c.id && confirm('Apagar esta campanha?')) { await delItem(c.id); go('campanhas'); } };
  el.querySelector('#save').onclick = async () => { c.name = el.querySelector('#cn').value; c.data = { texto: el.querySelector('#ct').value, objetivo: el.querySelector('#co').value, notas: el.querySelector('#cnotes').value }; const r = await saveItem({ ...c, kind: 'campanha' }); c.id = r.id; toast('Campanha salva'); };
}
import { rumo as await_rumo } from './eva.js';

// ---------- Fichas ----------
async function pFichas(el, edit) {
  if (edit) return sheetEditor(el, edit);
  el.innerHTML = `<div class="page"><h2>Fichas</h2><p class="lead">Cada ficha é um mapa mental. Organize vida, itens e tudo mais do seu jeito.</p>
    <div class="card row" style="margin-bottom:16px;flex-wrap:wrap"><input id="nn" placeholder="Nome do personagem" style="max-width:260px"><select id="ns" style="max-width:260px"></select><button class="btn" id="mk">+ Criar ficha</button></div>
    <div class="grid tiles" id="lst"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div></div>`;
  const myf = navId; const sys = await allSystems(); if (myf !== navId) return;
  el.querySelector('#ns').innerHTML = `<option value="">Sem sistema (livre)</option>` + sys.map((s, i) => `<option value="${i}">${esc(s.name)}</option>`).join('');
  el.querySelector('#mk').onclick = () => { const n = el.querySelector('#nn').value.trim() || 'Novo personagem'; const s = sys[el.querySelector('#ns').value]; go('fichas', { name: n, data: sheetFromSystem(s, n) }); };
  const l = await listItems('ficha'); if (myf !== navId) return;
  el.querySelector('#lst').innerHTML = l.length ? l.map((c, i) => `<div class="card tile" data-i="${i}"><h3>${esc(c.name)}</h3><p>${(c.data.nodes || []).length} blocos</p></div>`).join('') : '<div class="empty">Nenhuma ficha ainda.</div>';
  el.querySelectorAll('[data-i]').forEach(t => t.onclick = () => go('fichas', l[t.dataset.i]));
}
function sheetEditor(el, it) {
  el.innerHTML = `<div style="position:absolute;inset:0;display:flex;flex-direction:column"><div class="row" style="padding:8px 12px;border-bottom:1px solid var(--line);background:#130f0b"><button class="btn ghost sm" id="back">‹ Fichas</button><b style="font-family:var(--fT)" id="nm">${esc(it.name)}</b><div class="sp"></div><span class="chip" id="st">salvo</span><button class="btn ghost sm" id="del">Apagar</button></div><div style="flex:1;position:relative" id="mmroot"></div></div>`;
  let t, pend = false, saving = null;
  const st = txt => { const e = el.querySelector('#st'); if (e) e.textContent = txt; };
  const save = async () => {
    pend = false; clearTimeout(t);
    const c = (it.data.nodes || []).find(n => n.type === 'center'); if (c && c.t.trim()) { it.name = c.t.trim(); const b = el.querySelector('#nm'); if (b) b.textContent = it.name; }
    st('salvando...'); saving = saveItem({ ...it, kind: 'ficha' }); const r = await saving; saving = null; if (r?.id) it.id = r.id; st(pend ? 'editando...' : 'salvo');
  };
  if (!it.data.roll || !it.data.sysName) { const c = (it.data.nodes || []).find(n => n.type === 'center'); const sy = (window.__evaSystems || SISTEMAS).find(x => x.name === (it.data.sysName || c?.v)); if (sy) { it.data.sysName = sy.name; it.data.roll = it.data.roll || { dice: sy.dice || '1d20', mod: sy.mod || 'v' }; } }
  mountSheet(el.querySelector('#mmroot'), it.data, () => { pend = true; st('editando...'); clearTimeout(t); t = setTimeout(save, 1200); });
  if (!it.id) save();
  const flush = () => { if (pend) save(); };
  addEventListener('beforeunload', flush); (window.__pageCleanup = window.__pageCleanup || []).push(() => { removeEventListener('beforeunload', flush); flush(); });
  el.querySelector('#back').onclick = () => go('fichas');
  el.querySelector('#del').onclick = async () => { if (it.id && confirm('Apagar esta ficha?')) { await delItem(it.id); go('fichas'); } };
}

// ---------- Mesa ----------
async function pMesa(el, arg) {
  if (arg && arg.code) return openRoom(el, arg);
  el.innerHTML = `<div class="page"><h2>Mesa virtual</h2><p class="lead">Crie uma sala e passe o código para os jogadores, por WhatsApp ou onde quiser. Só quem está na mesma sala se vê.</p>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">
      <div class="card col"><h3 style="color:var(--amber2)">Criar sala (mestre)</h3><label class="f">Nome da mesa<input id="rn" placeholder="A Taverna do Corvo"></label><label class="f">Sistema<select id="rs"></select></label><button class="btn" id="rc">Criar sala</button></div>
      <div class="card col"><h3 style="color:var(--amber2)">Entrar com código</h3><label class="f">Código da sala<input id="jc" maxlength="12" placeholder="K7Q2PX" style="font-family:var(--fM);letter-spacing:.3em;text-transform:uppercase;font-size:22px"></label><div class="err" id="je"></div><button class="btn teal" id="jb">Entrar na mesa</button></div>
    </div>
    <h3 style="color:var(--amber2);font-size:16px;margin:20px 0 10px">Suas mesas</h3><div class="grid tiles" id="lst"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div></div>`;
  const mym = navId;
  if (arg === 'join') el.querySelector('#jc').focus();
  el.querySelector('#rc').onclick = async () => {
    const name = el.querySelector('#rn').value.trim() || 'Mesa de ' + me.username;
    const { data, error } = await sb.rpc('eva_create_room', { p_name: name, p_system: el.querySelector('#rs').value });
    if (error) return toast(error.message);
    joinCode(data);
  };
  const joinCode = async code => {
    code = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    el.querySelector('#je').textContent = '';
    if (code.length < 4) return el.querySelector('#je').textContent = 'Digite o código da sala (6 letras e números).';
    const { data, error } = await sb.rpc('eva_join_room', { p_code: code });
    if (error || !data) return el.querySelector('#je').textContent = !error || /encontrada/.test(error.message) ? 'Sala não encontrada. Confira o código.' : error.message;
    const { data: room } = await sb.from('eva_rooms').select('*').eq('code', data.code || code).single();
    if (!room) return el.querySelector('#je').textContent = 'Não consegui abrir essa sala. Tente de novo.';
    if (room.state?.community) return go('comunidade', { code: room.code });
    go('mesa', room);
  };
  el.querySelector('#jb').onclick = () => joinCode(el.querySelector('#jc').value);
  el.querySelector('#jc').onkeydown = e => { if (e.key === 'Enter') joinCode(e.target.value); };
  const sys = await allSystems(); if (mym !== navId) return;
  el.querySelector('#rs').innerHTML = sys.map((s, i) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  const { data: rooms } = await sb.from('eva_rooms').select('code,name,owner,updated_at,com:state->community,cod:state->codigo').order('updated_at', { ascending: false }).limit(40);
  if (rooms) rooms.splice(0, rooms.length, ...rooms.filter(r => !r.com && !r.cod));
  if (mym !== navId) return;
  el.querySelector('#lst').innerHTML = rooms?.length ? rooms.map(r => `<div class="card tile" data-c="${r.code}"><span class="tag chip mono">${r.code}</span><h3>${esc(r.name)}</h3><p>${r.owner === me.id ? 'Você é o mestre' : 'Jogador'}</p></div>`).join('') : '<div class="empty">Nenhuma mesa ainda.</div>';
  el.querySelectorAll('[data-c]').forEach(t => t.onclick = () => joinCode(t.dataset.c));
}
async function openRoom(el, room) {
  const myr = navId; const all = await allSystems(); if (myr !== navId) return;
  const sys = all.find(s => String(s.id) === String(room.system_id));
  el.innerHTML = '';
  mountTable(el, { sb, me, room, sys, onLeave: () => go('mesa') });
}

// ---------- começo ----------
addEventListener('load', loader);

// efeito 3D nos cartões (inclina seguindo o mouse)
if (matchMedia('(hover:hover)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.addEventListener('pointermove', e => {
    const t = e.target.closest?.('.tile'); document.querySelectorAll('.tile.tilt').forEach(x => { if (x !== t) { x.classList.remove('tilt'); x.style.transform = ''; } });
    if (!t) return; const r = t.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
    t.classList.add('tilt'); t.style.transform = `perspective(700px) rotateX(${(-py * 9).toFixed(2)}deg) rotateY(${(px * 11).toFixed(2)}deg) translateY(-3px)`;
    t.style.setProperty('--gx', (px + .5) * 100 + '%'); t.style.setProperty('--gy', (py + .5) * 100 + '%');
  });
}

// Atualização automática: quem estiver com uma versão antiga aberta recebe a nova sozinho
// (se estiver numa chamada, aparece um botão para atualizar quando quiser, sem derrubar a call).
let verT = null;
function checaVersao() {
  if (verT) return;
  const ver = async () => {
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); const j = await r.json();
      if (!j.v || j.v === APP_V) return;
      const jaTentou = sessionStorage.getItem('evaRecarregou') === j.v;
      if (window.__evaVoz?.vr || jaTentou) {
        if (document.getElementById('evaUpd')) return;
        const b = document.createElement('div'); b.id = 'evaUpd'; b.innerHTML = '✨ Tem versão nova do EVA RPG <button>Atualizar</button>';
        b.querySelector('button').onclick = () => location.reload(); document.body.appendChild(b);
      } else { sessionStorage.setItem('evaRecarregou', j.v); toast('✨ Atualizando o EVA RPG para a versão nova…'); setTimeout(() => location.reload(), 2500); clearInterval(verT); }
    } catch { }
  };
  window.__evaChecaVersao = ver;
  verT = setInterval(ver, 45000); document.addEventListener('visibilitychange', () => { if (!document.hidden) ver(); });
  window.addEventListener('online', ver); window.addEventListener('focus', ver); setTimeout(ver, 5000);
}
