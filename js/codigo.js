// Códigos especiais (ex.: código de apoiador). Cada código aponta para uma "sala-cofre" escondida;
// o código em texto não aparece no site: guardamos só um resumo (hash) dele e a sala vem cifrada com o próprio código.
import { toast } from './table.js';
import { esc } from './sheet.js';

const CODES = {
  // RAU GUERREIRO 67 · apoiador, para o Rau
  '25045c294ddef79e591aff7a': { enc: '5562bb92a39f', tipo: 'apoiador', titulo: 'Apoiador', para: 'Rau',
    eva: 'Rau, parabéns! Você foi escolhido como apoiador do EVA RPG. Agora você tem o título de Apoiador e acesso a coisas exclusivas, como o Escudo do Mestre. Seja muito bem-vindo, guerreiro!',
    voz: 'apoiador',
    numero: 1, nota: 'Obrigado, amigo, pelo apoio! Tmj 💛', assina: 'Bandock, criador do EVA RPG' }
};
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
async function sha(s) { return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); }
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');

let ctx = null;
export const isVip = () => !!ctx?.me?.vip;

export function initCodigos(c) {
  ctx = c; // { sb, me, go, onVip }
  let cache = null; try { cache = JSON.parse(localStorage.getItem('evaVip:' + c.me.id) || 'null'); } catch { }
  const v = c.me.meta?.apoiador || cache; c.me.vip = v || null; window.__vip = !!v;
  restoreVip(c);
  const btn = document.getElementById('codBtn');
  if (btn) { btn.onclick = () => askCode(); btn.title = v ? 'Você é Apoiador! Clique para usar outro código' : 'Tenho um código'; btn.classList.toggle('vip', !!v); }
  if (!v && !localStorage.getItem('evaCodAsk')) setTimeout(() => { if (!document.querySelector('.codm')) askCode(true); }, 1800);
}

export function askCode(first) {
  document.querySelector('.codm')?.remove();
  const m = document.createElement('div'); m.className = 'modal codm';
  m.innerHTML = `<div class="card codcard"><div class="codgem">🎁</div><h3>${first ? 'Você tem um código especial?' : 'Usar um código'}</h3>
    <p class="lead" style="margin:0 0 12px">Se alguém te deu um código do EVA RPG, digite aqui. Se não tiver, tudo bem: é só continuar.</p>
    <input id="codIn" class="codin" maxlength="40" placeholder="DIGITE O CÓDIGO" autocomplete="off" spellcheck="false">
    <div class="coderr" id="codErr"></div>
    <div class="row" style="margin-top:14px;gap:10px;flex-wrap:wrap"><button class="btn ghost" id="codNo">${first ? 'Não tenho código' : 'Fechar'}</button><div class="sp"></div><button class="btn" id="codOk">✨ Resgatar</button></div>
    <small class="codhint">Dá para usar um código depois no 🎁 do canto de cima, à esquerda.</small></div>`;
  document.body.appendChild(m);
  const inp = m.querySelector('#codIn'); setTimeout(() => inp.focus(), 50);
  inp.oninput = () => { const p = inp.selectionStart; inp.value = inp.value.toUpperCase(); inp.setSelectionRange(p, p); m.querySelector('#codErr').textContent = ''; };
  const close = () => { try { localStorage.setItem('evaCodAsk', '1'); } catch { } m.remove(); };
  m.querySelector('#codNo').onclick = close;
  m.onclick = e => { if (e.target === m) close(); };
  const go = async () => {
    const b = m.querySelector('#codOk'); b.disabled = true; b.textContent = 'Conferindo...';
    const r = await redeem(inp.value);
    b.disabled = false; b.textContent = '✨ Resgatar';
    if (!r.ok) { m.querySelector('#codErr').textContent = r.msg; inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); return; }
    close(); celebrate(r.def, inp.value.trim().toUpperCase());
  };
  m.querySelector('#codOk').onclick = go;
  inp.onkeydown = e => { if (e.key === 'Enter') go(); };
}

// O Apoiador fica preso à conta para sempre: confere no servidor (perfil da conta e a sala-cofre do código
// marcada com o id da pessoa). Se algo sumir do aparelho, volta sozinho, sem pedir o código de novo.
async function restoreVip(c) {
  const { sb, me } = c; let v = null;
  try { const { data } = await sb.auth.getUser(); v = data?.user?.user_metadata?.apoiador || null; } catch { }
  if (!v) { try { const { data } = await sb.from('eva_rooms').select('state').eq('state->codigo->>usado_por', me.id).limit(1); const cod = data?.[0]?.state?.codigo; if (cod) { v = { titulo: cod.titulo || 'Apoiador', tipo: cod.tipo || 'apoiador', codigo: 'resgatado', desde: cod.usado_em || new Date().toISOString() }; sb.auth.updateUser({ data: { apoiador: v } }).catch(() => { }); } } catch { } }
  if (v) { try { localStorage.setItem('evaVip:' + me.id, JSON.stringify(v)); } catch { } }
  const had = !!me.vip; if (!v && had) return; // nunca tira o título por falha de internet
  if (v && !had) { me.vip = v; window.__vip = true; document.getElementById('codBtn')?.classList.add('vip'); document.querySelector('.codm')?.remove(); c.onVip?.(); }
}
export async function redeem(raw) {
  const { sb, me } = ctx; const c = norm(raw);
  if (c.length < 4) return { ok: false, msg: 'Digite o código completo.' };
  const key = hex(await sha('eva-cod:' + c)).slice(0, 24), def = CODES[key];
  if (!def) return { ok: false, msg: 'Esse código não existe. Confira as letras e os números.' };
  const mask = await sha('eva-key:' + c); const eb = def.enc.match(/../g).map(h => parseInt(h, 16));
  const room = String.fromCharCode(...eb.map((x, i) => x ^ mask[i]));
  if (me.vip) return { ok: false, msg: 'Você já é Apoiador! Não precisa colocar o código de novo.' };
  const { error: je } = await sb.rpc('eva_join_room', { p_code: room });
  if (je) return { ok: false, msg: 'Não consegui conferir o código agora. Veja sua internet e tente de novo.' };
  const { data: r } = await sb.from('eva_rooms').select('state').eq('code', room).single();
  const st = r?.state || {}; const cod = st.codigo || {};
  if (cod.usado_por && cod.usado_por !== me.id) { await sb.from('eva_room_members').delete().eq('room_code', room).eq('user_id', me.id); return { ok: false, msg: 'Esse código já foi usado. Cada código só vale uma vez.' }; }
  if (!cod.usado_por) {
    cod.usado_por = me.id; cod.usado_nome = me.username; cod.usado_em = new Date().toISOString();
    await sb.from('eva_rooms').update({ state: { ...st, codigo: cod } }).eq('code', room);
    const { data: r2 } = await sb.from('eva_rooms').select('state').eq('code', room).single();
    if (r2?.state?.codigo?.usado_por !== me.id) return { ok: false, msg: 'Esse código acabou de ser usado por outra pessoa.' };
  }
  const vip = { titulo: def.titulo, tipo: def.tipo, codigo: c, desde: new Date().toISOString() };
  await sb.auth.updateUser({ data: { apoiador: vip } });
  me.vip = vip; window.__vip = true; try { localStorage.setItem('evaVip:' + me.id, JSON.stringify(vip)); } catch { }
  document.getElementById('codBtn')?.classList.add('vip');
  ctx.onVip?.();
  return { ok: true, def };
}

function chime() {
  try { const A = new (window.AudioContext || window.webkitAudioContext)(), t = A.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { const o = A.createOscillator(), g = A.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t + i * .12); g.gain.linearRampToValueAtTime(.16, t + i * .12 + .02); g.gain.exponentialRampToValueAtTime(.001, t + i * .12 + 1.6); o.connect(g).connect(A.destination); o.start(t + i * .12); o.stop(t + i * .12 + 1.7); });
  } catch { }
}
function celebrate(def, codeTxt) {
  const m = document.createElement('div'); m.className = 'modal vipm st1';
  const conf = Array.from({ length: 70 }, (_, i) => `<i style="--x:${Math.random() * 100}%;--d:${(Math.random() * 2.5 + 2.8).toFixed(2)}s;--w:${(Math.random() * 1.8 + .2).toFixed(2)}s;--c:${['#ffd56b', '#f5b82e', '#7fb2ff', '#3b6fd8', '#fff3c4'][i % 5]};--r:${Math.random() * 360}deg"></i>`).join('');
  const perks = [['🛡️', 'Escudo do Mestre', 'Abas como um navegador, notas, mapa mental, imagens, vídeos, GIFs e fichas prontas.'], ['⭐', 'Título de Apoiador', 'Dourado ao lado do seu nome.'], ['🎨', 'Tema Ouro do Apoiador', 'Exclusivo, em Personalizar.'], ['🎲', 'Dados dourados', 'Seus dados 3D rolam em ouro na mesa.'], ['👑', 'Moldura dourada na Eva', 'A Eva ganha brilho de ouro para você.']];
  m.innerHTML = `<div class="viprays"></div><div class="confete">${conf}</div>
    <div class="vipseal"><div class="vipdisc"><span>⭐</span></div><div class="vipcode">${esc(codeTxt || '')}</div><div class="vipsub">código especial reconhecido</div></div>
    <div class="card vipcard">
      <div class="vipava"><img src="img/eva.jpg" alt="Eva"><span>⭐</span></div>
      <div class="vipkick">EVA RPG · mensagem especial</div>
      <h2>Parabéns, ${esc(def.para)}!</h2>
      <p class="vipmsg" id="vipMsg"></p>
      <div class="vipcert"><div class="vipbadge">⭐ ${esc(def.titulo)} do EVA RPG</div><small>Apoiador nº ${String(def.numero || 1).padStart(3, '0')} · desde ${new Date().toLocaleDateString('pt-BR')}</small></div>
      <div class="vipperks">${perks.map(([i, t, d], k) => `<div style="--k:${k}"><b>${i} ${t}</b><small>${d}</small></div>`).join('')}</div>
      <div class="vipnote"><p>“${esc(def.nota)}”</p><small>— ${esc(def.assina)}</small></div>
      <div class="row" style="justify-content:center;gap:10px;margin-top:16px"><button class="btn" id="vipGo">🛡️ Abrir meu Escudo do Mestre</button><button class="btn ghost" id="vipX">Depois</button></div></div>`;
  document.body.appendChild(m); chime();
  let au = null, alive = true;
  setTimeout(() => { if (!alive) return; m.classList.replace('st1', 'st2');
    const msg = m.querySelector('#vipMsg'); const w = def.eva.split(' '); let i = 0;
    const step = () => { if (alive && i <= w.length) { msg.textContent = w.slice(0, i++).join(' '); setTimeout(step, 85); } }; step();
    if (localStorage.getItem('eva_voz') !== 'texto') { au = new Audio(`audio/eva_${def.voz}.mp3?v=1`); au.play().catch(() => { }); }
  }, 2300);
  const end = () => { alive = false; au?.pause(); m.remove(); };
  m.querySelector('#vipX').onclick = end;
  m.querySelector('#vipGo').onclick = () => { end(); ctx.go('escudo'); };
}
