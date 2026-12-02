// Mapa Vivo: materiais do chão e biblioteca de peças (árvores, pedras, construções, luzes...)
// Texturas e modelos reais: Poly Haven (CC0, uso livre). Árvores e construções: geradas aqui.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

export const CELL = 1.5; // 1 quadrado da grade = 1,5 m

// Materiais do chão. A ordem é o número salvo no mapa: só acrescente no fim.
export const MATS = [
  { k: 'grama', n: 'Grama', i: '🟩', tex: 'grama', tint: [0.72, 1.0, 0.5], rep: 3 },
  { k: 'grama2', n: 'Grama seca', i: '🌾', tex: 'grama2', tint: [1.0, 1.0, 0.82], rep: 3 },
  { k: 'terra', n: 'Terra', i: '🟫', tex: 'terra', tint: [1, 1, 1], rep: 3 },
  { k: 'trilha', n: 'Trilha', i: '🥾', tex: 'trilha', tint: [1, 0.97, 0.9], rep: 3 },
  { k: 'areia', n: 'Areia', i: '🏖️', tex: 'areia', tint: [1.05, 1.0, 0.9], rep: 3 },
  { k: 'pedra', n: 'Pedras', i: '🪨', tex: 'pedra', tint: [1, 1, 1], rep: 3 },
  { k: 'rocha', n: 'Rocha', i: '⛰️', tex: 'rocha', tint: [0.9, 0.88, 0.86], rep: 3 },
  { k: 'neve', n: 'Neve', i: '❄️', tex: 'neve', tint: [1.05, 1.07, 1.12], rep: 3 },
  { k: 'lama', n: 'Lama', i: '💩', tex: 'lama', tint: [0.9, 0.85, 0.8], rep: 3 },
  { k: 'folhas', n: 'Folhas', i: '🍂', tex: 'folhas', tint: [1, 1, 1], rep: 3 },
  { k: 'calcada', n: 'Calçamento', i: '🧱', tex: 'calcada', tint: [0.95, 0.95, 0.95], rep: 2 },
  { k: 'masmorra', n: 'Piso de masmorra', i: '⬛', tex: 'masmorra', tint: [0.55, 0.53, 0.52], rep: 2 },
  { k: 'madeira', n: 'Assoalho', i: '🪵', tex: 'madeira', tint: [0.78, 0.55, 0.36], rep: 2 },
  { k: 'cascalho', n: 'Cascalho', i: '⚪', tex: 'cascalho', tint: [1, 1, 1], rep: 3 },
  { k: 'agua', n: 'Água', i: '🌊', tex: 'areia', tint: [0.55, 0.6, 0.55], rep: 3, agua: 1 },
  { k: 'aguafunda', n: 'Água funda', i: '🔵', tex: 'pedra', tint: [0.35, 0.4, 0.4], rep: 3, agua: 2 },
  { k: 'lava', n: 'Lava', i: '🌋', tex: 'rocha', tint: [0.25, 0.18, 0.16], rep: 3, lava: 1 },
  { k: 'abismo', n: 'Abismo / vazio', i: '🕳️', tex: 'rocha', tint: [0.08, 0.08, 0.1], rep: 3, vazio: 1 },
];
export const MI = Object.fromEntries(MATS.map((m, i) => [m.k, i]));

// Camadas: cada peça mora numa. Dá para esconder ou travar a camada inteira.
export const LAYERS = [
  { k: 'chao', n: 'Chão e água', i: '🟫' },
  { k: 'vegetacao', n: 'Vegetação', i: '🌳' },
  { k: 'pedras', n: 'Pedras e terreno', i: '🪨' },
  { k: 'estruturas', n: 'Construções', i: '🏰' },
  { k: 'objetos', n: 'Objetos', i: '📦' },
  { k: 'luzes', n: 'Luzes e magia', i: '🔥' },
  { k: 'fichas', n: 'Fichas e bonecos', i: '🧍' },
];

const PH = 'assets/mod/';
const g = (n) => PH + n + '/' + n + '.gltf';
// Biblioteca. sz = tamanho em metros do lado maior (ou altura com 'h'). cor = pode tingir.
export const CATALOG = [
  // vegetação
  { k: 'carvalho', n: 'Árvore grande', i: '🌳', l: 'vegetacao', proc: 'tree', sz: 7, h: 1, cor: '#9ccc62' },
  { k: 'arvore', n: 'Árvore', i: '🌳', l: 'vegetacao', proc: 'tree', sz: 5, h: 1, cor: '#b4d870', v: 1 },
  { k: 'pinheiro', n: 'Pinheiro', i: '🌲', l: 'vegetacao', proc: 'pine', sz: 7, h: 1, cor: '#6a9a5a' },
  { k: 'pinheironeve', n: 'Pinheiro com neve', i: '🎄', l: 'vegetacao', proc: 'pine', sz: 7, h: 1, cor: '#6a9a5a', neve: 1 },
  { k: 'arvoremorta', n: 'Árvore morta', i: '🪾', l: 'vegetacao', proc: 'dead', sz: 5, h: 1, cor: '#4a3a2c' },
  { k: 'outono', n: 'Árvore de outono', i: '🍁', l: 'vegetacao', proc: 'tree', sz: 5, h: 1, cor: '#f08a3a', v: 2 },
  { k: 'arbusto', n: 'Arbusto', i: '🌿', l: 'vegetacao', url: g('shrub_03'), sz: 1.6, h: 1, cor: '#ffffff', wind: 1 },
  { k: 'moita', n: 'Moita baixa', i: '🌱', l: 'vegetacao', url: g('shrub_04'), sz: 1.8, cor: '#ffffff', wind: 1 },
  { k: 'samambaia', n: 'Samambaia', i: '🌿', l: 'vegetacao', url: g('fern_02'), sz: 1.3, cor: '#ffffff', wind: 1 },
  { k: 'flores', n: 'Flores', i: '🌸', l: 'vegetacao', proc: 'flowers', sz: 1.5, cor: '#e85a8a' },
  { k: 'capim', n: 'Capim alto', i: '🌾', l: 'vegetacao', proc: 'grass', sz: 1.5, cor: '#8aa84a' },
  { k: 'toco', n: 'Toco', i: '🪵', l: 'vegetacao', url: g('tree_stump_01'), sz: 1.4 },
  { k: 'tronco', n: 'Tronco caído', i: '🪵', l: 'vegetacao', url: g('dead_quiver_trunk'), sz: 3, rx: 1 },
  // pedras
  { k: 'pedra', n: 'Pedra', i: '🪨', l: 'pedras', url: g('rock_07'), sz: 1.6 },
  { k: 'rochedo', n: 'Rochedo', i: '🪨', l: 'pedras', url: g('rock_09'), sz: 3.5 },
  { k: 'pedregulho', n: 'Pedregulho', i: '⚫', l: 'pedras', url: g('stone_01'), sz: 0.9 },
  { k: 'rochasmusgo', n: 'Rochas com musgo', i: '🗿', l: 'pedras', url: g('rock_moss_set_01'), sz: 4 },
  { k: 'cristal', n: 'Cristal mágico', i: '💎', l: 'luzes', proc: 'crystal', sz: 1.6, h: 1, cor: '#5ad1ff', luz: 1 },
  // construções
  { k: 'casa', n: 'Casa', i: '🏠', l: 'estruturas', proc: 'house', sz: 6, cor: '#c9b28a' },
  { k: 'casagrande', n: 'Casa grande', i: '🏡', l: 'estruturas', proc: 'house', sz: 9, cor: '#b9a27a', big: 1 },
  { k: 'torre', n: 'Torre', i: '🗼', l: 'estruturas', proc: 'tower', sz: 4.5, cor: '#8d8679' },
  { k: 'muro', n: 'Muro de pedra', i: '🧱', l: 'estruturas', proc: 'wall', sz: 4.5, cor: '#9a9488' },
  { k: 'paredemasmorra', n: 'Parede de masmorra', i: '⬛', l: 'estruturas', proc: 'dwall', sz: 3, cor: '#6a6560' },
  { k: 'ruina', n: 'Ruína', i: '🏚️', l: 'estruturas', proc: 'ruin', sz: 4.5, cor: '#9a9488' },
  { k: 'cerca', n: 'Cerca', i: '🚧', l: 'estruturas', proc: 'fence', sz: 3, cor: '#7a5434' },
  { k: 'ponte', n: 'Ponte de madeira', i: '🌉', l: 'estruturas', proc: 'bridge', sz: 7.5, cor: '#7a5434' },
  { k: 'escada', n: 'Escada', i: '🪜', l: 'estruturas', proc: 'stairs', sz: 3, cor: '#8a847a' },
  { k: 'coluna', n: 'Coluna', i: '🏛️', l: 'estruturas', proc: 'column', sz: 4, h: 1, cor: '#cfc6b4' },
  { k: 'poco', n: 'Poço', i: '⛲', l: 'estruturas', proc: 'well', sz: 2.4, cor: '#8a847a' },
  { k: 'tenda', n: 'Tenda', i: '⛺', l: 'estruturas', proc: 'tent', sz: 3.5, cor: '#a8452f' },
  { k: 'lapide', n: 'Lápide', i: '🪦', l: 'estruturas', proc: 'grave', sz: 1.1, h: 1, cor: '#8a8a86' },
  { k: 'portao', n: 'Portão de castelo', i: '🚪', l: 'estruturas', url: g('large_castle_door'), sz: 4, h: 1 },
  { k: 'forte', n: 'Forte', i: '🏰', l: 'estruturas', url: g('modular_fort_01'), sz: 20 },
  { k: 'pier', n: 'Píer', i: '⚓', l: 'estruturas', url: g('modular_wooden_pier'), sz: 7 },
  { k: 'navio', n: 'Navio', i: '⛵', l: 'estruturas', url: g('dutch_ship_medium'), sz: 22, boia: 1 },
  { k: 'estatua', n: 'Estátua', i: '🗿', l: 'estruturas', url: g('gothic_statue'), sz: 2.6, h: 1 },
  { k: 'estatuacavalo', n: 'Estátua de cavalo', i: '🐎', l: 'estruturas', url: g('horse_statue_01'), sz: 3, h: 1 },
  { k: 'canhao', n: 'Canhão', i: '💣', l: 'objetos', url: g('cannon_01'), sz: 2.3 },
  // objetos
  { k: 'bau', n: 'Baú do tesouro', i: '🧰', l: 'objetos', url: g('treasure_chest'), sz: 1 },
  { k: 'barril', n: 'Barril', i: '🛢️', l: 'objetos', url: g('wine_barrel_01'), sz: 0.9, h: 1 },
  { k: 'barris', n: 'Barris', i: '🛢️', l: 'objetos', url: g('wooden_barrels_01'), sz: 1 },
  { k: 'caixa', n: 'Caixote', i: '📦', l: 'objetos', url: g('wooden_crate_01'), sz: 0.85 },
  { k: 'caixalonga', n: 'Caixote longo', i: '📦', l: 'objetos', url: g('wooden_crate_02'), sz: 1.2 },
  { k: 'mesa', n: 'Mesa', i: '🪑', l: 'objetos', url: g('WoodenTable_01'), sz: 1.8 },
  { k: 'mesaredonda', n: 'Mesa redonda', i: '⭕', l: 'objetos', url: g('round_wooden_table_02'), sz: 1 },
  { k: 'cadeira', n: 'Cadeira', i: '🪑', l: 'objetos', url: g('painted_wooden_chair_01'), sz: 0.95, h: 1 },
  { k: 'balde', n: 'Balde', i: '🪣', l: 'objetos', url: g('wooden_bucket_01'), sz: 0.4 },
  { k: 'vaso', n: 'Vaso', i: '🏺', l: 'objetos', url: g('ceramic_vase_01'), sz: 0.5, h: 1 },
  // luzes
  { k: 'fogueira', n: 'Fogueira', i: '🔥', l: 'luzes', url: g('stone_fire_pit'), sz: 1.5, fogo: 1, luz: 1, cor: '#ff8a3a' },
  { k: 'tocha', n: 'Tocha', i: '🕯️', l: 'luzes', proc: 'torch', sz: 2, h: 1, fogo: 1, luz: 1, cor: '#ffa04a' },
  { k: 'lanterna', n: 'Lanterna', i: '🏮', l: 'luzes', url: g('wooden_lantern_01'), sz: 0.55, h: 1, luz: 1, cor: '#ffc06a' },
  { k: 'portal', n: 'Portal mágico', i: '🌀', l: 'luzes', proc: 'portal', sz: 3, h: 1, cor: '#7a5bff', luz: 1 },
];
export const CAT = Object.fromEntries(CATALOG.map(c => [c.k, c]));

// ---------- texturas ----------
const tl = new THREE.TextureLoader();
const texCache = {};
export function tex(name, rep = 1, srgb = true) {
  const key = name + rep + srgb;
  if (texCache[key]) return texCache[key];
  const t = tl.load('assets/tex/' + name + '.jpg');
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return (texCache[key] = t);
}
export const leafTex = (() => { let t; return () => t || (t = Object.assign(tl.load(PH + 'shrub_03/textures/shrub_03_diff_1k.png'), { colorSpace: THREE.SRGBColorSpace })); })();

// ---------- vento nas folhas (vértices balançam conforme a altura) ----------
export const WIND = { t: { value: 0 }, f: { value: 0.4 } };
export function windify(mat, k = 1) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = WIND.t; sh.uniforms.uW = WIND.f;
    sh.vertexShader = 'uniform float uT; uniform float uW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 wp = modelMatrix * vec4(transformed, 1.0); float hh = max(0.0, transformed.y) * ${k.toFixed(2)};
        float s = sin(uT * 1.7 + wp.x * 0.45 + wp.z * 0.3) + 0.5 * sin(uT * 3.1 + wp.z * 0.9);
        transformed.x += s * hh * 0.035 * (0.3 + uW * 1.6); transformed.z += cos(uT * 1.3 + wp.x * 0.7) * hh * 0.02 * (0.3 + uW * 1.6); }`);
  };
  mat.customProgramCacheKey = () => 'wind' + k;
  return mat;
}

// ---------- geradores ----------
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s), s ^= s + Math.imul(s ^ (s >>> 7), 61 | s), ((s ^ (s >>> 14)) >>> 0) / 4294967296)); }
const shadowAll = (o) => o.traverse(k => { if (k.isMesh) { k.castShadow = true; k.receiveShadow = true; } });
function texMat(name, rep, color = '#ffffff', extra = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ map: tex(name + '_d', rep), normalMap: tex(name + '_n', rep, false), color, roughness: 0.92 }, extra));
}
// cópia de geometria com UVs escaladas (para repetir a textura conforme o tamanho real)
function boxUV(w, h, d, s = 1) {
  const geo = new THREE.BoxGeometry(w, h, d); const uv = geo.attributes.uv; const n = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [a, b] = ax > 0.5 ? [d, h] : ay > 0.5 ? [w, d] : [w, h];
    uv.setXY(i, uv.getX(i) * a / s, uv.getY(i) * b / s);
  }
  return geo;
}

const leafMats = {};
function leafMat(color) {
  if (leafMats[color]) return leafMats[color];
  const m = windify(new THREE.MeshStandardMaterial({ map: leafTex(), color, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 }), 1);
  return (leafMats[color] = m);
}
const depthLeaf = () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex(), alphaTest: 0.45 });
function cards(n, place, size, r) {
  const gs = [];
  for (let i = 0; i < n; i++) {
    const s = size * (0.75 + r() * 0.5); const p = new THREE.PlaneGeometry(s, s);
    p.rotateY(r() * Math.PI); p.rotateX((r() - 0.5) * 1.2); p.rotateZ((r() - 0.5) * 1.2);
    const [x, y, z] = place(i); p.translate(x, y, z); gs.push(p);
  }
  return mergeGeometries(gs);
}
function trunkGeo(h, r0, r1, bend, r) {
  const seg = 6, geo = new THREE.CylinderGeometry(r1, r0, h, 8, seg, false); geo.translate(0, h / 2, 0);
  const p = geo.attributes.position; const bx = (r() - 0.5) * bend, bz = (r() - 0.5) * bend;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h; p.setX(i, p.getX(i) + bx * t * t); p.setZ(i, p.getZ(i) + bz * t * t); }
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * h / 1.5);
  geo.computeVertexNormals(); return geo;
}
const procCache = {};
function procTree(kind, color, seed, opt = {}) {
  const r = rnd(seed); const G = new THREE.Group();
  const bark = texMat('casca', 1, kind === 'dead' ? '#8a7a6a' : '#9a8676');
  if (kind === 'tree') {
    const h = 3.2 + r() * 0.8; const tr = new THREE.Mesh(trunkGeo(h, 0.42, 0.22, 0.6, r), bark); G.add(tr);
    // galhos
    const br = []; for (let i = 0; i < 5; i++) { const b = trunkGeo(1.8, 0.14, 0.05, 0.5, r); b.rotateZ(0.7 + r() * 0.5); b.rotateY(i / 5 * Math.PI * 2 + r()); b.translate(0, h * (0.55 + r() * 0.3), 0); br.push(b); }
    G.add(new THREE.Mesh(mergeGeometries(br), bark));
    // copa: miolo escuro + folhas em cartões
    const blobs = 6 + Math.floor(r() * 3); const C = [];
    for (let i = 0; i < blobs; i++) { const a = r() * 6.28, d = r() * 1.4; C.push([Math.cos(a) * d, h + 0.6 + r() * 1.6, Math.sin(a) * d]); }
    const coreG = mergeGeometries(C.map(([x, y, z]) => { const s = new THREE.IcosahedronGeometry(1.1 + r() * 0.4, 1); s.translate(x, y, z); return s; }));
    const core = new THREE.Mesh(coreG, windify(new THREE.MeshStandardMaterial({ map: tex('folhas_d', 2), color: new THREE.Color(color).multiplyScalar(0.8), roughness: 1 }), 1));
    G.add(core);
    const lc = cards(260, (i) => { const c = C[i % C.length]; const a = r() * 6.28, b = Math.acos(2 * r() - 1), d = 1.0 + r() * 0.7; return [c[0] + Math.sin(b) * Math.cos(a) * d, c[1] + Math.cos(b) * d * 0.8, c[2] + Math.sin(b) * Math.sin(a) * d]; }, 1.15, r);
    const leaves = new THREE.Mesh(lc, leafMat(color)); leaves.customDepthMaterial = depthLeaf(); G.add(leaves);
  } else if (kind === 'pine') {
    const h = 6 + r(); G.add(new THREE.Mesh(trunkGeo(h, 0.3, 0.08, 0.15, r), bark));
    const tiers = 6; const lt = leafTex().clone(); lt.wrapS = lt.wrapT = THREE.RepeatWrapping; lt.repeat.set(5, 1.2);
    const tm = windify(new THREE.MeshStandardMaterial({ map: lt, color, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), 1);
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: lt, alphaTest: 0.4 });
    const solid = windify(new THREE.MeshStandardMaterial({ map: tex('folhas_d', 2), color: new THREE.Color(color).multiplyScalar(0.7), roughness: 1 }), 1);
    const gs = [], ss = [];
    for (let L = 0; L < tiers; L++) {
      const t = L / tiers; const rad = (1 - t) * 2.3 + 0.45; const th = 1.6 - t * 0.5; const y = 1.2 + t * (h - 1.6);
      const c = new THREE.ConeGeometry(rad, th, 14, 2, true); c.rotateY(r() * 6); c.translate(0, y + th / 2, 0);
      const p = c.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (Math.sin(i * 12.9898) * 0.5) * 0.12; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      gs.push(c); const s2 = new THREE.ConeGeometry(rad * 0.82, th * 0.9, 12, 1, false); s2.translate(0, y + th * 0.45, 0); ss.push(s2);
    }
    const lm = new THREE.Mesh(mergeGeometries(gs), tm); lm.customDepthMaterial = dm; G.add(lm); G.add(new THREE.Mesh(mergeGeometries(ss), solid));
    if (opt.neve) {
      const sg = []; for (let L = 0; L < tiers; L++) { const t = L / tiers; const rad = (1 - t) * 2.3 + 0.45; const th = 1.6 - t * 0.5; const c = new THREE.ConeGeometry(rad * 0.62, th * 0.45, 14, 1, true); c.translate(0, 1.2 + t * (h - 1.6) + th * 0.72, 0); sg.push(c); }
      const st = leafTex().clone(); st.wrapS = st.wrapT = THREE.RepeatWrapping; st.repeat.set(3, 0.8); st.offset.set(0.37, 0.2);
      G.add(new THREE.Mesh(mergeGeometries(sg), windify(new THREE.MeshStandardMaterial({ map: tex('neve_d', 1), color: '#f2f6ff', roughness: 0.8, side: THREE.DoubleSide }), 1)));
    }
  } else if (kind === 'dead') {
    const h = 3.6 + r(); G.add(new THREE.Mesh(trunkGeo(h, 0.35, 0.1, 0.8, r), bark));
    const br = []; for (let i = 0; i < 7; i++) { const b = trunkGeo(1.2 + r() * 1.3, 0.12, 0.02, 0.9, r); b.rotateZ(0.5 + r() * 0.8); b.rotateY(r() * 6.28); b.translate(0, h * (0.4 + r() * 0.55), 0); br.push(b); }
    G.add(new THREE.Mesh(mergeGeometries(br), bark));
  }
  shadowAll(G); return G;
}
function procFlowers(color, seed) {
  const r = rnd(seed); const G = new THREE.Group();
  const stems = cards(26, () => [(r() - 0.5) * 1.3, 0.25, (r() - 0.5) * 1.3], 0.6, r);
  const sm = new THREE.Mesh(stems, leafMat('#5c8a3a')); G.add(sm);
  const pg = []; for (let i = 0; i < 22; i++) { const s = new THREE.IcosahedronGeometry(0.07 + r() * 0.05, 0); s.translate((r() - 0.5) * 1.3, 0.35 + r() * 0.25, (r() - 0.5) * 1.3); pg.push(s); }
  G.add(new THREE.Mesh(mergeGeometries(pg), windify(new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0.12 }), 1)));
  shadowAll(G); return G;
}
function procGrass(color, seed) {
  const r = rnd(seed); const G = new THREE.Group();
  const m = new THREE.Mesh(cards(40, () => [(r() - 0.5) * 1.4, 0.35, (r() - 0.5) * 1.4], 0.8, r), leafMat(color)); m.customDepthMaterial = depthLeaf(); G.add(m); return G;
}
function procHouse(color, big) {
  const G = new THREE.Group(); const W = big ? 8 : 5.5, D = big ? 6 : 4.5, H = big ? 3.4 : 2.8;
  const walls = new THREE.Mesh(boxUV(W, H, D, 2), texMat('parede', 1, color)); walls.position.y = H / 2; G.add(walls);
  const wood = texMat('madeira', 1, '#6a4a30');
  const beams = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const b = boxUV(0.3, H + 0.1, 0.3, 1); b.translate(sx * W / 2, H / 2, sz * D / 2); beams.push(b); }
  const b1 = boxUV(W + 0.3, 0.25, 0.3, 1); b1.translate(0, H, D / 2); beams.push(b1); const b2 = b1.clone(); b2.translate(0, 0, -D); beams.push(b2);
  G.add(new THREE.Mesh(mergeGeometries(beams), wood));
  // telhado de duas águas
  const rh = D * 0.45; const roofM = texMat('telhado', 1, '#b88a7a', { side: THREE.DoubleSide });
  const run = D / 2 + 0.5, slope = Math.hypot(run, rh), ang = Math.atan2(rh, run);
  for (const sd of [-1, 1]) { const p = new THREE.Mesh(boxUV(W + 0.9, 0.18, slope + 0.1, 2.2), roofM); p.rotation.x = sd * ang; p.position.set(0, H + rh / 2 + 0.05, sd * run / 2); G.add(p); }
  const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, rh)]);
  for (const s of [-1, 1]) { const gm = new THREE.Mesh(new THREE.ShapeGeometry(tri), texMat('parede', 0.4, color, { side: THREE.DoubleSide })); gm.rotation.y = Math.PI / 2; gm.position.set(s * W / 2, H, 0); G.add(gm); }
  const door = new THREE.Mesh(boxUV(1, 1.9, 0.12, 1), wood); door.position.set(0, 0.95, D / 2 + 0.05); G.add(door);
  const winM = new THREE.MeshStandardMaterial({ color: '#2a1a0a', emissive: '#ffb050', emissiveIntensity: 0 }); G.userData.windows = winM;
  for (const x of [-W / 3, W / 3]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), winM); w.position.set(x, H * 0.6, D / 2 + 0.05); G.add(w); const w2 = w.clone(); w2.position.z = -D / 2 - 0.05; G.add(w2); }
  const ch = new THREE.Mesh(boxUV(0.7, 2, 0.7, 1), texMat('tijolo', 1)); ch.position.set(W / 3, H + rh * 0.6, -D / 5); G.add(ch);
  shadowAll(G); return G;
}
function procTower(color) {
  const G = new THREE.Group(); const R = 2, H = 9;
  const cyl = new THREE.CylinderGeometry(R, R * 1.1, H, 20); const uv = cyl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 4);
  const t = new THREE.Mesh(cyl, texMat('tijolo', 1, color)); t.position.y = H / 2; G.add(t);
  const crown = []; for (let i = 0; i < 12; i++) { const b = boxUV(0.6, 0.7, 0.6, 1); const a = i / 12 * 6.28; b.translate(Math.cos(a) * R * 1.05, H + 0.35, Math.sin(a) * R * 1.05); crown.push(b); }
  G.add(new THREE.Mesh(mergeGeometries(crown), texMat('tijolo', 1, color)));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(R * 1.3, 3.5, 20), texMat('telhado', 3, '#7a7aa0')); roof.position.y = H + 2.4; G.add(roof);
  shadowAll(G); return G;
}
function procWall(color, kind) {
  const G = new THREE.Group();
  if (kind === 'dwall') { const m = new THREE.Mesh(boxUV(3, 3.2, 0.6, 1.5), texMat('parede', 1, color)); m.position.y = 1.6; G.add(m); }
  else if (kind === 'ruin') {
    const m = texMat('tijolo', 1, color); const r = rnd(7);
    for (let i = 0; i < 4; i++) { const h = 0.6 + r() * 2.2; const b = new THREE.Mesh(boxUV(1.1, h, 0.6, 1.2), m); b.position.set(-1.7 + i * 1.13, h / 2, 0); b.rotation.z = (r() - 0.5) * 0.06; G.add(b); }
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(boxUV(0.4, 0.3, 0.35, 1), m); b.position.set((r() - 0.5) * 4, 0.15, 0.6 + r() * 0.8); b.rotation.y = r() * 3; G.add(b); }
  } else { const m = new THREE.Mesh(boxUV(4.5, 1.8, 0.7, 1.4), texMat('tijolo', 1, color)); m.position.y = 0.9; G.add(m); }
  shadowAll(G); return G;
}
function procFence(color) {
  const G = new THREE.Group(); const m = texMat('madeira', 1, color); const gs = [];
  for (let i = 0; i < 4; i++) { const p = boxUV(0.14, 1.1, 0.14, 1); p.translate(-1.5 + i, 0.55, 0); gs.push(p); }
  for (const y of [0.45, 0.85]) { const r = boxUV(3.1, 0.1, 0.06, 1); r.translate(0, y, 0); gs.push(r); }
  G.add(new THREE.Mesh(mergeGeometries(gs), m)); shadowAll(G); return G;
}
function procBridge(color) {
  const G = new THREE.Group(); const m = texMat('madeira', 1, color); const gs = [];
  for (let i = 0; i < 24; i++) { const p = boxUV(0.28, 0.08, 2.4, 1); const x = -3.6 + i * 0.31; p.translate(x, 0.55 + Math.cos(x / 3.8 * Math.PI / 2) * 0.5, 0); gs.push(p); }
  for (const z of [-1.15, 1.15]) { for (let i = 0; i < 6; i++) { const p = boxUV(0.12, 1.0, 0.12, 1); const x = -3.5 + i * 1.4; p.translate(x, 1.0 + Math.cos(x / 3.8 * Math.PI / 2) * 0.5, z); gs.push(p); } const r = boxUV(7.4, 0.1, 0.1, 1); r.translate(0, 1.6, z); gs.push(r); }
  G.add(new THREE.Mesh(mergeGeometries(gs), m)); shadowAll(G); return G;
}
function procStairs(color) {
  const G = new THREE.Group(); const gs = []; for (let i = 0; i < 6; i++) { const b = boxUV(2.4, 0.3 * (i + 1), 0.45, 1); b.translate(0, 0.15 * (i + 1), -1.2 + i * 0.45); gs.push(b); }
  G.add(new THREE.Mesh(mergeGeometries(gs), texMat('calcada', 1, color))); shadowAll(G); return G;
}
function procColumn(color) {
  const G = new THREE.Group(); const m = texMat('masmorra', 1, color);
  const c = new THREE.CylinderGeometry(0.4, 0.45, 3.6, 14); const uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 3);
  const k = new THREE.Mesh(c, m); k.position.y = 1.9; G.add(k);
  for (const y of [0.12, 3.8]) { const b = new THREE.Mesh(boxUV(1.1, 0.25, 1.1, 1), m); b.position.y = y; G.add(b); }
  shadowAll(G); return G;
}
function procWell(color) {
  const G = new THREE.Group(); const ring = new THREE.CylinderGeometry(1.1, 1.1, 0.9, 18, 1, true); const uv = ring.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i));
  const m = new THREE.Mesh(ring, texMat('tijolo', 1, color, { side: THREE.DoubleSide })); m.position.y = 0.45; G.add(m);
  const wat = new THREE.Mesh(new THREE.CircleGeometry(1.05, 18), new THREE.MeshStandardMaterial({ color: '#0b2530', roughness: 0.1 })); wat.rotation.x = -Math.PI / 2; wat.position.y = 0.3; G.add(wat);
  const wood = texMat('madeira', 1, '#6a4a30'); for (const x of [-1, 1]) { const p = new THREE.Mesh(boxUV(0.15, 2.2, 0.15, 1), wood); p.position.set(x, 1.1, 0); G.add(p); }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.9, 4), texMat('telhado', 1)); roof.rotation.y = Math.PI / 4; roof.position.y = 2.5; G.add(roof);
  shadowAll(G); return G;
}
function procTent(color) {
  const G = new THREE.Group(); const geo = new THREE.ConeGeometry(1.8, 2.4, 6, 1, true); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide })); m.position.y = 1.2; G.add(m); shadowAll(G); return G;
}
function procGrave(color) {
  const G = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(-0.35, 0); s.lineTo(0.35, 0); s.lineTo(0.35, 0.8); s.absarc(0, 0.8, 0.35, 0, Math.PI); s.lineTo(-0.35, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: false }); geo.translate(0, 0, -0.075);
  G.add(new THREE.Mesh(geo, texMat('rocha', 0.6, color))); const dirt = new THREE.Mesh(boxUV(0.8, 0.12, 1.6, 1), texMat('terra', 1)); dirt.position.set(0, 0.06, 0.95); G.add(dirt);
  shadowAll(G); return G;
}
function procCrystal(color) {
  const G = new THREE.Group(); const r = rnd(3); const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.3 + r() * 0.25, 0), m); c.scale.y = 2.4; c.position.set((r() - 0.5) * 0.8, 0.5, (r() - 0.5) * 0.8); c.rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6); G.add(c); }
  G.userData.glow = m; return G;
}
function procTorch() {
  const G = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.7, 6), texMat('madeira', 1, '#4a3020')); p.position.y = 0.85; G.add(p);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.25, 8), new THREE.MeshStandardMaterial({ color: '#2a2a2a', metalness: 0.6, roughness: 0.4 })); c.position.y = 1.75; G.add(c);
  G.userData.fogoY = 1.95; shadowAll(G); return G;
}
function procPortal(color) {
  const G = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.22, 10, 32), texMat('masmorra', 1, '#8a8a90')); ring.position.y = 1.6; G.add(ring);
  const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { t: WIND.t, c: { value: new THREE.Color(color) } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float t; uniform vec3 c; varying vec2 v; void main(){ vec2 p=v-.5; float r=length(p)*2.; float a=atan(p.y,p.x); float s=sin(a*5.+r*12.-t*4.)*.5+.5; float g=smoothstep(1.,.2,r); gl_FragColor=vec4(mix(c*.6,c*1.8+vec3(.3),s*g),g*.9); }' });
  const disk = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), m); disk.position.y = 1.6; G.add(disk); shadowAll(ring); return G;
}

// ---------- modelos (carrega uma vez, depois clona) ----------
const gl = new GLTFLoader(); const gltfCache = {};
function loadGLTF(url) {
  if (!gltfCache[url]) gltfCache[url] = new Promise((res, rej) => gl.load(url, (g) => { const o = g.scene; o.traverse(k => { if (k.isMesh) { k.castShadow = k.receiveShadow = true; if (k.material?.map) k.material.map.anisotropy = 8; if (k.material?.alphaTest > 0 || k.material?.alphaMode === 'MASK') { k.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: k.material.map, alphaTest: 0.5 }); } } }); res(o); }, undefined, rej));
  return gltfCache[url];
}
export function preload(keys) { return Promise.all(keys.map(k => CAT[k]?.url && loadGLTF(CAT[k].url).catch(() => null))); }

// Monta a peça já no tamanho certo (pés no chão, centrada). Resolve quando o modelo chega.
export function buildPiece(o) {
  const c = CAT[o.a]; const G = new THREE.Group(); G.userData.id = o.id; G.userData.cat = c;
  if (!c) return G;
  const fit = (obj) => {
    const b = new THREE.Box3().setFromObject(obj); const s = b.getSize(new THREE.Vector3());
    const ref = c.h ? s.y : Math.max(s.x, s.z); const k = c.sz / Math.max(0.001, ref); obj.scale.multiplyScalar(k);
    const b2 = new THREE.Box3().setFromObject(obj); const ctr = b2.getCenter(new THREE.Vector3());
    obj.position.x -= ctr.x; obj.position.z -= ctr.z; obj.position.y -= b2.min.y; G.add(obj);
  };
  const color = o.cor || c.cor || '#ffffff';
  if (c.proc) {
    const seed = Math.abs([...String(o.id)].reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7));
    const key = c.proc + color + (seed % 3) + (c.neve || '') + (c.big || '');
    const make = () => ({ tree: () => procTree('tree', color, seed % 3 + (c.v || 0) * 10), pine: () => procTree('pine', color, seed % 3, { neve: c.neve }), dead: () => procTree('dead', color, seed % 3), flowers: () => procFlowers(color, seed % 3), grass: () => procGrass(color, seed % 3), house: () => procHouse(color, c.big), tower: () => procTower(color), wall: () => procWall(color, 'wall'), dwall: () => procWall(color, 'dwall'), ruin: () => procWall(color, 'ruin'), fence: () => procFence(color), bridge: () => procBridge(color), stairs: () => procStairs(color), column: () => procColumn(color), well: () => procWell(color), tent: () => procTent(color), grave: () => procGrave(color), crystal: () => procCrystal(color), torch: () => procTorch(), portal: () => procPortal(color) })[c.proc]();
    let src = procCache[key]; if (!src) src = procCache[key] = make();
    const obj = src.clone(true); obj.userData = { ...src.userData }; fit(obj);
    G.userData.ready = Promise.resolve(G);
  } else {
    G.userData.ready = loadGLTF(c.url).then(src => { const obj = src.clone(true); if (c.rx) obj.rotation.z = Math.PI / 2; if (o.cor && o.cor !== '#ffffff') obj.traverse(k => { if (k.isMesh) { k.material = k.material.clone(); k.material.color.set(o.cor); } }); if (c.wind) obj.traverse(k => { if (k.isMesh && !k.material.userData.w) { k.material = windify(k.material.clone(), 2); k.material.userData.w = 1; } }); fit(obj); return G; }).catch(() => { const ph = new THREE.Mesh(new THREE.BoxGeometry(c.sz, c.sz * 0.5, c.sz), new THREE.MeshStandardMaterial({ color: '#888' })); ph.position.y = c.sz * 0.25; G.add(ph); return G; });
  }
  return G;
}
