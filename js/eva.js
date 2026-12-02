import { pick, nome, NPC, ITENS, LUGARES, VILOES, REVIRAVOLTAS, FINAIS, GANCHOS } from './data.js';

let LINES = {};
fetch('js/eva_lines.json').then(r => r.json()).then(j => LINES = j).catch(() => { });

// ---------- Fala da Eva ----------
const bub = () => document.getElementById('evaBubble');
const ava = () => document.getElementById('evaAva');
let audio = null, hideT = null;
export const Eva = {
  get voice() { return localStorage.getItem('eva_voz') !== 'texto'; },
  set voice(v) { localStorage.setItem('eva_voz', v ? 'voz' : 'texto'); updMute(); },
  stop() { if (audio) { audio.pause(); audio = null; } speechSynthesis?.cancel?.(); ava().classList.remove('talk'); },
  // key = fala gravada (voz neural); text = texto livre
  say(text, { key = null, actions = [], stay = false } = {}) {
    const t = text || LINES[key] || '';
    const b = bub();
    b.innerHTML = `<div class="who"><span>EVA</span><button onclick="this.closest('.bubble').classList.remove('show')">✕</button></div><div class="msg"></div><div class="acts"></div>`;
    const msg = b.querySelector('.msg');
    // texto aparece devagar para dar tempo de ler
    let i = 0; const words = t.split(' ');
    const step = () => { if (i <= words.length) { msg.textContent = words.slice(0, i).join(' '); i++; setTimeout(step, 70); } };
    step();
    const acts = b.querySelector('.acts');
    actions.forEach(a => { const x = document.createElement('button'); x.className = 'btn sm ' + (a.cls || 'ghost'); x.textContent = a.label; x.onclick = () => { a.fn(); if (!a.keep) b.classList.remove('show'); }; acts.appendChild(x); });
    b.classList.add('show');
    clearTimeout(hideT);
    if (!stay && !actions.length) hideT = setTimeout(() => b.classList.remove('show'), Math.max(6000, words.length * 420));
    this.stop();
    if (this.voice) {
      if (key) { audio = new Audio(`audio/eva_${key}.mp3?v=3`); ava().classList.add('talk'); audio.onended = () => ava().classList.remove('talk'); audio.play().catch(() => ava().classList.remove('talk')); }
      else this.speak(t);
    }
  },
  // fala um texto livre com a voz do navegador (sem mostrar balão)
  speak(t) {
    if (!window.speechSynthesis || !t) return;
        const u = new SpeechSynthesisUtterance(t); u.lang = 'pt-BR'; u.rate = 0.92; u.pitch = 1.06; u.volume = 0.9;
        const vs = speechSynthesis.getVoices().filter(v => v.lang.startsWith('pt'));
        const f = vs.find(v => /natural|online|neural/i.test(v.name) && /thalita|francisca|brenda|giovanna|leila|yara|manuela/i.test(v.name)) || vs.find(v => /natural|online|neural/i.test(v.name)) || vs.find(v => /google português/i.test(v.name)) || vs.find(v => /thalita|francisca|luciana|feminina|maria/i.test(v.name)) || vs[0];
        u.rate = /natural|online|neural/i.test(f?.name||'') ? 1 : 0.95; u.pitch = 1;
        if (f) u.voice = f;
        u.onstart = () => ava().classList.add('talk'); u.onend = () => ava().classList.remove('talk');
        speechSynthesis.speak(u);
  },
  line(k) { return LINES[k] || ''; }
};
function updMute() { const m = document.getElementById('evaMute'); if (m) m.textContent = Eva.voice ? '🔊' : '💬'; }
document.addEventListener('DOMContentLoaded', () => {
  updMute();
  document.getElementById('evaMute').onclick = e => { e.stopPropagation(); Eva.voice = !Eva.voice; Eva.stop(); Eva.say(Eva.voice ? 'Voz ligada.' : 'Ok, só por escrito a partir de agora.'); };
});

// ---------- Dados ----------
// suporta: 2d6+3, 1d20, 4d6kh3, 2d20kl1, d%, combinações com + e -
export function parseDice(expr) {
  const s = String(expr).toLowerCase().replace(/\s+/g, '').replace(/d%/g, 'd100');
  const parts = s.match(/[+-]?[^+-]+/g) || [];
  const terms = [];
  for (let p of parts) {
    let sign = 1; if (p[0] === '-') { sign = -1; p = p.slice(1) } else if (p[0] === '+') p = p.slice(1);
    const m = p.match(/^(\d*)d(\d+)(?:(kh|kl)(\d+))?$/);
    if (m) terms.push({ sign, n: +(m[1] || 1), f: +m[2], keep: m[3] || null, k: +(m[4] || 0) });
    else if (/^\d+$/.test(p)) terms.push({ sign, c: +p });
    else return null;
  }
  return terms.length ? terms : null;
}
export function rollDice(expr) {
  const t = parseDice(expr); if (!t) return null;
  let total = 0; const dice = []; let detail = [];
  for (const x of t) {
    if (x.c != null) { total += x.sign * x.c; detail.push((x.sign < 0 ? '-' : '+') + x.c); continue; }
    let rs = Array.from({ length: Math.min(x.n, 50) }, () => 1 + Math.floor(Math.random() * x.f));
    rs.forEach(v => dice.push({ f: x.f, v }));
    let kept = rs;
    if (x.keep) { const so = [...rs].sort((a, b) => x.keep === 'kh' ? b - a : a - b); kept = so.slice(0, x.k); }
    const sum = kept.reduce((a, b) => a + b, 0); total += x.sign * sum;
    detail.push((x.sign < 0 ? '-' : '+') + '[' + rs.join(',') + ']' + (x.keep ? x.keep + x.k : ''));
  }
  const nat = t.length && t[0].f === 20 && t[0].n === 1 ? dice[0].v : (t[0].keep && t[0].f === 20 ? Math.max(...dice.map(d => d.v)) : null);
  return { expr, total, dice, detail: detail.join(' ').replace(/^\+/, ''), nat };
}
export function avgDice(expr) {
  const t = parseDice(expr); if (!t) return 0; let a = 0;
  for (const x of t) {
    if (x.c != null) { a += x.sign * x.c; continue; }
    if (!x.keep) a += x.sign * x.n * (x.f + 1) / 2;
    else { let s = 0; for (let i = 0; i < 3000; i++) { const r = Array.from({ length: x.n }, () => 1 + Math.floor(Math.random() * x.f)).sort((p, q) => x.keep === 'kh' ? q - p : p - q); s += r.slice(0, x.k).reduce((p, q) => p + q, 0); } a += x.sign * s / 3000; }
  }
  return a;
}
function maxDie(expr) { const t = parseDice(String(expr).replace(/x/gi, '1')); return t ? t.reduce((a, x) => a + (x.c != null ? x.sign * x.c : x.sign * x.n * x.f), 0) : 0; }

// ---------- Analisador de sistema ----------
function modOf(sys, v) {
  const f = (sys.mod || 'v').trim();
  if (f === '0') return 0;
  try { return Math.round(Function('v', 'floor', 'return ' + f.replace(/floor/g, 'floor'))(v, Math.floor)); } catch { return v; }
}
export function analisar(sys) {
  const out = [];
  const W = (lvl, t, x) => out.push({ lvl, t, x });
  if (!sys.name || sys.name.trim().length < 2) W('warn', 'Nome', 'Seu sistema ainda não tem nome.');
  const dieOk = parseDice(String(sys.dice).replace(/x/gi, '1'));
  if (!dieOk) { W('bad', 'Dado principal', `Não entendi o dado "${sys.dice}". Use algo como 1d20, 2d6 ou 1d100.`); return out; }
  if (!sys.attrs?.length) W('bad', 'Atributos', 'Sem atributos o jogador não tem como ser diferente do outro. Crie pelo menos 2.');
  const names = (sys.attrs || []).map(a => a.name.trim().toLowerCase());
  const dup = names.filter((n, i) => names.indexOf(n) !== i); if (dup.length) W('bad', 'Atributos repetidos', `"${dup[0]}" aparece duas vezes.`);
  const dmax = maxDie(sys.dice);
  (sys.attrs || []).forEach(a => {
    if (+a.min > +a.max) W('bad', a.name, `O mínimo (${a.min}) está maior que o máximo (${a.max}). Isso não está batendo.`);
    if (+a.def < +a.min || +a.def > +a.max) W('warn', a.name, `O valor inicial (${a.def}) está fora do intervalo ${a.min}–${a.max}.`);
    if (sys.resolve !== 'menor') {
      const mm = modOf(sys, +a.max);
      if (mm > dmax * 0.5) W('bad', a.name, `No máximo (${a.max}) o bônus vira +${mm}, mais da metade do dado (${sys.dice}). O dado quase não importa: está muito forte.`);
    }
  });
  // chance de sucesso de um personagem típico
  if (sys.resolve !== 'faixas' && sys.attrs?.length) {
    const a = sys.attrs[0]; const avg = avgDice(String(sys.dice).replace(/x/gi, String(Math.max(1, +a.def || 1))));
    const m = sys.resolve === 'menor' ? 0 : modOf(sys, +a.def);
    let p;
    if (sys.resolve === 'menor') p = Math.min(.99, (+a.def) / dmax);
    else { let s = 0; const N = 4000; for (let i = 0; i < N; i++) { const r = rollDice(String(sys.dice).replace(/x/gi, String(Math.max(1, +a.def || 1)))); if (r.total + m >= +sys.alvo) s++; } p = s / N; }
    const pc = Math.round(p * 100);
    if (pc < 35) W('warn', 'Dificuldade', `Um personagem comum passa em só ${pc}% dos testes (alvo ${sys.alvo}). Vai frustrar a mesa. Tente baixar o alvo para ${Math.max(2, Math.round(+sys.alvo - 3))}.`);
    else if (pc > 85) W('warn', 'Dificuldade', `Um personagem comum passa em ${pc}% dos testes. Fica sem tensão. Tente subir o alvo.`);
    else W('good', 'Dificuldade', `Chance de sucesso de um personagem comum: ${pc}%. Equilibrado.`);
  }
  // vida x dano
  const vidaR = (sys.recursos || []).find(r => /vida|pv|hp/i.test(r.name));
  const habs = (sys.habilidades || []).filter(h => h.dano && h.dano !== '0');
  if (!vidaR) W('warn', 'Vida', 'Não encontrei um recurso de Vida. Como os personagens morrem ou caem?');
  if (habs.length) {
    const eff = habs.map(h => ({ h, a: avgDice(h.dano), e: avgDice(h.dano) / (1 + (+h.custo || 0)) }));
    if (eff.some(e => !parseDice(e.h.dano))) eff.filter(e => !parseDice(e.h.dano)).forEach(e => W('bad', e.h.name, `Não entendi o dano "${e.h.dano}".`));
    const sorted = eff.map(e => e.e).sort((a, b) => a - b); const med = sorted[Math.floor(sorted.length / 2)] || 1;
    eff.forEach(e => {
      if (e.e > med * 1.8 && eff.length > 2) W('bad', e.h.name, `Causa em média ${e.a.toFixed(1)} de dano por ${e.h.custo || 0} de custo. Está muito forte comparada às outras. Sugiro aumentar o custo para ${Math.ceil(e.a / med) - 1} ou reduzir o dano.`);
      else if (e.e < med * 0.45 && eff.length > 2) W('warn', e.h.name, `Média de ${e.a.toFixed(1)} de dano: fraca perto das outras. Ninguém vai escolher.`);
    });
    const inim = +sys.inimigoVida || 0;
    if (inim) {
      const base = eff.filter(e => !(+e.h.custo)).map(e => e.a);
      const atk = base.length ? Math.max(...base) : med;
      const turns = inim / Math.max(.5, atk);
      if (turns < 2) W('warn', 'Ritmo de combate', `Um inimigo comum (${inim} de vida) cai em ${turns.toFixed(1)} golpes. Combates vão acabar rápido demais.`);
      else if (turns > 9) W('warn', 'Ritmo de combate', `Um inimigo comum precisa de ${Math.round(turns)} golpes. Combate arrastado.`);
      else W('good', 'Ritmo de combate', `Um inimigo comum cai em cerca de ${Math.round(turns)} golpes. Bom ritmo.`);
    }
    if (vidaR) {
      const top = Math.max(...eff.map(e => e.a)); const hp = +vidaR.base || 1;
      if (top >= hp) W('bad', 'Letalidade', `${eff.find(e => e.a === top).h.name} tira em média ${top.toFixed(1)}, e a vida inicial é ${hp}. Um golpe derruba um personagem novo.`);
    }
  } else W('warn', 'Habilidades', 'Sem ataques ou habilidades com dano. Para sistemas só narrativos tudo bem.');
  if (!(sys.regras || '').trim()) W('warn', 'Regras', 'Escreva pelo menos como funciona um acerto crítico e uma falha.');
  if (!out.some(o => o.lvl === 'bad')) W('good', 'Resumo', 'Nada quebrado. Dá pra testar na mesa!');
  return out;
}

// ---------- Geradores ----------
const fill = (s, ctx = {}) => s.replace(/\{(\w+)\}/g, (_, k) => ctx[k] || ({ npc: nome(), vilao: pick(VILOES), item: `${pick(ITENS.base)} ${pick(ITENS.adj)}`, lugar: pick(LUGARES) })[k]);
export const Gen = {
  nome: () => nome(),
  npc: () => `${nome()}, ${pick(NPC.papel)}.\nJeito: ${pick(NPC.traco)}.\nSegredo: ${pick(NPC.segredo)}.`,
  item: () => { const b = pick(ITENS.base), a = pick(ITENS.adj); return `${b[0].toUpperCase() + b.slice(1)} ${a}\nEfeito: ${pick(ITENS.poder)}.`; },
  lugar: () => { const l = pick(LUGARES); return l[0].toUpperCase() + l.slice(1) + '.'; },
  gancho: () => pick(GANCHOS),
  reviravolta: (ctx) => fill(pick(REVIRAVOLTAS), ctx),
  final: (ctx) => fill(pick(FINAIS), ctx),
  campanha(ideia = '') {
    const vil = pick(VILOES), lug = pick(LUGARES), it = `${pick(ITENS.base)} ${pick(ITENS.adj)}`;
    const npcs = [nome(), nome(), nome()];
    const tema = ideia.trim() || 'uma relíquia esquecida que desperta';
    const titulo = pick(['A Coroa de', 'O Último', 'Ecos de', 'Sombras sobre', 'O Juramento de', 'As Cinzas de']) + ' ' + nome(false);
    return {
      titulo, ideia: tema, vilao: vil, lugar: lug, item: it, npcs,
      texto:
        `${titulo.toUpperCase()}\n\nPremissa: ${tema[0].toUpperCase() + tema.slice(1)}. Tudo começa em ${lug}.\n` +
        `Vilão: ${vil}.\nObjeto central: ${it}.\n\n` +
        `Ato I · O chamado: ${pick(GANCHOS)} ${npcs[0]} pede ajuda ao grupo.\n` +
        `Ato II · A descoberta: o grupo encontra ${it}, mas ${npcs[1]} quer tomá-lo. ${fill(pick(REVIRAVOLTAS), { npc: npcs[1], vilao: vil, item: it, lugar: lug })}\n` +
        `Ato III · O confronto: ${fill(pick(FINAIS), { npc: npcs[2], vilao: vil, item: it, lugar: lug })}\n\n` +
        `Personagens: ${npcs[0]} (aliado), ${npcs[1]} (rival), ${npcs[2]} (mistério).`
    };
  }
};

// detecta se a história está fugindo do objetivo
const STOP = new Set('a o e de da do das dos um uma que em no na para com por os as se sua seu é foi não mais muito'.split(' '));
const kw = s => new Set((s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 3 && !STOP.has(w)));
export function rumo(objetivo, notas) {
  const A = kw(objetivo), B = kw(notas); if (!A.size || !B.size) return null;
  let inter = 0; A.forEach(w => B.has(w) && inter++);
  return inter / A.size;
}
