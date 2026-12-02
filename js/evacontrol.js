// Controle da Eva: quem está online (e em qual aba) + mensagens da Eva enviadas pelo Dono.
// As mensagens ficam na tabela eva_avisos (só o Dono escreve; cada um lê as suas). Somem só quando a pessoa clica no ✕.
import { Eva } from './eva.js';
import { esc } from './sheet.js';
import { toast } from './table.js';

export const ESTILOS = {
  normal: { n: 'Mensagem normal', i: '💬' },
  importante: { n: 'Aviso importante', i: '⚠️' },
  alerta: { n: 'Alerta urgente', i: '🚨' },
  misterio: { n: 'Mistério', i: '🔮' },
  festa: { n: 'Comemoração', i: '🎉' },
  sussurro: { n: 'Sussurro', i: '🤫' },
};
const PAGINAS = { inicio: 'Início', sistemas: 'Sistemas', campanhas: 'Campanhas', fichas: 'Fichas', mesa: 'Mesa', comunidade: 'Comunidade', escudo: 'Escudo', dono: 'Painel do dono' };

let S = null; // { sb, me, ch, online, seen, shown, last, listeners }
const vistosKey = () => 'evaAvisosVistos:' + S.me.id;
const lerVistos = () => { try { return new Set(JSON.parse(localStorage.getItem(vistosKey()) || '[]')); } catch { return new Set(); } };
const salvarVistos = () => { try { localStorage.setItem(vistosKey(), JSON.stringify([...S.seen].slice(-300))); } catch { } };

export function initEvaLive({ sb, me }) {
  if (S) return;
  S = { sb, me, ch: null, online: {}, seen: null, shown: new Map(), last: 0, page: 'inicio', since: Date.now(), listeners: new Set() };
  S.seen = lerVistos();
  // presença: cada pessoa logada aparece para o Dono, com a aba em que está
  S.ch = sb.channel('eva-online', { config: { presence: { key: me.id } } });
  S.ch.on('presence', { event: 'sync' }, () => {
    S.online = {}; Object.values(S.ch.presenceState()).forEach(a => { const p = a[a.length - 1]; if (p?.i) S.online[p.i] = p; });
    S.listeners.forEach(f => f());
  }).on('broadcast', { event: 'atualizar' }, () => { setTimeout(() => window.__evaChecaVersao?.(), Math.random() * 4000); })
    .subscribe(st => { if (st === 'SUBSCRIBED') track(); });
  document.addEventListener('visibilitychange', track);
  // mensagens da Eva: chegam na hora (realtime) e, se o realtime falhar, a cada 15 s
  sb.channel('eva-avisos-' + me.id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'eva_avisos' }, p => receber(p.new))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'eva_avisos' }, p => fechar(p.old?.id, false))
    .subscribe();
  buscar(true); setInterval(() => { if (!document.hidden) buscar(false); }, 15000);
}
function track() { S?.ch?.track({ i: S.me.id, u: S.me.username, p: S.page, h: document.hidden, t: S.since, v: window.__APP_V || '' }).catch(() => { }); }
export function evaLivePage(p) { if (!S) return; S.page = p; track(); }

async function buscar(primeira) {
  const desde = new Date(Date.now() - 24 * 3600e3).toISOString();
  let q = S.sb.from('eva_avisos').select('*').or(`para.is.null,para.eq.${S.me.id}`).gte('created_at', desde).order('id', { ascending: true }).limit(30);
  if (S.last) q = q.gt('id', S.last);
  const { data, error } = await q;
  if (error || !data) return;
  data.forEach(receber);
}
function receber(a) {
  if (!a?.id || S.shown.has(a.id) || S.seen.has(a.id)) return;
  if (a.para && a.para !== S.me.id) return;
  if (Date.now() - new Date(a.created_at).getTime() > 24 * 3600e3) return;
  S.last = Math.max(S.last, a.id);
  mostrar(a, false);
}
function fechar(id, marcar = true) {
  const el = S?.shown.get(id); if (!el) return;
  S.shown.delete(id); el.classList.add('sai'); setTimeout(() => { el.remove(); limparMeio(); }, 260);
  if (marcar && typeof id === 'number') { S.seen.add(id); salvarVistos(); }
}
function limparMeio() { const o = document.getElementById('evaAvMeio'); if (o && !o.querySelector('.evaAv')) o.remove(); }

// ---- a mensagem na tela ----
// som de notificação bem chamativo (cada estilo tem o seu). A pessoa pode desligar no 🔔 do aviso.
let AC = null;
const somLigado = () => localStorage.getItem('evaSomAvisos') !== '0';
const acOk = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch { } return AC; };
['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, acOk, { passive: true }));
function nota(A, f, t, dur, vol, tipo = 'sine', ate = null) {
  const o = A.createOscillator(), g = A.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(A.__out); o.start(t); o.stop(t + dur + .05);
}
function som(estilo) {
  if (!somLigado()) return;
  const A = acOk(); if (!A) return;
  if (!A.__out) { const c = A.createDynamicsCompressor(); c.threshold.value = -10; c.ratio.value = 4; const g = A.createGain(); g.gain.value = .9; c.connect(g).connect(A.destination); A.__out = c; }
  const t = A.currentTime + .02;
  const sino = (f, k, v = .5) => { nota(A, f, t + k, .9, v); nota(A, f * 2, t + k, .5, v * .35); nota(A, f * 3.01, t + k, .25, v * .15, 'triangle'); };
  ({
    normal: () => { sino(988, 0); sino(1319, .14); sino(988, .55, .35); sino(1319, .69, .35); },
    importante: () => { [784, 988, 1175, 1568].forEach((f, k) => sino(f, k * .11, .45)); sino(1568, .7, .4); },
    alerta: () => { for (let k = 0; k < 3; k++) { nota(A, 740, t + k * .42, .38, .35, 'square', 1480); } sino(1760, 1.3, .4); },
    festa: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, k) => sino(f, k * .09, .4)); nota(A, 2093, t + .7, .6, .2, 'triangle'); },
    misterio: () => { nota(A, 110, t, 2.2, .5, 'sine'); nota(A, 220.5, t, 1.6, .25, 'triangle'); sino(659, .35, .3); sino(622, .75, .3); sino(494, 1.15, .35); },
    sussurro: () => { sino(1760, 0, .22); sino(2349, .18, .18); sino(1760, .5, .15); }
  }[estilo] || (() => sino(988, 0)))();
  // título da aba pisca para chamar atenção quando a aba não está na frente
  if (document.hidden) { const old = document.title; let n = 0; const iv = setInterval(() => { document.title = n++ % 2 ? old : '🔔 Mensagem da Eva'; if (!document.hidden || n > 20) { clearInterval(iv); document.title = old; } }, 900); }
}
export function mostrar(a, previa) {
  const E = ESTILOS[a.estilo] ? a.estilo : 'normal';
  const el = document.createElement('div');
  el.className = `evaAv av-${E}${a.posicao === 'meio' ? ' meio' : ''}`;
  el.innerHTML = `<div class="avh"><img src="img/eva.jpg" alt=""><div><b>EVA</b><small>${ESTILOS[E].i} ${ESTILOS[E].n}${previa ? ' · prévia' : ''}</small></div><button class="avs" title="${somLigado() ? 'Desligar o som dos avisos' : 'Ligar o som dos avisos'}">${somLigado() ? '🔔' : '🔕'}</button><button class="avx" title="Fechar">✕</button></div><div class="avt"></div>${E === 'festa' ? '<div class="confete">' + '🎉✨🎊⭐🎉✨🎊⭐'.match(/./gu).map((c, k) => `<i style="--k:${k}">${c}</i>`).join('') + '</div>' : ''}`;
  const id = previa ? 'p' + Date.now() : a.id;
  el.querySelector('.avx').onclick = () => fechar(id, !previa);
  el.querySelector('.avs').onclick = () => { const on = !somLigado(); localStorage.setItem('evaSomAvisos', on ? '1' : '0'); document.querySelectorAll('.evaAv .avs').forEach(b => { b.textContent = on ? '🔔' : '🔕'; b.title = on ? 'Desligar o som dos avisos' : 'Ligar o som dos avisos'; }); if (on) som('normal'); };
  if (a.posicao === 'meio') {
    let o = document.getElementById('evaAvMeio');
    if (!o) { o = document.createElement('div'); o.id = 'evaAvMeio'; document.body.appendChild(o); }
    o.appendChild(el);
  } else {
    let c = document.getElementById('evaAvCanto');
    if (!c) { c = document.createElement('div'); c.id = 'evaAvCanto'; document.body.appendChild(c); }
    c.prepend(el);
  }
  S?.shown.set(id, el);
  // texto aparece digitando (o mistério letra por letra, o sussurro mais devagar)
  const t = String(a.texto || ''), box = el.querySelector('.avt');
  const por = E === 'misterio' ? [...t] : t.split(/(\s+)/), vel = E === 'sussurro' ? 95 : E === 'misterio' ? 38 : 45;
  let i = 0; const step = () => { if (!el.isConnected) return; i++; box.textContent = por.slice(0, i).join(''); if (i < por.length) setTimeout(step, vel); }; step();
  som(E);
  if (a.voz && Eva.voice) Eva.speak(t);
}

// ---- aba "Controle da Eva" no painel do dono ----
export function pControle(box, { sb, me }) {
  let alvo = null, estilo = 'normal', pos = 'canto';
  box.innerHTML = `<div class="ctl">
    <div class="card ctlOn"><h3>🟢 Online agora <span id="nOn">0</span></h3><p class="mut">Quem está com o EVA RPG aberto e em qual aba. Clique numa pessoa para mandar só para ela.</p><div id="onl"></div>
      <button class="btn ghost sm" id="updAll" style="margin-top:10px">🔄 Atualizar todo mundo agora</button><p class="mut" style="font-size:12px;margin-top:4px">Quem está numa versão antiga recarrega sozinho (quem está em chamada recebe um botão, sem cair). Quem ainda não aparece aqui está num link ou aba muito antiga: precisa recarregar uma vez.</p></div>
    <div class="card ctlMsg"><h3>🎛️ Mensagem da Eva</h3>
      <label>Para</label><div id="para" class="ctlPara"></div>
      <label>Estilo</label><div class="ctlEst">${Object.entries(ESTILOS).map(([k, v]) => `<button class="btn sm ${k === 'normal' ? '' : 'ghost'}" data-e="${k}">${v.i} ${v.n}</button>`).join('')}</div>
      <label>Onde aparece</label><div class="ctlPos"><button class="btn sm" data-p="canto">↘ No canto</button><button class="btn sm ghost" data-p="meio">⬛ No meio da tela</button></div>
      <label class="ctlVoz"><input type="checkbox" id="voz"> A Eva lê em voz alta (para quem está com a voz ligada)</label>
      <textarea id="txt" maxlength="1000" rows="4" placeholder="Escreva o que a Eva vai dizer..."></textarea>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn ghost" id="prev">👁 Ver prévia</button><button class="btn" id="env">✉ Enviar como Eva</button></div>
      <p class="mut" style="margin-top:8px">A mensagem só some quando a pessoa clica no ✕. Para "Todos", quem entrar nas próximas 24 h também vê.</p>
    </div>
    <div class="card ctlHist"><h3>📜 Enviadas</h3><div id="hist"><div class="skel"></div></div></div></div>`;
  const $ = s => box.querySelector(s);
  const desenhaPara = () => {
    const nome = alvo ? (S?.online[alvo]?.u || box.dataset.alvoNome || 'pessoa') : null;
    $('#para').innerHTML = alvo ? `<span class="chip on">👤 @${esc(nome)}</span> <button class="btn sm ghost" id="tudo">Mandar para todos</button>` : `<span class="chip on">🌍 Todos</span>`;
    $('#tudo')?.addEventListener('click', () => { alvo = null; desenhaPara(); desenhaOn(); });
  };
  const desenhaOn = () => {
    if (!box.isConnected) { S?.listeners.delete(desenhaOn); return; }
    const L = Object.values(S?.online || {}).sort((a, b) => (a.i === me.id) - (b.i === me.id) || a.u.localeCompare(b.u));
    $('#nOn').textContent = L.length;
    $('#onl').innerHTML = L.length ? L.map(p => `<button class="onr${p.i === alvo ? ' sel' : ''}" data-i="${p.i}" data-u="${esc(p.u)}"><span class="dot${p.h ? ' away' : ''}"></span><b>@${esc(p.u)}${p.i === me.id ? ' (você)' : ''}</b><small>${esc(PAGINAS[p.p] || p.p || '')}${p.h ? ' · aba em segundo plano' : ''} · há ${tempo(p.t)} · ${p.v === window.__APP_V ? '✅ v' + esc(p.v) : '⚠️ versão antiga' + (p.v ? ' v' + esc(p.v) : '')}</small></button>`).join('') : '<div class="empty">Ninguém online agora.</div>';
  };
  S?.listeners.add(desenhaOn); desenhaOn(); desenhaPara();
  const tick = setInterval(() => box.isConnected ? desenhaOn() : clearInterval(tick), 30000);
  $('#updAll').onclick = () => { S?.ch?.send({ type: 'broadcast', event: 'atualizar', payload: {} }); toast('Pedido de atualização enviado para todo mundo online.'); };
  $('#onl').onclick = e => { const b = e.target.closest('.onr'); if (!b) return; alvo = b.dataset.i; box.dataset.alvoNome = b.dataset.u; desenhaPara(); desenhaOn(); };
  $('.ctlEst').onclick = e => { const b = e.target.closest('[data-e]'); if (!b) return; estilo = b.dataset.e; box.querySelectorAll('.ctlEst button').forEach(x => x.classList.toggle('ghost', x !== b)); };
  $('.ctlPos').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; pos = b.dataset.p; box.querySelectorAll('.ctlPos button').forEach(x => x.classList.toggle('ghost', x !== b)); };
  const msg = () => ({ texto: $('#txt').value.trim(), estilo, posicao: pos, voz: $('#voz').checked });
  $('#prev').onclick = () => { const m = msg(); if (!m.texto) return toast('Escreva a mensagem primeiro'); mostrar(m, true); };
  $('#env').onclick = async () => {
    const m = msg(); if (!m.texto) return toast('Escreva a mensagem primeiro');
    const b = $('#env'); b.disabled = true;
    const { error } = await sb.from('eva_avisos').insert({ ...m, para: alvo });
    b.disabled = false;
    if (error) return toast(/eva_avisos|schema cache|does not exist/i.test(error.message) ? 'Falta ativar: rode o arquivo eva_controle.sql no Supabase (SQL Editor) uma vez.' : 'Não enviou: ' + error.message);
    toast(alvo ? 'Eva mandou a mensagem!' : 'Eva mandou para todos!'); $('#txt').value = ''; hist();
  };
  async function hist() {
    const { data, error } = await sb.from('eva_avisos').select('*').order('id', { ascending: false }).limit(25);
    if (error) return $('#hist').innerHTML = `<div class="empty">${/eva_avisos|schema cache/i.test(error.message) ? 'Ainda não ativado. Rode o eva_controle.sql no Supabase uma vez.' : esc(error.message)}</div>`;
    const nomes = {}; const ids = [...new Set(data.map(a => a.para).filter(Boolean))];
    if (ids.length) { const { data: ps } = await sb.from('eva_profiles').select('id,username').in('id', ids); (ps || []).forEach(p => nomes[p.id] = p.username); }
    $('#hist').innerHTML = data.length ? data.map(a => `<div class="hr"><div><b>${ESTILOS[a.estilo]?.i || '💬'} ${a.para ? '@' + esc(nomes[a.para] || '?') : 'Todos'}</b> <small>${new Date(a.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${a.posicao === 'meio' ? 'meio' : 'canto'}</small><p>${esc(a.texto)}</p></div><button class="btn sm red" data-del="${a.id}" title="Apaga para todo mundo que ainda não fechou">Apagar</button></div>`).join('') : '<div class="empty">Nada enviado ainda.</div>';
  }
  $('#hist').onclick = async e => { const id = e.target.dataset.del; if (!id) return; const { error } = await sb.from('eva_avisos').delete().eq('id', id); toast(error ? 'Não apagou: ' + error.message : 'Apagada'); hist(); };
  hist();
}
function tempo(t) { const m = Math.max(0, Math.round((Date.now() - (t || Date.now())) / 60000)); return m < 1 ? 'menos de 1 min' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; }
