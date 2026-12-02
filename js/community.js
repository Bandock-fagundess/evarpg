// Comunidades estilo Discord: servidores (com código de convite), canais, mensagens ao vivo, membros online
import { rollDice } from './eva.js';
import { esc } from './sheet.js';
import { toast } from './table.js';
import { VoiceRoom } from './voice.js';

const ICONS = ['🐉', '🗡️', '🏰', '🔮', '🎲', '🧙', '🌙', '🔥', '🌲', '👑', '💀', '⚔️'];
const COLORS = ['#7c5cff', '#e0533d', '#1fa37a', '#d49a2a', '#2f86d6', '#c2409a', '#5b8c2a', '#8a5a2b'];
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const av = n => `<span class="cav" style="--h:${hue(n)}">${esc((n || '?').slice(0, 1).toUpperCase())}</span>`;
const hhmm = d => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const day = d => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
function fmt(t, me) {
  let h = esc(t);
  h = h.replace(/(https?:\/\/[^\s<]+\.(?:png|jpe?g|gif|webp))(?=\s|$)/gi, '<img class="cimg" src="$1" loading="lazy">');
  h = h.replace(/(^|\s)(https?:\/\/[^\s<]+)/g, (m, a, u) => u.match(/\.(png|jpe?g|gif|webp)$/i) ? m : `${a}<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|\s)_([^_]+)_/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
  h = h.replace(/@(\w+)/g, (m, u) => `<span class="cment${u === me ? ' me' : ''}">@${u}</span>`);
  return h;
}

// A chamada de voz vive fora da página: trocar de aba no site (ou de comunidade) não derruba.
// Só sai quando a pessoa clica em sair, faz logout, fecha/recarrega a página ou perde a conexão.
const G = window.__evaVoz = window.__evaVoz || { vr: null, chan: null, code: null, cname: '', vname: '', ui: null, go: null, lw: {}, dom: null };
const fmtT = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
// lista de quem está em cada canal de voz: presença própria, independente da aba em que a pessoa está
function listaOn(code, cb) {
  let L = G.lw[code];
  if (!L) {
    L = G.lw[code] = { ch: G.sb.channel('eva-vozl-' + code, { config: { presence: { key: G.meId } } }), cbs: new Set(), quem: {} };
    L.ch.on('presence', { event: 'sync' }, () => { L.quem = {}; Object.values(L.ch.presenceState()).flat().forEach(p => { if (p.voz) (L.quem[p.voz] = L.quem[p.voz] || {})[p.id] = p; }); L.cbs.forEach(f => f()); })
      .subscribe(st => { if (st === 'SUBSCRIBED') { L.ok = true; L.sent = null; vozTrack(true); } else if (st === 'CLOSED' || st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { L.ok = false; } });
  }
  if (cb) L.cbs.add(cb); return L;
}
function listaOff(code, cb) { const L = G.lw[code]; if (!L) return; if (cb) L.cbs.delete(cb); if (!L.cbs.size && G.code !== code) { G.sb.removeChannel(L.ch); delete G.lw[code]; } }
// só manda quando muda (mandar demais faz o servidor fechar o canal)
function vozTrack(force) {
  clearTimeout(G.trT); G.trT = setTimeout(() => {
    const L = G.code && G.lw[G.code]; if (!L?.ok || !G.vr) return;
    const p = { id: G.meId, u: G.meU, voz: G.chan, mic: !G.vr.muted && !!G.vr.mic }, k = JSON.stringify(p);
    if (!force && L.sent === k) return; L.sent = k; L.ch.track(p).catch(() => { L.sent = null; });
  }, 250);
}
function vozAudio() {
  const vr = G.vr, live = new Set();
  if (vr) vr.peers.forEach((P, id) => { live.add(id); let a = document.querySelector(`audio.vzA[data-u="${id}"]`); if (!a) { a = document.createElement('audio'); a.className = 'vzA'; a.dataset.u = id; a.autoplay = true; a.playsInline = true; document.body.appendChild(a); } if (a.srcObject !== P.stream) a.srcObject = P.stream; a.muted = vr.deaf; a.play?.().catch(() => { }); });
  document.querySelectorAll('audio.vzA').forEach(a => { if (!live.has(a.dataset.u)) a.remove(); });
}
function vozChange(k) { vozAudio(); if (k !== 'speak') vozTrack(); if (G.ui) G.ui(k); else if (k !== 'speak') vozBar(); else vozBarSpeak(); }
export function vozSair() {
  const code = G.code, L = code && G.lw[code];
  if (L) { try { L.ch.untrack(); } catch { } L.sent = null; }
  if (G.vr) { try { G.vr.leave(); } catch { } }
  clearInterval(G.dom?.tick); G.dom?.remove();
  Object.assign(G, { vr: null, chan: null, code: null, dom: null });
  if (L && !L.cbs.size) listaOff(code);
  vozAudio(); vozBar();
}
function vozBarSpeak() {
  const b = document.getElementById('vozBar'); if (!b || !G.vr) return;
  b.querySelectorAll('[data-u]').forEach(x => x.classList.toggle('spk', G.vr.speaking.has(x.dataset.u)));
}
function vozBar() {
  let b = document.getElementById('vozBar');
  if (!G.vr || G.ui) { b?.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'vozBar'; document.body.appendChild(b); }
  const ps = [{ u: 'me', n: G.meU }, ...[...G.vr.peers].map(([id, P]) => ({ u: id, n: P.name }))];
  const mud = G.vr.muted || !G.vr.mic;
  b.innerHTML = `<button class="vbi" data-a="ver" title="Voltar para a chamada"><span class="vbd"></span><span class="vbt"><b>Na chamada · ${esc(G.vname)}</b><small>${esc(G.cname)} · ${ps.length} ${ps.length > 1 ? 'pessoas' : 'pessoa'}</small></span>
      <span class="vbav">${ps.slice(0, 4).map(p => `<span data-u="${p.u}">${av(p.n)}</span>`).join('')}${ps.length > 4 ? `<em>+${ps.length - 4}</em>` : ''}</span></button>
    <button data-a="mic" class="${mud ? 'off' : ''}" title="${mud ? 'Ligar microfone' : 'Mutar'}">${mud ? '🔇' : '🎤'}</button>
    <button data-a="deaf" class="${G.vr.deaf ? 'off' : ''}" title="${G.vr.deaf ? 'Ligar som' : 'Tirar som'}">${G.vr.deaf ? '🔕' : '🎧'}</button>
    <button data-a="sair" class="vbo" title="Sair da chamada">📞</button>`;
  b.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (!a || !G.vr) return;
    if (a === 'mic') { G.vr.setMute(!G.vr.muted); vozTrack(); } if (a === 'deaf') { G.vr.setDeaf(!G.vr.deaf); vozAudio(); }
    if (a === 'ver') G.go?.('comunidade', { code: G.code, voz: true }); if (a === 'sair') vozSair(); vozBar(); };
  vozBarSpeak();
}
window.addEventListener('pagehide', () => { try { G.vr?.leave(); } catch { } });

export async function pComunidade(el, { sb, me, arg, go }) {
  if (go) G.go = go; G.sb = sb; G.meId = me.id; G.meU = me.username;
  const nav = window.__navId = (window.__navId || 0) + 1;
  el.innerHTML = `<div class="page compage"><div class="cwrap">
    <nav class="crail" id="cRail"></nav>
    <aside class="cside" id="cSide"></aside>
    <section class="cmain" id="cMain"></section>
    <aside class="cmem" id="cMem"></aside></div></div>`;
  const $ = s => el.querySelector(s);
  let list = [], cur = null, chan = 'geral', msgs = [], rt = null, poll = null, typing = {}, online = {}, inVoz = {}, vr = null, vrChan = null, view = 'txt';
  const leaveVoz = () => { const had = !!G.vr; vozSair(); vr = null; vrChan = null; if (had) trackMe(); };
  // sair da página/da comunidade NÃO sai da chamada: só solta a tela e mostra a barrinha da chamada
  const onLista = () => cur && drawSide();
  const cleanup = () => { if (G.ui === uiVoz) G.ui = null; if (cur) listaOff(cur.code, onLista); vr = null; vrChan = null; G.dom?.remove(); if (rt) sb.removeChannel(rt); rt = null; clearInterval(poll); view = 'txt'; vozBar(); };
  const uiVoz = k => { if (k === 'speak') { drawSide(); markSpeak(); } else { drawSide(); drawCall(); } };
  const trackMe = () => (vozTrack(), rt?.track({ id: me.id, u: me.username, voz: vrChan || null, mic: vr ? !vr.muted : false }));
  (window.__pageCleanup = window.__pageCleanup || []).push(cleanup);

  async function loadList() {
    const { data } = await sb.from('eva_rooms').select('code,name,owner,com:state->community').order('updated_at', { ascending: false }).limit(60);
    list = (data || []).filter(r => r.com);
    drawRail();
  }
  function drawRail() {
    $('#cRail').innerHTML = list.map(r => `<button class="cico${cur?.code === r.code ? ' on' : ''}" data-c="${r.code}" title="${esc(r.name)}" style="--c:${r.com.cor || '#7c5cff'}">${esc(r.com.icone || r.name.slice(0, 1))}</button>`).join('')
      + `<div class="csep"></div><button class="cico add" id="cNew" title="Criar comunidade">＋</button><button class="cico add" id="cJoin" title="Entrar com convite">🔗</button>`;
    $('#cRail').querySelectorAll('[data-c]').forEach(b => b.onclick = () => open(b.dataset.c));
    $('#cNew').onclick = createDlg; $('#cJoin').onclick = joinDlg;
  }
  function home() {
    cleanup(); cur = null; drawRail();
    $('#cSide').innerHTML = `<div class="chead"><b>Comunidades</b></div><div class="cempty">Suas comunidades aparecem na barra ao lado.</div>`;
    $('#cMem').innerHTML = '';
    $('#cMain').innerHTML = `<div class="chero"><div class="chero3d">🐉</div><h2>Sua guilda, seu servidor</h2><p>Crie uma comunidade para o seu grupo de RPG, com canais de texto e de voz, câmera, transmissão de tela e rolagens de dados. Pública, qualquer um entra. Privada, só com convite.</p>
      <div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap"><button class="btn" id="hNew">＋ Criar comunidade</button><button class="btn teal" id="hJoin">🔗 Entrar com convite</button></div><b class="figh" style="margin-top:22px;display:block">🌍 Comunidades públicas</b><div class="cpubs" id="hPub"><div class="cempty">Carregando...</div></div></div>`;
    publicList($('#hPub'));
    $('#hNew').onclick = createDlg; $('#hJoin').onclick = joinDlg;
  }
  function dlg(html, ok) {
    const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="card cdlg">${html}<div class="row" style="margin-top:14px;justify-content:flex-end;gap:8px"><button class="btn sm ghost" data-x>Cancelar</button><button class="btn sm" data-ok>Confirmar</button></div></div>`;
    document.body.appendChild(m); const close = () => m.remove();
    m.querySelector('[data-x]').onclick = close; m.onclick = e => { if (e.target === m) close(); };
    m.querySelector('[data-ok]').onclick = async () => { if (await ok(m) !== false) close(); };
    const f = m.querySelector('input'); f && setTimeout(() => f.focus(), 50);
    m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') m.querySelector('[data-ok]').click(); if (e.key === 'Escape') close(); });
    return m;
  }
  function createDlg() {
    let ic = ICONS[0], co = COLORS[0];
    const m = dlg(`<h3>Criar comunidade</h3><label class="f">Nome<input id="dN" placeholder="Guilda do Corvo" maxlength="40"></label>
      <b class="figh">Ícone</b><div class="figseg" id="dI">${ICONS.map((x, i) => `<button class="${i ? '' : 'on'}" data-v="${x}">${x}</button>`).join('')}</div>
      <b class="figh">Cor</b><div class="figsw" id="dC">${COLORS.map((x, i) => `<button class="${i ? '' : 'on'}" data-v="${x}" style="background:${x}"></button>`).join('')}</div>
      <label class="f" style="margin-top:10px">Descrição<input id="dD" placeholder="Mesa de sexta, Ordem Paranormal" maxlength="120"></label>
      <b class="figh">Quem pode entrar</b><div class="figseg" id="dP"><button class="on" data-v="1">🌍 Pública: qualquer um entra, sem código</button><button data-v="0">🔒 Privada: só com convite</button></div>`, async m => {
      const name = m.querySelector('#dN').value.trim(); if (!name) { toast('Dê um nome para a comunidade'); return false; }
      const { data: code, error } = await sb.rpc('eva_create_room', { p_name: name, p_system: null });
      if (error) { toast(error.message); return false; }
      const com = { icone: ic, cor: co, publica: m.querySelector('#dP .on').dataset.v === '1', desc: m.querySelector('#dD').value.trim(), canais: [{ id: 'geral', n: 'geral', t: 'Conversa livre' }, { id: 'dados', n: 'rolagens', t: 'Role dados com /r 1d20' }, { id: 'sessoes', n: 'sessões', t: 'Marque a próxima sessão' }, { id: 'arte', n: 'artes-e-mapas', t: 'Imagens e mapas' }], voz: [{ id: 'taverna', n: 'Taverna' }, { id: 'sessao', n: 'Sessão de RPG' }], pessoas: { [me.id]: me.username } };
      await sb.from('eva_rooms').update({ state: { community: com } }).eq('code', code);
      await loadList(); open(code);
    });
    m.querySelectorAll('#dI button').forEach(b => b.onclick = () => { ic = b.dataset.v; m.querySelectorAll('#dI button').forEach(x => x.classList.toggle('on', x === b)); });
    m.querySelectorAll('#dP button').forEach(b => b.onclick = () => m.querySelectorAll('#dP button').forEach(x => x.classList.toggle('on', x === b)));
    m.querySelectorAll('#dC button').forEach(b => b.onclick = () => { co = b.dataset.v; m.querySelectorAll('#dC button').forEach(x => x.classList.toggle('on', x === b)); });
  }
  async function joinCode(code) {
    code = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) { toast('Código inválido'); return false; }
    const { data, error } = await sb.rpc('eva_join_room', { p_code: code });
    if (error || !data) { toast('Convite não encontrado. Confira o código.'); return false; }
    await loadList(); if (!list.find(r => r.code === code)) { toast('Esse código é de uma mesa, não de uma comunidade. Abra em Mesa.'); return; }
    open(code);
  }
  async function publicList(box) {
    const { data, error } = await sb.rpc('eva_public_communities');
    if (error) { box.innerHTML = '<div class="cempty">A lista de comunidades públicas ainda não foi ativada no servidor. Por enquanto, entre com o código de convite.</div>'; return; }
    const mine = new Set(list.map(r => r.code));
    box.innerHTML = data?.length ? data.map(c => `<button class="cpub" data-pc="${c.code}" style="--c:${c.cor || '#3b6fd8'}"><span class="cico">${esc(c.icone || c.name.slice(0, 1))}</span><div><b>${esc(c.name)}</b><small>${esc(c.descr || '')}</small><small>👥 ${c.membros} ${c.membros === 1 ? 'membro' : 'membros'}</small></div><i>${mine.has(c.code) ? 'Abrir' : 'Entrar'}</i></button>`).join('') : '<div class="cempty">Nenhuma comunidade pública ainda. Crie a primeira!</div>';
    box.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => { document.querySelector('.modal')?.remove(); mine.has(b.dataset.pc) ? open(b.dataset.pc) : joinCode(b.dataset.pc); });
  }
  function joinDlg() {
    const m = dlg(`<h3>Entrar numa comunidade</h3><b class="figh">🌍 Comunidades públicas · não precisa de código</b><div class="cpubs" id="dPub"><div class="cempty">Carregando...</div></div>
      <b class="figh" style="margin-top:12px">🔒 Tenho um convite <small style="font-weight:400;opacity:.7">(opcional)</small></b><label class="f">Código do convite<input id="dJ" maxlength="12" placeholder="K7Q2PX" style="font-family:var(--fM);letter-spacing:.3em;text-transform:uppercase;font-size:20px"></label>`, async m => {
      const v = m.querySelector('#dJ').value.trim(); if (!v) return true; return joinCode(v);
    });
    publicList(m.querySelector('#dPub'));
  }
  async function open(code) {
    cleanup();
    const { data: r } = await sb.from('eva_rooms').select('*').eq('code', code).single();
    if (!r || !r.state?.community) return toast('Não consegui abrir essa comunidade');
    cur = r; const C = r.state.community;
    listaOn(code, onLista);
    if (G.vr && G.code === code) { vr = G.vr; vrChan = G.chan; G.ui = uiVoz; vozBar(); if (arg?.voz) view = 'voz'; } C.canais = C.canais || [{ id: 'geral', n: 'geral' }]; C.voz = C.voz || [{ id: 'taverna', n: 'Taverna' }, { id: 'sessao', n: 'Sessão de RPG' }];
    if (!C.pessoas?.[me.id]) { C.pessoas = Object.assign({}, C.pessoas, { [me.id]: me.username }); save(); }
    chan = C.canais.find(c => c.id === chan) ? chan : C.canais[0].id;
    drawRail(); drawSide(); drawMain(); drawMem();
    if (view === 'voz' && vr) drawCall(true);
    await loadMsgs();
    rt = sb.channel('eva-com-' + code, { config: { broadcast: { self: false }, presence: { key: me.id } } });
    rt.on('broadcast', { event: 'msg' }, ({ payload }) => { if (!msgs.find(x => x.id === payload.id)) { msgs.push(payload); if (payload.kind === 'c:' + chan) drawMsgs(true); else bump(payload.kind.slice(2)); } })
      .on('broadcast', { event: 'typing' }, ({ payload }) => { typing[payload.u] = { c: payload.c, t: Date.now() }; drawTyping(); })
      .on('broadcast', { event: 'meta' }, async () => { const { data } = await sb.from('eva_rooms').select('*').eq('code', code).single(); if (data) { cur = data; drawSide(); drawMem(); drawHead(); } })
      .on('presence', { event: 'sync' }, () => { online = {}; inVoz = {}; Object.values(rt.presenceState()).flat().forEach(p => { online[p.id] = p.u; if (p.voz) (inVoz[p.voz] = inVoz[p.voz] || []).push(p); }); drawMem(); drawSide(); })
      .subscribe(s => { if (s === 'SUBSCRIBED') trackMe(); });
    poll = setInterval(loadMsgs, 8000);
  }
  const save = (meta) => sb.from('eva_rooms').update({ state: cur.state, updated_at: new Date().toISOString() }).eq('code', cur.code).then(() => { if (meta) rt?.send({ type: 'broadcast', event: 'meta', payload: {} }); });
  const unread = {};
  function bump(c) { unread[c] = (unread[c] || 0) + 1; drawSide(); }
  function drawSide() {
    const C = cur.state.community; const own = cur.owner === me.id;
    $('#cSide').innerHTML = `<div class="chead" style="--c:${C.cor || '#7c5cff'}"><span class="cbig">${esc(C.icone || '')}</span><div><b>${esc(cur.name)}</b><small>${esc(C.desc || '')}</small></div></div>
      <button class="cinv" id="cInv">${C.publica ? '🌍 Pública' : '🔒 Privada'} · Convite: <b class="mono">${cur.code}</b><small>Clique para copiar o link</small></button>
      <div class="clab"><span>CANAIS DE TEXTO</span>${own ? '<button id="cAddCh" title="Criar canal">＋</button>' : ''}</div>
      ${C.canais.map(c => `<button class="cch${c.id === chan && view === 'txt' ? ' on' : ''}" data-ch="${c.id}"><span class="hash">#</span>${esc(c.n)}${unread[c.id] ? `<i class="cbadge">${unread[c.id]}</i>` : ''}${own && c.id !== 'geral' ? `<span class="cdel" data-del="${c.id}" title="Apagar canal">✕</span>` : ''}</button>`).join('')}
      <div class="clab"><span>CANAIS DE VOZ</span>${own ? '<button id="cAddV" title="Criar canal de voz">＋</button>' : ''}</div>
      ${(C.voz || []).map(v => `<button class="cch vz${view === 'voz' && vrChan === v.id ? ' on' : ''}" data-vz="${v.id}"><span class="hash">🔊</span>${esc(v.n)}${own && !['taverna'].includes(v.id) ? `<span class="cdel" data-delv="${v.id}" title="Apagar">✕</span>` : ''}</button>
        ${Object.values(G.lw[cur.code]?.quem[v.id] || {}).map(p => `<div class="cvu${vr?.speaking.has(p.id === me.id ? 'me' : p.id) ? ' spk' : ''}">${av(p.u)}<span>${esc(p.u)}</span>${p.mic === false ? '<i>🔇</i>' : ''}</div>`).join('')}`).join('')}
      ${vr ? `<div class="cvbar"><div><b>🟢 Voz conectada</b><small>${esc((C.voz.find(v => v.id === vrChan) || {}).n || '')} · ${esc(cur.name)}</small></div><button id="vbMic" title="Microfone">${vr.muted || !vr.mic ? '🔇' : '🎤'}</button><button id="vbOff" class="red" title="Desligar">📞</button></div>` : ''}
      <div class="cme">${av(me.username)}<div><b>${esc(me.username)}</b><small>🟢 online</small></div>${own ? '<button id="cEdit" title="Editar comunidade">⚙️</button>' : ''}</div>`;
    $('#cSide').querySelectorAll('[data-vz]').forEach(b => b.onclick = e => {
      if (e.target.dataset.delv) { if (confirm('Apagar este canal de voz?')) { C.voz = C.voz.filter(v => v.id !== e.target.dataset.delv); save(1); drawSide(); } return; }
      joinVoz(b.dataset.vz);
    });
    $('#vbMic') && ($('#vbMic').onclick = () => { vr.setMute(!vr.muted); trackMe(); drawSide(); drawCall(); });
    $('#vbOff') && ($('#vbOff').onclick = () => { leaveVoz(); if (view === 'voz') { view = 'txt'; drawMain(); drawMsgs(); } drawSide(); });
    $('#cAddV') && ($('#cAddV').onclick = () => dlg(`<h3>Novo canal de voz</h3><label class="f">Nome<input id="dV" placeholder="Sala dos jogadores" maxlength="24"></label>`, m => {
      const n = m.querySelector('#dV').value.trim(); if (!n) return false; C.voz.push({ id: 'v' + Math.random().toString(36).slice(2, 8), n }); save(1); drawSide();
    }));
    $('#cInv').onclick = () => { const url = location.origin + location.pathname + '?convite=' + cur.code; navigator.clipboard?.writeText(url); toast('Link de convite copiado! Quem abrir entra direto. Código: ' + cur.code); };
    $('#cSide').querySelectorAll('[data-ch]').forEach(b => b.onclick = e => {
      if (e.target.dataset.del) { if (confirm('Apagar o canal #' + e.target.dataset.del + '? As mensagens somem da lista.')) { C.canais = C.canais.filter(c => c.id !== e.target.dataset.del); if (chan === e.target.dataset.del) chan = 'geral'; save(1); drawSide(); drawMain(); drawMsgs(); } return; }
      chan = b.dataset.ch; view = 'txt'; unread[chan] = 0; drawSide(); drawMain(); drawMsgs();
    });
    $('#cAddCh') && ($('#cAddCh').onclick = () => dlg(`<h3>Novo canal</h3><label class="f">Nome<input id="dCh" placeholder="off-topic" maxlength="24"></label><label class="f">Assunto<input id="dChT" placeholder="Sobre o que é" maxlength="80"></label>`, m => {
      const n = m.querySelector('#dCh').value.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9à-ú_-]/g, ''); if (!n) return false;
      const id = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 20) + '-' + Math.random().toString(36).slice(2, 5);
      C.canais.push({ id, n, t: m.querySelector('#dChT').value.trim() }); chan = id; save(1); drawSide(); drawMain(); drawMsgs();
    }));
    $('#cEdit') && ($('#cEdit').onclick = () => dlg(`<h3>Editar comunidade</h3><label class="f">Descrição<input id="dD" value="${esc(C.desc || '')}" maxlength="120"></label><b class="figh">Ícone</b><div class="figseg" id="dI">${ICONS.map(x => `<button class="${x === C.icone ? 'on' : ''}" data-v="${x}">${x}</button>`).join('')}</div><b class="figh">Quem pode entrar</b><div class="figseg" id="dP"><button class="${C.publica ? 'on' : ''}" data-v="1">🌍 Pública</button><button class="${C.publica ? '' : 'on'}" data-v="0">🔒 Só com convite</button></div>`, m => {
      C.desc = m.querySelector('#dD').value.trim(); C.publica = m.querySelector('#dP .on')?.dataset.v === '1'; const on = m.querySelector('#dI .on'); if (on) C.icone = on.dataset.v; save(1); drawSide(); loadList();
    }) && ['#dI', '#dP'].forEach(g => document.querySelectorAll('.cdlg ' + g + ' button').forEach(b => b.onclick = () => document.querySelectorAll('.cdlg ' + g + ' button').forEach(x => x.classList.toggle('on', x === b)))));
  }
  async function joinVoz(id) {
    if (vr && vrChan === id) { view = 'voz'; drawSide(); drawCall(true); return; }
    leaveVoz();
    vrChan = id; view = 'voz';
    vr = new VoiceRoom(sb, cur.code + '-' + id, me, vozChange);
    clearInterval(G.dom?.tick); G.dom?.remove(); G.dom = null; G.since = Date.now();
    Object.assign(G, { vr, chan: id, code: cur.code, cname: cur.name, vname: ((cur.state.community.voz || []).find(v => v.id === id) || {}).n || 'Voz', ui: uiVoz });
    drawSide(); drawCall(true);
    await vr.join(); trackMe(); drawSide(); drawCall();
    if (vr?.noMic) toast('Sem microfone: você entrou só para ouvir. Libere o microfone no navegador para falar.');
  }
  function markSpeak() { if (!vr) return; document.querySelectorAll('.vtile[data-u]').forEach(t => t.classList.toggle('spk', vr.speaking.has(t.dataset.u))); }
  function drawCall(full) {
    if (!vr || !cur) return;
    // áudio dos outros (toca mesmo fora da tela de chamada)
    const live = new Set();
    vr.peers.forEach((P, id) => { live.add(id); let a = document.querySelector(`audio.vzA[data-u="${id}"]`); if (!a) { a = document.createElement('audio'); a.className = 'vzA'; a.dataset.u = id; a.autoplay = true; a.playsInline = true; document.body.appendChild(a); } if (a.srcObject !== P.stream) a.srcObject = P.stream; a.muted = vr.deaf; a.play?.().catch(() => { }); });
    document.querySelectorAll('audio.vzA').forEach(a => { if (!live.has(a.dataset.u)) a.remove(); });
    if (view !== 'voz') return;
    const v = (cur.state.community.voz || []).find(x => x.id === vrChan) || {};
    const D = q => G.dom.querySelector(q);
    if (!G.dom || G.dom.vr !== vr) {
      G.dom?.remove();
      const d = document.createElement('div'); d.className = 'vcall'; d.vr = vr; G.dom = d;
      d.innerHTML = `<header class="vhead"><button class="vback" title="Ver canais">☰</button><span class="vhic">🔊</span><div class="vht"><b></b><small></small></div><span class="vchip" id="vNum"></span><span class="vchip vtime" id="vTime">0:00</span></header>
        <div class="vstage"><div class="vgrid" id="vGrid"></div><div class="vsozinho" id="vSo"><div>🎲</div><b>Só você por aqui</b><small>Quem entrar neste canal de voz aparece aqui na hora. Mande o convite da comunidade pra galera.</small></div></div>
        <div class="vctl"><button id="vMic"></button><button id="vDeaf"></button><button id="vCam"></button><button id="vScr"></button><span class="vsep"></span><button id="vOff" class="red" title="Sair da chamada">📞<small>Sair</small></button></div>`;
      D('.vback').onclick = () => G.dom?.closest('.cwrap')?.classList.toggle('emvoz');
      D('#vMic').onclick = () => { G.vr.setMute(!G.vr.muted); vozTrack(); trackMe(); };
      D('#vDeaf').onclick = () => { G.vr.setDeaf(!G.vr.deaf); vozAudio(); G.ui?.(); };
      D('#vCam').onclick = async () => { await G.vr.toggleCam(); if (G.vr.err) { toast(G.vr.err); G.vr.err = null; } };
      D('#vScr').onclick = async () => { await G.vr.toggleScreen(); if (G.vr.err) { toast(G.vr.err); G.vr.err = null; } };
      D('#vOff').onclick = () => { leaveVoz(); view = 'txt'; drawSide(); drawMain(); drawMsgs(); };
      d.tick = setInterval(() => { const t = d.querySelector('#vTime'); if (t) t.textContent = '⏱ ' + fmtT(Date.now() - (G.since || Date.now())); }, 1000);
    }
    el.querySelector('.cwrap')?.classList.add('emvoz');
    if (G.dom.parentNode !== $('#cMain')) { $('#cMain').replaceChildren(G.dom); G.dom.querySelectorAll('video').forEach(x => x.play?.().catch(() => { })); }
    D('.vht b').textContent = v.n || 'Voz'; D('.vht small').textContent = cur.name;
    const conn = [...vr.peers.values()].filter(P => (P.state || P.pc.connectionState) === 'connected').length;
    D('#vNum').textContent = `👥 ${vr.peers.size + 1} na chamada`;
    const on = (b, a, ic, t) => { const e = D(b); if (e) { e.classList.toggle('act', a); e.innerHTML = `${ic}<small>${t}</small>`; } };
    on('#vMic', vr.muted || !vr.mic, vr.muted || !vr.mic ? '🔇' : '🎤', vr.mic ? (vr.muted ? 'Mudo' : 'Microfone') : 'Sem microfone');
    on('#vDeaf', vr.deaf, vr.deaf ? '🔕' : '🎧', vr.deaf ? 'Sem som' : 'Som');
    on('#vCam', !!vr.cam, '📷', vr.cam ? 'Desligar câmera' : 'Câmera');
    on('#vScr', !!vr.scr, '🖥️', vr.scr ? 'Parar tela' : 'Tela');
    // tiles: um por pessoa + um por vídeo extra (tela)
    const want = [];
    const mine = vr.local.getVideoTracks().filter(t => t.readyState === 'live');
    want.push({ k: 'me', u: 'me', name: me.username + ' (você)', tracks: mine, muted: vr.muted || !vr.mic });
    vr.peers.forEach((P, id) => want.push({ k: id, u: id, name: P.name, tracks: P.stream.getVideoTracks().filter(t => t.readyState === 'live' && !t.muted), muted: P.muted, state: P.state, P }));
    const grid = D('#vGrid'); const keep = new Set();
    want.forEach(w => {
      const vids = w.tracks.length ? w.tracks : [null];
      vids.forEach((tr, i) => {
        const key = w.k + ':' + (tr ? tr.id : 'av'); keep.add(key);
        let t = grid.querySelector(`[data-key="${CSS.escape(key)}"]`);
        if (!t) {
          t = document.createElement('div'); t.className = 'vtile'; t.dataset.key = key; t.dataset.u = w.u;
          t.innerHTML = tr ? `<video autoplay playsinline muted></video>` : `<div class="vav">${av(w.name)}</div>`;
          t.insertAdjacentHTML('beforeend', `<div class="vname"></div>`);
          if (tr) { t.querySelector('video').srcObject = new MediaStream([tr]); t.ondblclick = () => t.querySelector('video').requestFullscreen?.(); }
          grid.appendChild(t);
        }
        const isScr = tr && ((w.k === 'me' && tr === vr.scr) || (w.P && (tr.id === w.P.scrId || (w.P.scr && !w.P.cam) || (w.P.scr && i === vids.length - 1 && vids.length > 1))));
        t.classList.toggle('scr', !!isScr);
        const late = w.P && w.state !== 'connected' && Date.now() - (w.P.t0 || 0) > 15000;
        t.classList.toggle('wait', !!(w.P && w.state !== 'connected'));
        t.querySelector('.vname').innerHTML = `${w.muted ? '<span class="vmut">🔇</span>' : ''}<span>${esc(w.name)}</span>${isScr ? '<em>🖥️ tela</em>' : ''}${w.P && w.state !== 'connected' ? `<i>${w.state === 'failed' || late ? 'não conectou: a internet de um de vocês pode estar bloqueando' : 'conectando…'}</i>` : ''}`;
      });
    });
    grid.querySelectorAll('.vtile').forEach(t => { if (!keep.has(t.dataset.key)) t.remove(); });
    const n = grid.children.length; grid.dataset.n = Math.min(9, n);
    grid.style.setProperty('--c', n <= 1 ? 1 : n <= 4 ? 2 : 3); G.dom.classList.toggle('solo', vr.peers.size === 0);
    markSpeak();
  }
  function drawHead() {
    const c = cur.state.community.canais.find(c => c.id === chan) || {};
    const h = $('#cHead'); if (h) h.innerHTML = `<span class="hash">#</span><b>${esc(c.n || chan)}</b><small>${esc(c.t || '')}</small>`;
  }
  function drawMain() {
    el.querySelector('.cwrap')?.classList.remove('emvoz');
    const c = cur.state.community.canais.find(c => c.id === chan) || {};
    $('#cMain').innerHTML = `<header class="ctop" id="cHead"></header><div class="cmsgs" id="cMsgs"></div><div class="ctyping" id="cTyp"></div>
      <form class="cbox" id="cForm"><button type="button" class="cplus" id="cDice" title="Rolar dados">🎲</button><input id="cIn" autocomplete="off" maxlength="1500" placeholder="Conversar em #${esc(c.n || chan)}  ·  /r 1d20+3 rola dados"><button type="button" class="cplus" id="cEmo" title="Emoji">😀</button><button class="btn sm">Enviar</button></form>
      <div class="cemo hidden" id="cEmoP">${'😀 😂 😍 😎 🤔 😱 😭 😡 👍 👎 🙏 🔥 ⚔️ 🛡️ 🏹 🔮 🎲 🐉 💀 👑 🍺 🗺️ 🧙 ✨'.split(' ').map(e => `<button type="button">${e}</button>`).join('')}</div>`;
    drawHead();
    const inp = $('#cIn'); let lastT = 0;
    inp.oninput = () => { if (Date.now() - lastT > 2500) { lastT = Date.now(); rt?.send({ type: 'broadcast', event: 'typing', payload: { u: me.username, c: chan } }); } };
    $('#cForm').onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; inp.value = ''; post(t); };
    $('#cDice').onclick = () => { inp.value = '/r 1d20'; inp.focus(); };
    $('#cEmo').onclick = () => $('#cEmoP').classList.toggle('hidden');
    $('#cEmoP').querySelectorAll('button').forEach(b => b.onclick = () => { inp.value += b.textContent; inp.focus(); $('#cEmoP').classList.add('hidden'); });
    setTimeout(() => inp.focus(), 50);
  }
  async function post(t) {
    let kind = 'c:' + chan, text = t;
    const m = t.match(/^\/(?:r|rolar)\s+(.+)/i);
    if (m) { const r = rollDice(m[1]); if (!r) return toast('Não entendi esses dados. Ex.: /r 2d6+1'); kind = 'c:' + chan; text = `🎲 ${m[1]} = **${r.total}** (${r.detail})`; }
    const tmp = { id: 'tmp' + Date.now(), username: me.username, user_id: me.id, kind, text, created_at: new Date().toISOString() };
    msgs.push(tmp); drawMsgs(true);
    const ins = () => sb.from('eva_chat').insert({ room_code: cur.code, username: me.username, kind, text }).select().single();
    let { data, error } = await ins();
    // Quem não é membro (ex.: o Dono vendo todas as comunidades) não pode mandar mensagem: oferece entrar e tenta de novo.
    if (error && /row-level security/i.test(error.message)) {
      if (confirm('Você ainda não é membro desta comunidade, por isso não dá pra mandar mensagem. Entrar nela agora?')) {
        const j = await sb.rpc('eva_join_room', { p_code: cur.code });
        if (!j.error) ({ data, error } = await ins());
        else error = { message: 'não consegui entrar na comunidade (' + j.error.message + ')' };
      } else error = { message: 'você não é membro desta comunidade' };
    }
    if (error) { msgs = msgs.filter(x => x !== tmp); drawMsgs(); return toast('Não enviou: ' + error.message); }
    Object.assign(tmp, data); rt?.send({ type: 'broadcast', event: 'msg', payload: data });
  }
  async function loadMsgs() {
    if (!cur) return;
    const { data } = await sb.from('eva_chat').select('id,username,user_id,kind,text,created_at').eq('room_code', cur.code).like('kind', 'c:%').order('created_at', { ascending: false }).limit(300);
    if (!data) return; const before = msgs.filter(m => m.kind === 'c:' + chan).length;
    const tmp = msgs.filter(m => String(m.id).startsWith('tmp'));
    msgs = data.reverse().concat(tmp);
    if (msgs.filter(m => m.kind === 'c:' + chan).length !== before) drawMsgs(true);
  }
  function drawMsgs(stick) {
    const box = $('#cMsgs'); if (!box || view !== 'txt') return;
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    const L = msgs.filter(m => m.kind === 'c:' + chan);
    const c = cur.state.community.canais.find(c => c.id === chan) || {};
    let h = `<div class="cwelcome"><div class="cwico">#</div><h3>Bem-vindo a #${esc(c.n || chan)}!</h3><p>${esc(c.t || 'Este é o começo do canal.')}</p></div>`, prev = null, pd = '';
    L.forEach(m => {
      const d = day(m.created_at); if (d !== pd) { h += `<div class="cday"><span>${d}</span></div>`; pd = d; prev = null; }
      const grp = prev && prev.username === m.username && new Date(m.created_at) - new Date(prev.created_at) < 5 * 60e3;
      const roll = m.text.startsWith('🎲');
      h += grp ? `<div class="cm cont${roll ? ' roll' : ''}"><span class="ct">${hhmm(m.created_at)}</span><div class="cx">${fmt(m.text, me.username)}</div></div>`
        : `<div class="cm${roll ? ' roll' : ''}">${av(m.username)}<div><div class="cn"><b style="--h:${hue(m.username)}">${esc(m.username)}</b>${m.user_id === cur.owner ? '<i class="crown" title="Dono">👑</i>' : ''}<span>${hhmm(m.created_at)}</span></div><div class="cx">${fmt(m.text, me.username)}</div></div></div>`;
      prev = m;
    });
    box.innerHTML = h;
    if (stick || atEnd) box.scrollTop = box.scrollHeight;
  }
  function drawTyping() {
    const el2 = $('#cTyp'); if (!el2) return; const now = Date.now();
    const who = Object.entries(typing).filter(([u, v]) => v.c === chan && now - v.t < 4000 && u !== me.username).map(([u]) => u);
    el2.innerHTML = who.length ? `<span class="dots"><i></i><i></i><i></i></span> <b>${who.map(esc).join(', ')}</b> está digitando...` : '';
    if (who.length) setTimeout(drawTyping, 1500);
  }
  function drawMem() {
    if (!cur) return; const P = cur.state.community.pessoas || {};
    Object.entries(online).forEach(([id, u]) => { if (!P[id]) P[id] = u; });
    const on = Object.keys(P).filter(id => online[id]), off = Object.keys(P).filter(id => !online[id]);
    const row = id => `<div class="cmr${online[id] ? '' : ' off'}">${av(P[id])}<b>${esc(P[id])}</b>${id === cur.owner ? '<i title="Dono">👑</i>' : ''}</div>`;
    $('#cMem').innerHTML = `<div class="clab"><span>ONLINE · ${on.length}</span></div>${on.map(row).join('')}<div class="clab"><span>OFFLINE · ${off.length}</span></div>${off.map(row).join('')}`;
  }

  await loadList(); if (nav !== window.__navId) return;
  const inv = arg?.convite || new URLSearchParams(location.search).get('convite');
  if (inv) { history.replaceState(null, '', location.pathname); if (list.find(r => r.code === inv.toUpperCase())) open(inv.toUpperCase()); else { home(); joinCode(inv); } }
  else if (arg?.code) open(arg.code); else if (G.vr && G.code && list.find(r => r.code === G.code)) open(G.code); else if (list[0]) open(list[0].code); else home();
}
