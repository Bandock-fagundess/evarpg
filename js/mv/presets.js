// Mapas prontos para começar (dá para editar tudo depois)
import { MI } from './assets.js';
import { emptyDoc } from './engine.js';
import { CELL } from './assets.js';

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const id = (r) => 'o' + Math.floor(r() * 1e9).toString(36);
function vn(x, y, seed) { const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7 + seed * 17.3) * 43758.5453; return s - Math.floor(s); }; const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (h(ix, iy) * (1 - u) + h(ix + 1, iy) * u) * (1 - v) + (h(ix, iy + 1) * (1 - u) + h(ix + 1, iy + 1) * u) * v; }
const fbm = (x, y, s) => vn(x, y, s) * 0.55 + vn(x * 2.1, y * 2.1, s) * 0.3 + vn(x * 4.3, y * 4.3, s) * 0.15;

function painter(d) {
  const ter = d.ter.split(''); const alt = d.alt.split('');
  return {
    set: (x, y, m) => { if (x >= 0 && y >= 0 && x < d.w && y < d.h) ter[y * d.w + x] = String.fromCharCode(65 + MI[m]); },
    get: (x, y) => ter[y * d.w + x].charCodeAt(0) - 65,
    alt: (x, y, h) => { if (x >= 0 && y >= 0 && x <= d.w && y <= d.h) alt[y * (d.w + 1) + x] = String.fromCharCode(75 + Math.round(h * 2)); },
    done: () => { d.ter = ter.join(''); d.alt = alt.join(''); },
  };
}
const wpos = (d, gx, gy) => [(gx + 0.5) * CELL - d.w * CELL / 2, (gy + 0.5) * CELL - d.h * CELL / 2];

// Floresta com rio, ponte e acampamento
export function floresta() {
  const d = emptyDoc(44, 30, 'grama'); const P = painter(d); const r = rng(11);
  const river = (y) => 14 + Math.sin(y / 5) * 4 + Math.sin(y / 2.3) * 1.2;
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const n = fbm(x / 6, y / 6, 1); const rx = river(y) + (y - 15) * 0.15 + 4; const dist = Math.abs(x - rx);
    if (dist < 1.6) P.set(x, y, 'aguafunda'); else if (dist < 2.8) P.set(x, y, 'agua'); else if (dist < 3.6) P.set(x, y, n > 0.5 ? 'pedra' : 'areia');
    else if (n > 0.62) P.set(x, y, 'grama2'); else if (n < 0.3) P.set(x, y, 'folhas');
  }
  for (let x = 0; x < d.w; x++) { const y = 21 + Math.round(Math.sin(x / 4) * 1.5); if (P.get(x, y) < MI.agua) { P.set(x, y, 'trilha'); P.set(x, y + 1, 'trilha'); } }
  for (let y = 0; y <= d.h; y++) for (let x = 0; x <= d.w; x++) { const n = fbm(x / 9, y / 9, 3); P.alt(x, y, n > 0.6 ? (n - 0.6) * 10 : 0); }
  P.done();
  const add = (a, gx, gy, extra = {}) => { const [x, z] = wpos(d, gx, gy); d.objs.push({ id: id(r), a, x: x + (r() - 0.5) * 0.8, z: z + (r() - 0.5) * 0.8, r: r() * 6.28, s: 0.85 + r() * 0.35, ...extra }); };
  for (let i = 0; i < 70; i++) { const gx = Math.floor(r() * d.w), gy = Math.floor(r() * d.h); const rx = river(gy) + (gy - 15) * 0.15 + 4; if (Math.abs(gx - rx) < 4.5 || (gy > 18 && gy < 25 && gx > 4 && gx < 14)) continue; if (gy > 19 && gy < 24) continue; add(r() < 0.45 ? 'pinheiro' : r() < 0.6 ? 'carvalho' : 'arvore', gx, gy); }
  for (let i = 0; i < 45; i++) { const gx = Math.floor(r() * d.w), gy = Math.floor(r() * d.h); const rx = river(gy) + (gy - 15) * 0.15 + 4; if (Math.abs(gx - rx) < 3) continue; add(['arbusto', 'samambaia', 'moita', 'flores', 'capim'][Math.floor(r() * 5)], gx, gy, { s: 0.8 + r() * 0.6 }); }
  for (let i = 0; i < 14; i++) { const gy = Math.floor(r() * d.h); const rx = Math.round(river(gy) + (gy - 15) * 0.15 + 4); add(r() < 0.5 ? 'pedra' : 'rochedo', rx + (r() < 0.5 ? -3 : 3), gy, { s: 0.7 + r() * 0.8 }); }
  add('rochasmusgo', 36, 6); add('toco', 30, 4); add('tronco', 8, 9);
  { const gy = 22; const rx = river(gy) + (gy - 15) * 0.15 + 4; const [x, z] = wpos(d, rx, gy); d.objs.push({ id: id(r), a: 'ponte', x, z, r: 0, s: 1 }); }
  // acampamento
  add('fogueira', 9, 22, { r: 0, s: 1 }); add('tenda', 6, 20, { r: 0.6 }); add('tenda', 12, 19, { r: -0.4, cor: '#3f6a8a' }); add('barril', 11, 24); add('caixa', 7, 25); add('tronco', 9, 24.5, { r: 0.2 });
  d.clima = { hora: 16.5, tempo: 'limpo', vento: 0.4, nevoa: 0.2 };
  d.nome = 'Floresta do Rio Claro';
  return d;
}

// Vale nevado com pinheiros, lago congelado e ruínas
export function neve() {
  const d = emptyDoc(44, 30, 'neve'); const P = painter(d); const r = rng(29);
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    const n = fbm(x / 7, y / 7, 5); const lake = Math.hypot((x - 30) / 7, (y - 9) / 5);
    if (lake < 0.75) P.set(x, y, 'aguafunda'); else if (lake < 1) P.set(x, y, 'agua'); else if (n > 0.66) P.set(x, y, 'rocha'); else if (n < 0.25) P.set(x, y, 'cascalho');
  }
  for (let y = 0; y < d.h; y++) { const x = Math.round(10 + Math.sin(y / 4) * 3); P.set(x, y, 'trilha'); P.set(x + 1, y, 'trilha'); }
  for (let y = 0; y <= d.h; y++) for (let x = 0; x <= d.w; x++) { const n = fbm(x / 8, y / 8, 9); const edge = Math.max(0, 1 - Math.min(x, d.w - x, y, d.h - y) / 6); P.alt(x, y, Math.max(0, (n - 0.45) * 8) + edge * 3 * n); }
  P.done();
  const add = (a, gx, gy, extra = {}) => { const [x, z] = wpos(d, gx, gy); d.objs.push({ id: id(r), a, x: x + (r() - 0.5) * 0.8, z: z + (r() - 0.5) * 0.8, r: r() * 6.28, s: 0.8 + r() * 0.45, ...extra }); };
  for (let i = 0; i < 85; i++) { const gx = Math.floor(r() * d.w), gy = Math.floor(r() * d.h); const lake = Math.hypot((gx - 30) / 7, (gy - 9) / 5); const tx = 10 + Math.sin(gy / 4) * 3; if (lake < 1.25 || Math.abs(gx - tx) < 2.5 || (gx > 15 && gx < 24 && gy > 17 && gy < 26)) continue; add(r() < 0.85 ? 'pinheironeve' : 'arvoremorta', gx, gy); }
  for (let i = 0; i < 16; i++) add(r() < 0.5 ? 'rochedo' : 'pedra', Math.floor(r() * d.w), Math.floor(r() * d.h), { s: 0.6 + r() });
  // ruínas no centro
  add('ruina', 17, 19, { r: 0, s: 1 }); add('ruina', 22, 21, { r: Math.PI / 2, s: 1 }); add('coluna', 18, 23, { r: 0, s: 1 }); add('coluna', 21, 18, { s: 0.7 }); add('estatua', 19.5, 21, { r: 0.5, s: 1 }); add('tocha', 16, 22, { s: 1 }); add('tocha', 23, 19, { s: 1 }); add('bau', 20, 22.5, { s: 1 });
  d.clima = { hora: 10, tempo: 'neve', vento: 0.55, nevoa: 0.35 };
  d.nome = 'Vale Gelado';
  return d;
}

// Masmorra: salas e corredores com tochas
export function masmorra() {
  const d = emptyDoc(40, 28, 'abismo'); const P = painter(d); const r = rng(5);
  const rooms = [[3, 3, 9, 7], [17, 2, 9, 8], [30, 4, 7, 7], [4, 16, 10, 9], [19, 15, 12, 10], [33, 17, 5, 7]];
  const floor = (x0, y0, w, h, m = 'masmorra') => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) P.set(x, y, m); };
  rooms.forEach(([x, y, w, h]) => floor(x, y, w, h));
  const hall = (x0, y0, x1, y1) => { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) { P.set(x, y0, 'calcada'); P.set(x, y0 + 1, 'calcada'); } for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) { P.set(x1, y, 'calcada'); P.set(x1 + 1, y, 'calcada'); } };
  hall(11, 6, 17, 6); hall(25, 6, 30, 7); hall(8, 9, 8, 16); hall(13, 19, 19, 19); hall(30, 20, 33, 20); hall(22, 9, 22, 15);
  floor(22, 18, 6, 4, 'agua'); floor(23, 19, 4, 2, 'aguafunda'); floor(31, 6, 3, 3, 'lava');
  P.done();
  const add = (a, gx, gy, extra = {}) => { const [x, z] = wpos(d, gx, gy); d.objs.push({ id: id(r), a, x, z, r: 0, s: 1, ...extra }); };
  // paredes em volta das salas (pedaços de 3 m = 2 quadrados)
  const ter = (x, y) => (x < 0 || y < 0 || x >= d.w || y >= d.h) ? MI.abismo : d.ter.charCodeAt(y * d.w + x) - 65;
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    if (ter(x, y) === MI.abismo) continue;
    if (ter(x, y - 1) === MI.abismo && x % 2 === 0) add('paredemasmorra', x + 0.5, y - 0.3, { r: 0, l: 'estruturas' });
    if (ter(x, y + 1) === MI.abismo && x % 2 === 0) add('paredemasmorra', x + 0.5, y + 0.3, { r: 0 });
    if (ter(x - 1, y) === MI.abismo && y % 2 === 0) add('paredemasmorra', x - 0.3, y + 0.5, { r: Math.PI / 2 });
    if (ter(x + 1, y) === MI.abismo && y % 2 === 0) add('paredemasmorra', x + 0.3, y + 0.5, { r: Math.PI / 2 });
  }
  add('tocha', 4, 4); add('tocha', 10, 4); add('tocha', 18, 3); add('tocha', 24, 3); add('tocha', 5, 17); add('tocha', 12, 17); add('tocha', 20, 16); add('tocha', 29, 16); add('tocha', 34, 18);
  add('bau', 35, 22, { r: Math.PI }); add('barris', 4.5, 9); add('caixa', 6, 9, { r: 0.3 }); add('caixalonga', 25, 9, { r: 1.2 }); add('mesa', 7, 6, { r: 0.1 }); add('cadeira', 7, 7.2, { r: 3.1 }); add('coluna', 20, 4); add('coluna', 24, 4); add('coluna', 20, 8); add('coluna', 24, 8);
  add('estatua', 22, 5, { r: Math.PI }); add('portal', 8.5, 21, { r: 0 }); add('cristal', 33, 8); add('lapide', 21, 23); add('lapide', 23, 23.5, { r: 0.2 }); add('vaso', 13, 23); add('balde', 30, 23);
  d.clima = { hora: 23, tempo: 'limpo', vento: 0.1, nevoa: 0.25 };
  d.nome = 'Catacumbas Esquecidas'; d.grade = 1;
  return d;
}
export const PRESETS = [{ k: 'floresta', n: 'Floresta com rio', fn: floresta }, { k: 'neve', n: 'Vale nevado', fn: neve }, { k: 'masmorra', n: 'Masmorra', fn: masmorra }, { k: 'vazio', n: 'Mapa em branco', fn: () => Object.assign(emptyDoc(40, 28, 'grama'), { nome: 'Mapa novo' }) }];
export function teste() { const d = emptyDoc(36, 8, 'grama'); const P = painter(d); for (let y = 0; y < 8; y++) for (let x = 0; x < 36; x++) P.set(x, y, MATS_K[Math.floor(x / 2)]); P.done(); d.clima = { hora: 12, tempo: 'limpo', vento: 0.2, nevoa: 0 }; return d; }
import { MATS } from './assets.js'; const MATS_K = MATS.map(m => m.k);
