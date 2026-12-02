// Mapa Vivo: um único mundo 3D. "2D" = câmera olhando de cima, quase sem perspectiva.
// "3D" = a mesma câmera desce e inclina em tempo real, como um zoom entrando no mapa.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { MATS, CELL, CAT, buildPiece, WIND, tex } from './assets.js';

const ALT_STEP = 0.5; // cada degrau de altura = 0,5 m
export function emptyDoc(w = 40, h = 28, base = 'grama') {
  const bi = MATS.findIndex(m => m.k === base);
  return { v: 1, w, h, ter: String.fromCharCode(...new Array(w * h).fill(65 + Math.max(0, bi))), alt: 'A'.repeat((w + 1) * (h + 1)).replace(/A/g, 'K'), objs: [], clima: { hora: 14, tempo: 'limpo', vento: 0.35, nevoa: 0.15 }, cam: {}, grade: 0 };
}
// ter: 1 caractere por quadrado (65 + material). alt: 1 caractere por canto ('K' = altura 0; cada letra = 0,5 m).
export const terAt = (d, x, y) => d.ter.charCodeAt(y * d.w + x) - 65;
export const altAt = (d, x, y) => (d.alt.charCodeAt(y * (d.w + 1) + x) - 75) * ALT_STEP;

export function createEngine(container, opts = {}) {
  let doc = opts.doc; let view = '2d';
  const renderer = new THREE.WebGLRenderer({ antialias: !opts.test, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.test });
  renderer.setPixelRatio(opts.test ? 1 : Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(14, 1, 0.5, 2000);
  const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = 0.12; controls.maxPolarAngle = Math.PI * 0.47; controls.minDistance = 4; controls.screenSpacePanning = false;
  controls.enabled = false;
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4a3b28, 0.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(opts.test ? 1024 : 4096, opts.test ? 1024 : 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun); scene.add(sun.target);
  const world = new THREE.Group(); scene.add(world);
  const Wm = () => doc.w * CELL, Hm = () => doc.h * CELL;

  // ---------- chão (mistura de texturas por quadrado, direto na placa de vídeo) ----------
  const atlasN = 4, tsize = 512; // atlas 4x5 de texturas 512
  const rows = Math.ceil(MATS.length / atlasN);
  const atlasCv = document.createElement('canvas'); atlasCv.width = atlasN * tsize; atlasCv.height = rows * tsize;
  const normCv = document.createElement('canvas'); normCv.width = atlasCv.width; normCv.height = atlasCv.height;
  const atlas = new THREE.CanvasTexture(atlasCv); atlas.flipY = false; atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 8; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter;
  const natlas = new THREE.CanvasTexture(normCv); natlas.flipY = false; natlas.generateMipmaps = true; natlas.minFilter = THREE.LinearMipmapLinearFilter;
  { const nc = normCv.getContext('2d'); nc.fillStyle = 'rgb(128,128,255)'; nc.fillRect(0, 0, normCv.width, normCv.height); }
  const atlasReady = Promise.all(MATS.map((m, i) => Promise.all(['d', 'n'].map(s => new Promise(res => { const im = new Image(); im.onload = () => { const cv = s === 'd' ? atlasCv : normCv; cv.getContext('2d').drawImage(im, (i % atlasN) * tsize, Math.floor(i / atlasN) * tsize, tsize, tsize); res(); }; im.onerror = res; im.src = 'assets/tex/' + m.tex + '_' + s + '.jpg'; }))))).then(() => { atlas.needsUpdate = true; natlas.needsUpdate = true; });
  const tints = new Float32Array(32 * 4); MATS.forEach((m, i) => { tints.set([...m.tint, m.rep], i * 4); });
  let splat = null, shoreTex = null;
  const U = { uSplat: { value: null }, uAtlas: { value: atlas }, uNAtlas: { value: natlas }, uTints: { value: tints }, uSize: { value: new THREE.Vector2(1, 1) }, uCell: { value: CELL }, uGrid: { value: 0 }, uSnow: { value: 0 }, uT: WIND.t, uNight: { value: 0 }, uHover: { value: new THREE.Vector4(-999, -999, 0, 0) } };
  const terrainMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  terrainMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vW = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vW; uniform sampler2D uSplat, uAtlas, uNAtlas; uniform vec4 uTints[32]; uniform vec2 uSize; uniform float uCell, uGrid, uSnow, uT, uNight; uniform vec4 uHover;
      float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ return vn(p)*.5+vn(p*2.1)*.25+vn(p*4.3)*.125; }
      int matAt(vec2 c){ c=clamp(c,vec2(0.),uSize-1.); return int(texture2D(uSplat,(c+.5)/uSize).r*255.+.5); }
      vec2 auv(int m, vec2 p, float rep){ float fm=float(m); vec2 t=vec2(mod(fm,${atlasN}.),floor(fm/${atlasN}.)); return (t + clamp(fract(p/(rep*uCell)),0.004,0.996))/vec2(${atlasN}.,${rows}.); }
      vec4 sampleM(sampler2D s, int m, vec2 p){ float rep=uTints[m].w; vec2 uv=auv(m,p,rep); vec2 g=1./(rep*uCell*vec2(${atlasN}.,${rows}.)); return textureGrad(s,uv,dFdx(p)*g.x,dFdy(p)*g.y); }
      ` + sh.fragmentShader
      .replace('#include <map_fragment>', `
      vec2 P = vW.xz + uSize*uCell*.5;
      vec2 warp = vec2(fbm(P*.35)-.5, fbm(P*.35+vec2(17.3,9.1))-.5)*1.3*uCell + vec2(fbm(P*1.6)-.5, fbm(P*1.6+vec2(5.2,1.7))-.5)*.35*uCell;
      vec2 cc = (P+warp)/uCell - .5; vec2 base = floor(cc); vec2 fr = smoothstep(0.,1.,cc - base);
      vec4 acc=vec4(0.); vec3 nacc=vec3(0.); float wsum=0.;
      int ms[4]; ms[0]=matAt(base); ms[1]=matAt(base+vec2(1,0)); ms[2]=matAt(base+vec2(0,1)); ms[3]=matAt(base+vec2(1,1));
      float ws[4]; ws[0]=(1.-fr.x)*(1.-fr.y); ws[1]=fr.x*(1.-fr.y); ws[2]=(1.-fr.x)*fr.y; ws[3]=fr.x*fr.y;
      for(int i=0;i<4;i++){ for(int j=0;j<4;j++){ if(j<i && ms[j]==ms[i]){ ws[j]+=ws[i]; ws[i]=0.; break; } } }
      for(int i=0;i<4;i++){ if(ws[i]<=0.) continue; vec4 c=sampleM(uAtlas,ms[i],P); float hgt=dot(c.rgb,vec3(.33)); float w=ws[i]*(0.5+hgt); w=w*w*w; acc.rgb+=c.rgb*uTints[ms[i]].rgb*w; nacc+=sampleM(uNAtlas,ms[i],P).rgb*w; wsum+=w; }
      acc.rgb/=wsum; nacc/=wsum;
      float macro = .82 + fbm(P*.08)*.36; acc.rgb *= macro;
      acc.rgb = mix(acc.rgb, vec3(.93,.95,1.), uSnow*smoothstep(.35,.7,fbm(P*.9)+.25));
      int mc = matAt(floor(P/uCell)); if(mc==${MATS.findIndex(m => m.lava)}){ float f=fbm(P*.8+vec2(uT*.15,uT*.1)); acc.rgb=mix(vec3(.08,.03,.02),vec3(1.,.35,.05),smoothstep(.45,.75,f)); }
      if(uGrid>0.){ vec2 gl=abs(fract(P/uCell+.5)-.5)/fwidth(P/uCell); float l=1.-min(min(gl.x,gl.y),1.); acc.rgb=mix(acc.rgb,acc.rgb*.55,l*.55*uGrid); }
      if(uHover.z>0.){ float d=length(P-uHover.xy); float ring=smoothstep(uHover.z*.06+.05,0.,abs(d-uHover.z)); acc.rgb=mix(acc.rgb,uHover.w>0.?vec3(1.,.8,.3):vec3(.4,.9,1.),ring*.9); }
      diffuseColor.rgb *= acc.rgb;`)
      .replace('#include <normal_fragment_maps>', `{ vec3 tn = nacc*2.-1.; tn.xy*=1.2; normal = normalize(mat3(vec3(1,0,0),vec3(0,0,-1),normal)*tn); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(mc==${MATS.findIndex(m => m.lava)}){ float f=fbm(P*.8+vec2(uT*.15,uT*.1)); totalEmissiveRadiance+=vec3(1.,.3,.04)*smoothstep(.45,.8,f)*2.; }`);
  };
  terrainMat.customProgramCacheKey = () => 'mvterrain';
  let terrain = null, water = null, skirt = null;
  function buildSplat() {
    const data = new Uint8Array(doc.w * doc.h); for (let i = 0; i < data.length; i++) data[i] = doc.ter.charCodeAt(i) - 65;
    if (splat) splat.dispose(); splat = new THREE.DataTexture(data, doc.w, doc.h, THREE.RedFormat, THREE.UnsignedByteType); splat.flipY = false; splat.magFilter = splat.minFilter = THREE.NearestFilter; splat.needsUpdate = true;
    U.uSplat.value = splat; U.uSize.value.set(doc.w, doc.h);
    buildShore();
  }
  // distância até a margem (para espuma e transparência da água)
  function buildShore() {
    const W = doc.w, H = doc.h, S = 4; const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S; const c = cv.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const m = MATS[terAt(doc, x, y)]; if (m?.agua) { c.fillStyle = m.agua > 1 ? '#fff' : '#bbb'; c.fillRect(x * S, y * S, S, S); } }
    c.filter = 'blur(5px)'; c.drawImage(cv, 0, 0); c.filter = 'none';
    if (shoreTex) shoreTex.dispose(); shoreTex = new THREE.CanvasTexture(cv); shoreTex.flipY = false; WU.uShore.value = shoreTex;
  }
  function isWater(x, y) { x = Math.max(0, Math.min(doc.w - 1, x)); y = Math.max(0, Math.min(doc.h - 1, y)); return MATS[terAt(doc, x, y)]?.agua || 0; }
  function isVoid(x, y) { x = Math.max(0, Math.min(doc.w - 1, x)); y = Math.max(0, Math.min(doc.h - 1, y)); return MATS[terAt(doc, x, y)]?.vazio || 0; }
  // altura de um canto: altura pintada + afundar onde há água em volta
  function cornerH(x, y) {
    let h = altAt(doc, x, y); let wsum = 0, n = 0, vz = 0;
    for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const w = isWater(x + dx, y + dy); wsum += w; vz += isVoid(x + dx, y + dy); n++; }
    if (wsum > 0) h -= (wsum / n) * 1.0 + (wsum >= 4 * 2 ? 0.6 : 0);
    if (vz >= 4) h -= 4;
    return h;
  }
  const SUB = 3;
  function buildTerrain() {
    if (terrain) { world.remove(terrain); terrain.geometry.dispose(); }
    const geo = new THREE.PlaneGeometry(Wm(), Hm(), doc.w * SUB, doc.h * SUB); geo.rotateX(-Math.PI / 2);
    terrain = new THREE.Mesh(geo, terrainMat); terrain.receiveShadow = true; terrain.castShadow = true; terrain.name = 'terreno';
    world.add(terrain); updateHeights(); buildSplat(); buildSkirt();
  }
  let heights = null;
  function updateHeights() {
    const W = doc.w, H = doc.h; heights = new Float32Array((W + 1) * (H + 1));
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) heights[y * (W + 1) + x] = cornerH(x, y);
    const p = terrain.geometry.attributes.position; const cols = W * SUB + 1;
    for (let i = 0; i < p.count; i++) {
      const gx = (i % cols) / SUB, gy = Math.floor(i / cols) / SUB; p.setY(i, sampleH(gx, gy) + (noise2(gx * 1.7, gy * 1.7) - 0.5) * 0.12);
    }
    p.needsUpdate = true; terrain.geometry.computeVertexNormals(); terrain.geometry.computeBoundingSphere(); terrain.geometry.computeBoundingBox();
    objsGroup.children.forEach(o => { const d = doc.objs.find(q => q.id === o.userData.id); if (d) placeY(o, d); });
  }
  function sampleH(gx, gy) {
    const W = doc.w, H = doc.h; gx = Math.max(0, Math.min(W, gx)); gy = Math.max(0, Math.min(H, gy));
    const x0 = Math.floor(gx), y0 = Math.floor(gy), x1 = Math.min(W, x0 + 1), y1 = Math.min(H, y0 + 1); const fx = gx - x0, fy = gy - y0;
    const s = (t) => t * t * (3 - 2 * t); const a = heights[y0 * (W + 1) + x0], b = heights[y0 * (W + 1) + x1], c = heights[y1 * (W + 1) + x0], d = heights[y1 * (W + 1) + x1];
    return (a * (1 - s(fx)) + b * s(fx)) * (1 - s(fy)) + (c * (1 - s(fx)) + d * s(fx)) * s(fy);
  }
  const noise2 = (x, y) => { const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }; const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (h(ix, iy) * (1 - u) + h(ix + 1, iy) * u) * (1 - v) + (h(ix, iy + 1) * (1 - u) + h(ix + 1, iy + 1) * u) * v; };
  const worldToGrid = (x, z) => [(x + Wm() / 2) / CELL, (z + Hm() / 2) / CELL];
  const groundY = (x, z) => { const [gx, gy] = worldToGrid(x, z); return sampleH(gx, gy); };
  function buildSkirt() {
    if (skirt) world.remove(skirt);
    const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ map: tex('rocha_d', 6), color: '#4a3e34', roughness: 1 });
    const W = Wm(), H = Hm();
    for (const [w, x, z, r] of [[W, 0, H / 2, 0], [W, 0, -H / 2, Math.PI], [H, W / 2, 0, Math.PI / 2], [H, -W / 2, 0, -Math.PI / 2]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, 14), m); b.position.set(x, -7 + 0.0, z); b.rotation.y = r; g.add(b); }
    const base = new THREE.Mesh(new THREE.PlaneGeometry(W * 6, H * 6), new THREE.MeshStandardMaterial({ color: '#0b0908', roughness: 1 })); base.rotation.x = -Math.PI / 2; base.position.y = -14; g.add(base);
    skirt = g; world.add(g);
  }

  // ---------- água ----------
  const WU = { uT: WIND.t, uShore: { value: null }, uSize: U.uSize, uCell: U.uCell, uSun: { value: new THREE.Vector3(0.5, 0.8, 0.3) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color('#9cc4e8') }, uNight: U.uNight, uWind: WIND.f, uCam: { value: new THREE.Vector3() }, uFogC: { value: new THREE.Color() }, uFogD: { value: 0 } };
  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: WU,
    vertexShader: `uniform float uT; varying vec3 vW; void main(){ vec3 p=position; vec4 w=modelMatrix*vec4(p,1.); w.y += sin(w.x*.7+uT*1.3)*.03+cos(w.z*.9+uT*1.1)*.03; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uT, uCell, uNight, uWind, uFogD; uniform vec2 uSize; uniform sampler2D uShore; uniform vec3 uSun, uSunC, uSky, uCam, uFogC; varying vec3 vW;
      float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=vn(p)*a; p*=2.03; a*=.5;} return s; }
      void main(){
        vec2 P=vW.xz+uSize*uCell*.5; vec2 uv=P/(uSize*uCell);
        float sh=texture2D(uShore,uv).r; if(sh<.02) discard;
        vec2 fl=vec2(uT*.35,uT*.22)*(.6+uWind);
        float n1=fbm(P*.7+fl), n2=fbm(P*1.9-fl*1.3);
        vec2 grad=vec2(fbm(P*.7+fl+vec2(.15,0.))-n1, fbm(P*.7+fl+vec2(0.,.15))-n1)*6.+vec2(fbm(P*1.9-fl*1.3+vec2(.1,0.))-n2, fbm(P*1.9-fl*1.3+vec2(0.,.1))-n2)*3.;
        vec3 N=normalize(vec3(-grad.x,1.,-grad.y)); vec3 V=normalize(uCam-vW); vec3 L=normalize(uSun);
        float depth=smoothstep(.0,.9,sh);
        vec3 shallow=vec3(.16,.62,.62), deep=vec3(.02,.17,.28);
        vec3 col=mix(shallow,deep,depth); col*= .85+n2*.3;
        float fres=pow(1.-max(dot(N,V),0.),4.); col=mix(col,uSky*.9,fres*.55);
        float spec=pow(max(dot(reflect(-L,N),V),0.),120.)*1.8; col+=uSunC*spec*(1.-uNight*.7);
        float caust=smoothstep(.55,.75,vn(P*2.5+N.xz*3.+uT*.6))*(1.-depth)*.25; col+=caust;
        float foamLine=smoothstep(.35,.05,sh)*(.55+.45*sin(sh*40.-uT*2.5+n1*6.)); float foam=clamp(foamLine*smoothstep(.4,.7,n2+.25),0.,1.);
        col=mix(col,vec3(.92,.96,.98),foam*.85);
        float a=mix(.55,.93,depth); a=max(a,foam); a*=smoothstep(.02,.12,sh);
        col*=mix(1.,.35,uNight);
        float fd=1.-exp(-uFogD*uFogD*length(uCam-vW)*length(uCam-vW)); col=mix(col,uFogC,clamp(fd,0.,1.));
        gl_FragColor=vec4(col,a);
      }`
  });
  function buildWater() { if (water) world.remove(water); water = new THREE.Mesh(new THREE.PlaneGeometry(Wm(), Hm(), 96, 64), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = -0.28; water.renderOrder = 2; world.add(water); }

  // ---------- peças ----------
  const objsGroup = new THREE.Group(); world.add(objsGroup); const pieces = new Map(); const fires = []; const lights = [];
  function placeY(o, d) { o.position.set(d.x, (CAT[d.a]?.boia ? -0.6 : groundY(d.x, d.z)) + (d.y || 0), d.z); o.rotation.set(0, d.r || 0, 0); o.scale.setScalar(d.s || 1); }
  function addPiece(d) {
    const o = buildPiece(d); placeY(o, d); objsGroup.add(o); pieces.set(d.id, o);
    o.userData.ready.then(() => {
      const c = CAT[d.a];
      if (c?.fogo) { const f = makeFire(); const b = new THREE.Box3().setFromObject(o); f.position.set(0, (o.children[0]?.userData.fogoY ?? (c.k === 'fogueira' ? 0.35 : b.max.y - o.position.y)) / (d.s || 1), 0); o.add(f); fires.push(f); }
      if (c?.luz) { const L = new THREE.PointLight(d.cor || c.cor || '#ffa04a', 0, c.k === 'fogueira' ? 14 : c.k === 'portal' ? 12 : 9, 1.6); L.position.y = c.k === 'lanterna' ? 0.35 : c.k === 'tocha' ? 2 : 1.2; o.add(L); lights.push({ L, o, base: c.k === 'fogueira' ? 18 : c.k === 'cristal' ? 6 : c.k === 'portal' ? 10 : 9 }); }
      applyLayerVis(); needsLightPick = true;
    });
    return o;
  }
  function removePiece(id) { const o = pieces.get(id); if (!o) return; objsGroup.remove(o); pieces.delete(id); for (let i = lights.length - 1; i >= 0; i--) if (lights[i].o === o) lights.splice(i, 1); for (let i = fires.length - 1; i >= 0; i--) if (fires[i].parent === o) fires.splice(i, 1); }
  // fogo: chama animada + faíscas
  const flameTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 90, 2, 32, 80, 50); g.addColorStop(0, 'rgba(255,255,210,1)'); g.addColorStop(0.25, 'rgba(255,190,60,.95)'); g.addColorStop(0.6, 'rgba(255,90,10,.5)'); g.addColorStop(1, 'rgba(120,20,0,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(32, 2); x.quadraticCurveTo(64, 80, 32, 126); x.quadraticCurveTo(0, 80, 32, 2); x.fill(); return new THREE.CanvasTexture(c); })();
  function makeFire() {
    const G = new THREE.Group(); const mats = [];
    for (let i = 0; i < 3; i++) { const m = new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); const s = new THREE.Sprite(m); s.scale.set(0.6, 1.1, 1); s.position.set((i - 1) * 0.12, 0.45, 0); G.add(s); mats.push(s); }
    const n = 24; const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffa040, size: 0.08, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); G.add(pts);
    G.userData = { sprites: mats, pts, seeds: Array.from({ length: n }, () => Math.random()) }; return G;
  }

  // ---------- fichas: discos no 2D, bonecos no 3D ----------
  const tokGroup = new THREE.Group(); world.add(tokGroup); const toks = new Map();
  const tokTex = (t) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = t.c || '#9e2f25'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); if (t.imgEl?.complete && t.imgEl.width) { x.save(); x.beginPath(); x.arc(64, 64, 54, 0, 7); x.clip(); x.drawImage(t.imgEl, 10, 10, 108, 108); x.restore(); } else { x.fillStyle = '#fff'; x.font = 'bold 58px Cinzel, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText((t.label || t.name || '?').slice(0, 2), 64, 68); } x.lineWidth = 7; x.strokeStyle = '#fff'; x.beginPath(); x.arc(64, 64, 57, 0, 7); x.stroke(); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; };
  const tokPos = (t) => [t.x / 1000 * Wm() - Wm() / 2, t.y / 1000 * Wm() - Hm() / 2];
  function setTokens(list) {
    const ids = new Set(list.map(t => t.id));
    for (const [id, o] of toks) if (!ids.has(id)) { tokGroup.remove(o); toks.delete(id); }
    for (const t of list) {
      let o = toks.get(t.id); const key = JSON.stringify([t.c, t.label, t.name, t.img, t.look || null, !!t.imgEl?.complete]);
      if (o && o.userData.key !== key) { tokGroup.remove(o); toks.delete(t.id); o = null; }
      if (!o) {
        o = new THREE.Group(); o.userData = { tokId: t.id, key };
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 40), new THREE.MeshBasicMaterial({ map: tokTex(t), transparent: true, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06; disc.renderOrder = 6; o.add(disc); o.userData.disc = disc;
        const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 32), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.set(0.08, 0.04, 0.08); shadow.renderOrder = 5; o.add(shadow); o.userData.sh = shadow;
        if (opts.figure) { const f = opts.figure(t); f.visible = view === '3d'; o.add(f); o.userData.fig = f; }
        tokGroup.add(o); toks.set(t.id, o);
      }
      if (o.userData.drag) continue;
      const [x, z] = tokPos(t); if (!o.userData.walk) { o.position.set(x, groundY(x, z), z); if (o.userData.fig) o.userData.fig.rotation.y = t.rot || 0; }
    }
    tokLook();
  }
  function tokLook() { const k = viewK; for (const o of toks.values()) { const d = o.userData.disc; d.material.opacity = 1 - smooth(k); d.scale.setScalar(1 + k * 0.2); o.userData.sh.material.opacity = 0.35 * (1 - smooth(k)); if (o.userData.fig) { o.userData.fig.visible = k > 0.05; o.userData.fig.scale.setScalar(Math.max(0.001, smooth(k))); } } }
  const smooth = (t) => t * t * (3 - 2 * t);

  // ---------- clima, luz do dia e partículas ----------
  const rainN = 6000; const rainGeo = new THREE.BufferGeometry(); const rainPos = new Float32Array(rainN * 6); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaac4dd, transparent: true, opacity: 0.45, depthWrite: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const snowN = 5000; const snowGeo = new THREE.BufferGeometry(); const snowPos = new Float32Array(snowN * 3); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.18, map: snowTex, transparent: true, depthWrite: false, opacity: 0.95 })); snow.frustumCulled = false; snow.visible = false; scene.add(snow);
  const seedPart = () => { const W = Wm() + 10, H = Hm() + 10; for (let i = 0; i < rainN; i++) { const x = (Math.random() - 0.5) * W, y = Math.random() * 30, z = (Math.random() - 0.5) * H; rainPos.set([x, y, z, x, y - 0.6, z], i * 6); } for (let i = 0; i < snowN; i++) snowPos.set([(Math.random() - 0.5) * W, Math.random() * 30, (Math.random() - 0.5) * H], i * 3); rainGeo.attributes.position.needsUpdate = snowGeo.attributes.position.needsUpdate = true; };
  // névoa rasteira: planos transparentes com nuvens que passam
  const fogTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 60; i++) { const px = Math.random() * 256, py = Math.random() * 256, r = 20 + Math.random() * 60; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x.save(); x.translate(ox, oy); x.fillRect(px - r, py - r, r * 2, r * 2); x.restore(); } } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const mist = []; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: fogTex.clone(), transparent: true, depthWrite: false, opacity: 0 })); m.material.map.wrapS = m.material.map.wrapT = THREE.RepeatWrapping; m.rotation.x = -Math.PI / 2; m.renderOrder = 8; scene.add(m); mist.push(m); }
  let flash = 0, flashT = 0, hemiBase = 0.9; const sky = new THREE.Color();
  function applyClima() {
    const c = doc.clima; const h = c.hora ?? 14; const day = Math.max(0, Math.sin((h - 6) / 12 * Math.PI)); const night = 1 - Math.min(1, day * 2.2); U.uNight.value = night;
    const az = (h - 6) / 12 * Math.PI; const R = Math.max(Wm(), Hm());
    sun.position.set(Math.cos(az) * R * 0.8, Math.max(0.15, day) * R + 5, R * 0.35); sun.target.position.set(0, 0, 0);
    const warm = 1 - Math.min(1, day * 1.6); const sc = new THREE.Color().setRGB(1, 0.95 - warm * 0.35, 0.88 - warm * 0.6);
    if (night > 0.6) sc.setRGB(0.6, 0.7, 1.0);
    const storm = c.tempo === 'tempestade', rainy = storm || c.tempo === 'chuva', snowy = c.tempo === 'neve';
    const dim = storm ? 0.4 : rainy ? 0.6 : snowy ? 0.75 : 1;
    sun.color.copy(sc); sun.intensity = night > 0.6 ? 0.9 * dim : (0.25 + day * 2.6) * dim;
    hemiBase = hemi.intensity = (night > 0.6 ? 1.0 : 0.5 + day * 0.6) * (storm ? 0.7 : 1); hemi.color.set(night > 0.6 ? '#5a70b0' : '#cfe3ff'); hemi.groundColor.set(night > 0.6 ? '#141018' : '#4a3b28');
    sky.set(night > 0.6 ? '#0a0f1e' : storm ? '#4a525c' : rainy ? '#6b7682' : snowy ? '#c9d3de' : warm > 0.5 ? '#e0905a' : '#9cc4e8');
    scene.background = sky.clone().multiplyScalar(0.55);
    const fogAmt = Math.min(1, (c.nevoa || 0) + (rainy ? 0.25 : 0) + (snowy ? 0.2 : 0));
    scene.fog = new THREE.FogExp2(sky.clone().multiplyScalar(night > 0.6 ? 0.6 : 0.9), 0.0015 + fogAmt * 0.018); fogBase = scene.fog.density; mistBase = fogAmt;
    WU.uFogC.value.copy(scene.fog.color); WU.uFogD.value = scene.fog.density;
    WU.uSun.value.copy(sun.position).normalize(); WU.uSunC.value.copy(sc); WU.uSky.value.copy(sky);
    rain.visible = rainy; snow.visible = snowy; U.uSnow.value = snowy ? 0.55 : (c.neveChao || 0);
    WIND.f.value = c.vento ?? 0.35;
    mist.forEach((m, i) => { m.material.opacity = fogAmt * (0.55 - i * 0.12); m.material.color.copy(night > 0.6 ? new THREE.Color('#8090b0') : new THREE.Color('#ffffff')); m.scale.set(Wm() * 1.3, Hm() * 1.3, 1); m.position.y = 1.2 + i * 1.3; m.material.map.repeat.set(2 + i, 2 + i); });
    for (const p of pieces.values()) { const wm = p.children[0]?.userData?.windows; if (wm) wm.emissiveIntensity = night * 1.6; }
    lightsOn = night > 0.25 || storm || (c.tempo === 'nevoa');
    renderer.toneMappingExposure = 1.05 + night * 0.35;
    flashT = storm ? 3 + Math.random() * 5 : 0; needsLightPick = true;
  }
  let lightsOn = false, needsLightPick = true, fogBase = 0, mistBase = 0;
  function pickLights() { // no máximo 10 luzes acesas ao mesmo tempo (as mais perto do centro da tela)
    needsLightPick = false; const tgt = controls.target; const sorted = [...lights].sort((a, b) => a.o.position.distanceToSquared(tgt) - b.o.position.distanceToSquared(tgt));
    sorted.forEach((l, i) => { l.on = i < 10; if (!l.on) l.L.intensity = 0; });
  }

  // ---------- câmera: 2D de cima <-> 3D descendo ----------
  let viewK = 0, anim = null; const cam2 = { cx: 0, cz: 0, zoom: 1 };
  function frame2D() { // fov estreito e distância grande = parece 2D
    const r = container.getBoundingClientRect(); const asp = r.width / Math.max(1, r.height); camera.aspect = asp;
    const fov = 14; const need = Math.max(Hm(), Wm() / asp) * 1.06 / cam2.zoom; const dist = need / 2 / Math.tan(fov / 2 * Math.PI / 180);
    return { fov, pos: new THREE.Vector3(cam2.cx, dist, cam2.cz + 0.001), tgt: new THREE.Vector3(cam2.cx, 0, cam2.cz) };
  }
  function frame3D(focus) {
    const f = focus || new THREE.Vector3(cam2.cx, 0, cam2.cz); const y = Math.max(0, groundY(f.x, f.z));
    const d = Math.min(38, Math.max(14, Math.max(Wm(), Hm()) * 0.38 / cam2.zoom));
    return { fov: 50, pos: new THREE.Vector3(f.x, y + d * 0.62, f.z + d * 0.78), tgt: new THREE.Vector3(f.x, y, f.z) };
  }
  function setView(v, animate = true, focus) {
    if (v === view && !anim) return; view = v; const from = { fov: camera.fov, pos: camera.position.clone(), tgt: controls.target.clone() };
    if (v === '2d') { const t = controls.target; cam2.cx = clampX(t.x); cam2.cz = clampZ(t.z); }
    const to = v === '3d' ? frame3D(focus) : frame2D();
    controls.enabled = false;
    if (!animate) { applyCam(to); viewK = v === '3d' ? 1 : 0; tokLook(); controls.enabled = v === '3d'; return; }
    anim = { from, to, t0: performance.now(), dur: 1600, v };
    opts.onView?.(v);
  }
  function applyCam(c) { camera.fov = c.fov; camera.position.copy(c.pos); controls.target.copy(c.tgt); camera.lookAt(c.tgt); camera.updateProjectionMatrix(); }
  const clampX = (x) => Math.max(-Wm() / 2, Math.min(Wm() / 2, x)), clampZ = (z) => Math.max(-Hm() / 2, Math.min(Hm() / 2, z));
  function stepAnim(now) {
    if (!anim) return; let k = Math.min(1, (now - anim.t0) / anim.dur); const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const { from, to } = anim;
    // o ângulo de visão abre enquanto a câmera desce: sensação de mergulhar no mapa
    const fov = from.fov + (to.fov - from.fov) * e; const tgt = from.tgt.clone().lerp(to.tgt, e);
    const sph = (p, t) => new THREE.Spherical().setFromVector3(p.clone().sub(t));
    const a = sph(from.pos, from.tgt), b = sph(to.pos, to.tgt);
    const rad = Math.exp(Math.log(a.radius) + (Math.log(b.radius) - Math.log(a.radius)) * e);
    const phi = a.phi + (b.phi - a.phi) * e; let dth = b.theta - a.theta; if (dth > Math.PI) dth -= 2 * Math.PI; if (dth < -Math.PI) dth += 2 * Math.PI;
    const pos = new THREE.Vector3().setFromSpherical(new THREE.Spherical(rad, phi, a.theta + dth * e)).add(tgt);
    applyCam({ fov, pos, tgt }); viewK = anim.v === '3d' ? e : 1 - e; tokLook();
    if (k >= 1) { const v = anim.v; anim = null; controls.enabled = v === '3d' && !editLock; if (v === '2d') applyCam(frame2D()); }
  }
  let editLock = false;

  // ---------- interação ----------
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  function pointer(e) { const r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); }
  function groundHit(e) { pointer(e); const h = ray.intersectObject(terrain, false)[0]; if (h) return h.point; const v = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v) ? v : null; }
  function pieceHit(e, filter) { pointer(e); const list = [...pieces.values()].filter(o => o.visible && (!filter || filter(o.userData.id))); const h = ray.intersectObjects(list, true).find(x => !(x.object.isSprite) && !(x.object.isPoints)); if (!h) return null; let o = h.object; while (o && !o.userData.id) o = o.parent; return o?.userData.id || null; }
  function tokHit(e) { pointer(e); const h = ray.intersectObjects([...toks.values()], true)[0]; if (h) { let o = h.object; while (o && !o.userData.tokId) o = o.parent; return o?.userData.tokId; } const p = groundHit(e); if (!p) return null; for (const [id, o] of toks) if (Math.hypot(o.position.x - p.x, o.position.z - p.z) < 0.75) return id; return null; }
  // 2D: arrastar o mapa e roda do mouse/pinça para zoom
  let pan = null; const ptrs = new Map(); let pinch = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { ptrs.set(e.pointerId, e); if (ptrs.size === 2 && view === '2d') { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: cam2.zoom }; pan = null; } });
  renderer.domElement.addEventListener('pointermove', (e) => { if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, e); if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); cam2.zoom = Math.max(0.6, Math.min(6, pinch.z * d / pinch.d)); applyCam(frame2D()); } else if (pan && view === '2d' && !anim) { const r = renderer.domElement.getBoundingClientRect(); const f = frame2D(); const vis = 2 * f.pos.y * Math.tan(f.fov / 2 * Math.PI / 180); const k = vis / r.height; cam2.cx = clampX(pan.cx - (e.clientX - pan.x) * k); cam2.cz = clampZ(pan.cz - (e.clientY - pan.y) * k); applyCam(frame2D()); } });
  const endPtr = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; pan = null; };
  renderer.domElement.addEventListener('pointerup', endPtr); renderer.domElement.addEventListener('pointercancel', endPtr);
  renderer.domElement.addEventListener('wheel', (e) => { if (view !== '2d' || anim) return; e.preventDefault(); const p = groundHit(e); const z0 = cam2.zoom; cam2.zoom = Math.max(0.6, Math.min(6, cam2.zoom * (e.deltaY < 0 ? 1.12 : 0.89))); if (p) { const k = 1 - z0 / cam2.zoom; cam2.cx = clampX(cam2.cx + (p.x - cam2.cx) * k); cam2.cz = clampZ(cam2.cz + (p.z - cam2.cz) * k); } applyCam(frame2D()); }, { passive: false });
  const startPan = (e) => { if (view === '2d') pan = { x: e.clientX, y: e.clientY, cx: cam2.cx, cz: cam2.cz }; };

  // ---------- laço ----------
  const clock = new THREE.Clock(); let raf = 0, disposed = false, lastSize = '';
  function resize() { const r = container.getBoundingClientRect(); const k = r.width + 'x' + r.height; if (k === lastSize || !r.width) return; lastSize = k; renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); if (view === '2d' && !anim) applyCam(frame2D()); }
  function loop() {
    if (disposed) return; if (!opts.test) raf = requestAnimationFrame(loop); resize();
    const dt = Math.min(0.05, clock.getDelta()); const t = clock.elapsedTime; WIND.t.value = t;
    stepAnim(performance.now()); if (controls.enabled) controls.update();
    WU.uCam.value.copy(camera.position);
    // sombra acompanha a câmera
    const tg = controls.target; const span = view === '3d' ? 45 : Math.max(Wm(), Hm()) * 0.62; const sc = sun.shadow.camera;
    if (sc.right !== span) { Object.assign(sc, { left: -span, right: span, top: span, bottom: -span, near: 1, far: Math.max(Wm(), Hm()) * 3 }); sc.updateProjectionMatrix(); }
    const off = sun.position.clone().sub(sun.target.position); sun.target.position.set(view === '3d' ? tg.x : 0, 0, view === '3d' ? tg.z : 0); sun.position.copy(sun.target.position).add(off);
    // fogo
    for (const f of fires) { const u = f.userData; u.sprites.forEach((s, i) => { const k = 0.85 + Math.sin(t * 11 + i * 2) * 0.1 + Math.random() * 0.08; s.scale.set(0.55 * k, 1.05 * k * (1 + Math.sin(t * 7 + i) * 0.08), 1); s.material.rotation = Math.sin(t * 3 + i) * 0.08; }); const p = u.pts.geometry.attributes.position; u.seeds.forEach((s, i) => { const life = (t * 0.7 + s) % 1; p.setXYZ(i, Math.sin(s * 40 + t) * 0.25 * life, 0.3 + life * 1.6, Math.cos(s * 30 + t) * 0.25 * life); }); p.needsUpdate = true; }
    if (needsLightPick) pickLights();
    for (const l of lights) { if (!l.on) continue; const c = CAT[doc.objs.find(q => q.id === l.o.userData.id)?.a]; const flick = c?.fogo ? 0.85 + Math.sin(t * 13 + l.o.id) * 0.08 + Math.random() * 0.1 : 1 + Math.sin(t * 2) * 0.05; l.L.intensity = (lightsOn ? l.base : l.base * 0.25) * flick; }
    // chuva e neve
    if (rain.visible) { const W = Wm() + 10, H = Hm() + 10, wx = (WIND.f.value) * 6 * dt; for (let i = 0; i < rainN; i++) { const j = i * 6; let y = rainPos[j + 1] - 28 * dt; let x = rainPos[j] + wx; if (y < -1) { y = 25 + Math.random() * 5; x = (Math.random() - 0.5) * W; rainPos[j + 2] = (Math.random() - 0.5) * H; } rainPos[j] = x; rainPos[j + 1] = y; rainPos[j + 3] = x - WIND.f.value * 0.25; rainPos[j + 4] = y + 0.7; rainPos[j + 5] = rainPos[j + 2]; } rainGeo.attributes.position.needsUpdate = true; }
    if (snow.visible) { const W = Wm() + 10, H = Hm() + 10; for (let i = 0; i < snowN; i++) { const j = i * 3; snowPos[j + 1] -= (1.2 + (i % 7) * 0.1) * dt; snowPos[j] += (Math.sin(t + i) * 0.4 + WIND.f.value * 1.5) * dt; if (snowPos[j + 1] < 0) { snowPos[j + 1] = 25; snowPos[j] = (Math.random() - 0.5) * W; snowPos[j + 2] = (Math.random() - 0.5) * H; } } snowGeo.attributes.position.needsUpdate = true; }
    if (scene.fog) { scene.fog.density = fogBase * smooth(viewK); WU.uFogD.value = scene.fog.density; }
    mist.forEach((m, i) => { m.material.opacity = mistBase * (0.55 - i * 0.12) * (0.45 + 0.55 * viewK); m.material.map.offset.x = t * 0.004 * (i + 1) * (0.5 + WIND.f.value); m.material.map.offset.y = t * 0.002 * (i + 1); });
    if (flashT) { flashT -= dt; if (flashT <= 0) { flash = 1; flashT = 4 + Math.random() * 8; } }
    if (flash > -1) { flash = Math.max(-1, flash - dt * 3); hemi.intensity = hemiBase + Math.max(0, flash) * 3 * (flash > 0.6 || flash < 0.3 ? 1 : 0.3); }
    // fichas andando
    for (const o of toks.values()) { const w = o.userData.walk; if (!w) continue; const k = Math.min(1, (performance.now() - w.t0) / w.dur); const x = w.a.x + (w.b.x - w.a.x) * k, z = w.a.z + (w.b.z - w.a.z) * k; o.position.set(x, groundY(x, z), z); const fg = o.userData.fig?.children[0]?.userData?.fig; if (fg) fg.move = k < 1 ? (w.run ? 2 : 1) : 0; if (k >= 1) o.userData.walk = null; }
    opts.onFrame?.(dt, t);
    renderer.render(scene, camera);
  }
  // ---------- API ----------
  function setDoc(d, keepCam = false) {
    doc = d; [...pieces.keys()].forEach(removePiece); buildTerrain(); buildWater(); seedPart(); doc.objs.forEach(addPiece); applyClima(); applyLayerVis(); U.uGrid.value = doc.grade ? 1 : 0;
    if (!keepCam) { cam2.cx = 0; cam2.cz = 0; cam2.zoom = 1; } if (view === '2d') applyCam(frame2D()); else applyCam(frame3D());
  }
  function applyLayerVis() { const L = doc.camadas || {}; for (const [id, o] of pieces) { const d = doc.objs.find(q => q.id === id); o.visible = !(d && L[CAT[d.a]?.l]?.oculta) && !d?.oculto; } tokGroup.visible = !L.fichas?.oculta; }
  function patchObj(id, p) { const d = doc.objs.find(q => q.id === id); if (!d) return; const rebuild = ('a' in p && p.a !== d.a) || ('cor' in p && p.cor !== d.cor); Object.assign(d, p); if (rebuild) { removePiece(id); addPiece(d); } else { const o = pieces.get(id); if (o) placeY(o, d); } applyLayerVis(); needsLightPick = true; }
  function addObj(d) { doc.objs.push(d); addPiece(d); }
  function delObj(id) { doc.objs = doc.objs.filter(q => q.id !== id); removePiece(id); }
  function setTer(ter, alt) { if (ter != null) doc.ter = ter; if (alt != null) doc.alt = alt; buildSplat(); updateHeights(); }
  const api = {
    renderer, scene, camera, controls, world, get doc() { return doc; }, get view() { return view; }, get viewK() { return viewK; }, get animating() { return !!anim; }, cam2,
    setDoc, setView, setTokens, addObj, delObj, patchObj, setTer, applyClima, applyLayerVis, groundY, groundHit, pieceHit, tokHit, pointer, ray, startPan, worldToGrid, pieces, toks, tokPos,
    setGrid: (on) => { doc.grade = on ? 1 : 0; U.uGrid.value = on ? 1 : 0; },
    setHover: (x, z, r, warm) => U.uHover.value.set(x + Wm() / 2, z + Hm() / 2, r, warm ? 1 : 0), clearHover: () => U.uHover.value.set(-999, -999, 0, 0),
    setEditLock: (b) => { editLock = b; controls.enabled = view === '3d' && !b && !anim; },
    focusOn: (x, z) => { if (view === '2d') { cam2.cx = clampX(x); cam2.cz = clampZ(z); applyCam(frame2D()); } else { const d = camera.position.clone().sub(controls.target); controls.target.set(x, groundY(x, z), z); camera.position.copy(controls.target).add(d); } },
    walkTok: (id, x, z, run) => { const o = toks.get(id); if (!o) return; const a = o.position.clone(), b = new THREE.Vector3(x, 0, z); const d = Math.hypot(b.x - a.x, b.z - a.z); if (o.userData.fig) o.userData.fig.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); o.userData.walk = { a, b, t0: performance.now(), dur: d / (run ? 5.2 : 2.1) * 1000, run }; },
    ready: () => atlasReady,
    dispose: () => { disposed = true; cancelAnimationFrame(raf); controls.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove(); },
    step: (n = 1) => { for (let i = 0; i < n; i++) loop(); },
    snapshot: () => renderer.domElement.toDataURL('image/jpeg', 0.85),
  };
  setDoc(doc); applyCam(frame2D()); loop();
  return api;
}
