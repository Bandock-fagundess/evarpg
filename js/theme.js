// Personalização do site: cada pessoa escolhe cores, claro/escuro, animação, 3D, fundo e tamanho da letra.
// Fica salvo neste aparelho e na conta (user_metadata.prefs do Supabase Auth).
export const PRESETS = [
  { id: 'taverna', nome: 'Taverna', h: 0, s: 1.2, i: 0 },
  { id: 'floresta', nome: 'Floresta', h: 75, s: 1.05, i: 0 },
  { id: 'oceano', nome: 'Oceano', h: 175, s: 1.15, i: 0 },
  { id: 'arcano', nome: 'Arcano', h: 235, s: 1.3, i: 0 },
  { id: 'rubi', nome: 'Rubi', h: -32, s: 1.25, i: 0 },
  { id: 'neon', nome: 'Neon', h: 260, s: 2.2, i: 0 },
  { id: 'gelo', nome: 'Gelo', h: 170, s: .45, i: 0 },
  { id: 'sombra', nome: 'Sombra', h: 0, s: 0, i: 0 },
  { id: 'pergaminho', nome: 'Pergaminho', h: 0, s: .9, i: 1 },
  { id: 'aurora', nome: 'Aurora', h: 150, s: 1.1, i: 1 },
  { id: 'lavanda', nome: 'Lavanda', h: 240, s: 1, i: 1 },
  { id: 'papel', nome: 'Papel', h: 0, s: 0, i: 1 },
  { id: 'apoiador', nome: '⭐ Ouro do Apoiador', h: 12, s: 1.7, i: 0, vip: true }
];
const DEF = { preset: 'taverna', h: 0, s: 1.2, i: 0, anim: 'max', d3: 'forte', fundo: 'runas', letra: 1, cursor: true };
// Antes do login usa o tema do aparelho; depois do login, cada conta tem o seu (chave por usuário).
let KEY = 'evaPrefs';
let P = { ...DEF, ...safe(() => JSON.parse(localStorage[KEY] || '{}'), {}) };
let sb = null, me = null, tSave = 0, tLocal = 0, raf = 0;
function safe(f, d) { try { return f(); } catch { return d; } }

export function apply() {
  const d = document.documentElement;
  d.style.setProperty('--th-h', P.h); d.style.setProperty('--th-s', P.s); d.style.setProperty('--th-i', P.i);
  d.style.setProperty('--ui', P.letra);
  d.classList.toggle('claro', P.i > .5);
  ['off', 'normal', 'max'].forEach(a => d.classList.toggle('anim-' + a, P.anim === a));
  ['off', 'leve', 'forte'].forEach(a => d.classList.toggle('d3-' + a, P.d3 === a));
  ['runas', 'estrelas', 'grade', 'nevoa', 'nada'].forEach(a => d.classList.toggle('bg-' + a, P.fundo === a));
  d.classList.toggle('glow-on', !!P.cursor);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = P.i > .5 ? '#efe6d6' : '#0b0806';
}
export const get = () => P;
// Fluido: aplica no máximo 1x por quadro, grava no aparelho e na conta só quando você para de mexer.
export function set(patch, persist = true) {
  P = { ...P, ...patch };
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; apply(); });
  clearTimeout(tLocal); tLocal = setTimeout(() => { try { localStorage[KEY] = JSON.stringify(P); } catch { } }, 250);
  if (persist) { clearTimeout(tSave); tSave = setTimeout(push, 900); }
}
async function push() {
  if (!sb || !me) return;
  try { await sb.auth.updateUser({ data: { prefs: P } }); } catch { }
}
export async function sync(client, user) {
  sb = client; me = user; KEY = 'evaPrefs:' + user.id;
  // Começa só com o que é desta conta: nunca herda o tema de outra pessoa que usou o aparelho.
  const mine = safe(() => JSON.parse(localStorage[KEY] || 'null'), null);
  P = { ...DEF, ...(mine || user.meta?.prefs || {}) }; apply();
  try {
    const { data } = await sb.auth.getUser(); if (data?.user?.id !== user.id) return;
    const pr = data.user.user_metadata?.prefs;
    if (pr && typeof pr === 'object') { P = { ...DEF, ...pr }; try { localStorage[KEY] = JSON.stringify(P); } catch { } apply(); }
    else if (mine) push();
  } catch { }
}

// ---------- fundo 3D e brilho do cursor ----------
export function mountBg() {
  if (document.getElementById('bg3d')) return;
  const b = document.createElement('div'); b.id = 'bg3d';
  b.innerHTML = `<div class="sky"></div><div class="floor"></div><div class="parts">${Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i * 13) % 9}s;--s:${.5 + (i * 7) % 10 / 10};--t:${10 + (i * 11) % 14}s"></i>`).join('')}</div><div class="runes">${['ᚠ', 'ᚱ', 'ᛟ', 'ᚦ', 'ᛉ', 'ᚨ', '✦', 'ᛗ'].map((r, i) => `<span style="--i:${i}">${r}</span>`).join('')}</div>`;
  document.body.prepend(b);
  const g = document.createElement('div'); g.id = 'glow'; document.body.appendChild(g);
  let raf = 0, mx = .5, my = .5, cx = 0, cy = 0;
  addEventListener('pointermove', e => {
    mx = e.clientX / innerWidth; my = e.clientY / innerHeight; cx = e.clientX; cy = e.clientY;
    if (raf) return; raf = requestAnimationFrame(() => {
      raf = 0; const X = (mx - .5).toFixed(3), Y = (my - .5).toFixed(3);
      // Só o fundo e o banner recebem o movimento (antes recalculava o site inteiro a cada movimento do mouse).
      for (const el of [b, document.querySelector('.hero')]) if (el) { el.style.setProperty('--mx', X); el.style.setProperty('--my', Y); }
      if (!P.cursor) return;
      g.style.transform = `translate(${cx}px,${cy}px)`;
    });
  }, { passive: true });
}

// ---------- painel Personalizar ----------
const sw = p => `hsl(from #e8a33d calc(h + ${p.h}) calc(s * ${p.s}) calc(l + ${p.i} * (100 - 2 * l)))`;
const swb = p => `hsl(from #211912 calc(h + ${p.h}) calc(s * ${p.s}) calc(l + ${p.i} * (100 - 2 * l)))`;
const swt = p => `hsl(from #4fc1b4 calc(h + ${p.h}) calc(s * ${p.s}) calc(l + ${p.i} * (100 - 2 * l)))`;
export function openPanel() {
  document.querySelector('.prefs')?.remove();
  const w = document.createElement('div'); w.className = 'prefs';
  const seg = (k, ops) => `<div class="seg" data-k="${k}">${ops.map(([v, l]) => `<button data-v="${v}" class="${String(P[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  w.innerHTML = `<div class="card pcard">
    <div class="row"><h3>🎨 Personalizar</h3><div class="sp"></div><button class="btn sm ghost" data-x>Fechar</button></div>
    <p class="lead" style="margin:4px 0 12px">Deixe o EVA RPG do seu jeito. Muda na hora e fica salvo na sua conta.</p>
    <b class="ph">TEMAS PRONTOS</b>
    <div class="themes">${PRESETS.filter(p => !p.vip || window.__vip).map(p => `<button class="th${P.preset === p.id ? ' on' : ''}" data-p="${p.id}" style="--a:${sw(p)};--b:${swb(p)};--c:${swt(p)}"><span class="dot"></span>${p.nome}</button>`).join('')}</div>
    <b class="ph">SUA COR</b>
    <label class="sl">Tom <input type="range" min="-180" max="180" step="1" data-r="h" value="${P.h}"></label>
    <label class="sl">Intensidade <input type="range" min="0" max="2.4" step=".05" data-r="s" value="${P.s}"></label>
    <b class="ph">MODO</b>${seg('i', [[0, '🌙 Escuro'], [1, '☀️ Claro']])}
    <b class="ph">ANIMAÇÃO</b>${seg('anim', [['off', 'Sem'], ['normal', 'Normal'], ['max', 'Máxima ✨']])}
    <b class="ph">3D</b>${seg('d3', [['off', 'Desligado'], ['leve', 'Leve'], ['forte', 'Forte 🧊']])}
    <b class="ph">FUNDO</b>${seg('fundo', [['runas', 'ᚱ Runas'], ['estrelas', '✦ Estrelas'], ['grade', '▦ Grade 3D'], ['nevoa', '☁ Névoa'], ['nada', 'Liso']])}
    <b class="ph">TAMANHO DA LETRA</b><label class="sl">A <input type="range" min=".85" max="1.3" step=".05" data-r="letra" value="${P.letra}"> <span style="font-size:20px">A</span></label>
    <label class="ck"><input type="checkbox" data-c="cursor"${P.cursor ? ' checked' : ''}> Brilho seguindo o mouse</label>
    <div class="row" style="margin-top:12px"><button class="btn sm ghost" data-reset>Voltar ao padrão</button><div class="sp"></div><button class="btn sm" data-x>Pronto</button></div>
  </div>`;
  const close = () => { w.classList.add('out'); setTimeout(() => w.remove(), 220); };
  w.onclick = e => {
    if (e.target === w || e.target.closest('[data-x]')) return close();
    if (e.target.closest('[data-reset]')) { set({ ...DEF }); w.remove(); return openPanel(); }
    const t = e.target.closest('.th'); if (t) { const p = PRESETS.find(x => x.id === t.dataset.p); set({ preset: p.id, h: p.h, s: p.s, i: p.i }); w.querySelectorAll('.th').forEach(x => x.classList.toggle('on', x === t)); w.querySelector('[data-r=h]').value = p.h; w.querySelector('[data-r=s]').value = p.s; w.querySelectorAll('[data-k=i] button').forEach(x => x.classList.toggle('on', +x.dataset.v === p.i)); return; }
    const b = e.target.closest('.seg button'); if (b) { const k = b.parentNode.dataset.k; set({ [k]: k === 'i' ? +b.dataset.v : b.dataset.v }); b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }
  };
  const hold = () => { document.documentElement.classList.add('th-live'); clearTimeout(w._h); w._h = setTimeout(() => document.documentElement.classList.remove('th-live'), 350); };
  w.querySelectorAll('[data-r]').forEach(r => r.addEventListener('input', hold));
  w.querySelectorAll('[data-r]').forEach(r => r.oninput = () => { set({ [r.dataset.r]: +r.value, ...(r.dataset.r !== 'letra' ? { preset: '' } : {}) }); if (r.dataset.r !== 'letra') w.querySelectorAll('.th').forEach(x => x.classList.remove('on')); });
  w.querySelector('[data-c=cursor]').onchange = e => set({ cursor: e.target.checked });
  document.body.appendChild(w);
}
apply();
