import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

export const MODEL_LIST = [
  'pig', 'hog', 'tool', 'tool_001', 'tool-shovel', 'tool-shovel-upgraded', 'chest', 'signpost',
  'barnlvl1', 'barnlvl2', 'barnlvl3', 'barrel', 'bucketwooden', 'cart', 'fence_', 'fencemiddle',
  'haystackround', 'haystackcube', 'mailbox', 'pond', 'woodenbox', 'woodenbox_001', 'wheat',
  'wateringcan_001', 'truck', 'towerlvl1', 'corn', 'carrot_', 'tomato', 'flowerstack', 'benchlittle',
  'scarecrow', 'tractor', 'lantern_standing', 'post_lantern', 'building_market_red', 'building_well_red',
  'building_windmill_red', 'crate_A_big', 'crate_open', 'wheelbarrow', 'cart_merchant_red_full',
  'CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_1', 'Pine_2', 'Pine_3',
  'TwistedTree_1', 'TwistedTree_3', 'DeadTree_1', 'Bush_Common', 'Bush_Common_Flowers', 'Grass_Common_Short',
  'Grass_Common_Tall', 'Grass_Wispy_Tall', 'Flower_3_Group', 'Flower_4_Group', 'Rock_Medium_1', 'Rock_Medium_2',
  'Rock_Medium_3', 'Mushroom_Common', 'Mushroom_Laetiporus', 'Fern_1', 'Clover_1', 'Plant_1', 'Plant_7',
  'Pebble_Round_1', 'RockPath_Round_Wide',
];

export async function loadAll(onProgress) {
  let done = 0;
  const total = MODEL_LIST.length;
  // Load a few at a time so phones don't choke
  const queue = MODEL_LIST.slice();
  async function worker() {
    while (queue.length) {
      const name = queue.shift();
      try {
        const g = await loader.loadAsync(`assets/models/${name}.glb`);
        g.scene.traverse(o => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) { if (m.alphaTest) m.alphaTest = 0.4; m.side = m.alphaTest ? THREE.DoubleSide : m.side; }
          }
        });
        const box = new THREE.Box3().setFromObject(g.scene);
        cache.set(name, { scene: g.scene, animations: g.animations, box });
      } catch (e) { console.warn('model failed', name, e); }
      done++; onProgress && onProgress(done / total);
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
}

export function has(name) { return cache.has(name); }
export function animations(name) { return cache.get(name)?.animations || []; }

// Returns a fresh clone, wrapped so its base sits on y=0 and it is `height` tall.
export function model(name, height = null, scale = null) {
  const c = cache.get(name);
  const wrap = new THREE.Group();
  if (!c) return wrap;
  const inner = c.scene.clone(true);
  const size = c.box.getSize(new THREE.Vector3());
  const s = scale ?? (height ? height / Math.max(size.y, 0.001) : 1);
  inner.scale.setScalar(s);
  const ctr = c.box.getCenter(new THREE.Vector3());
  inner.position.set(-ctr.x * s, -c.box.min.y * s, -ctr.z * s);
  wrap.add(inner);
  wrap.userData.radius = Math.max(size.x, size.z) * s * 0.5;
  wrap.userData.scale = s;
  return wrap;
}

export function scaleFor(name, height) {
  const c = cache.get(name); if (!c) return 1;
  return height / c.box.getSize(new THREE.Vector3()).y;
}

// Build InstancedMeshes for a model, for lots of copies (grass, trees, flowers).
// items: [{x,y,z,rot,s}] where s multiplies the base scale (base scale = fits `height`).
export function instanced(name, height, items, opts = {}) {
  const c = cache.get(name);
  const group = new THREE.Group();
  if (!c || !items.length) return group;
  const base = height / c.box.getSize(new THREE.Vector3()).y;
  const minY = c.box.min.y;
  const ctr = c.box.getCenter(new THREE.Vector3());
  c.scene.updateMatrixWorld(true);
  const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  c.scene.traverse(o => {
    if (!o.isMesh) return;
    let mat = o.material;
    if (opts.tint || opts.emissive) {
      mat = mat.clone();
      if (opts.tint && opts.tintMat?.(mat)) mat.color = new THREE.Color(opts.tint);
      if (opts.emissive && opts.emissiveMat?.(mat)) { mat.emissive = new THREE.Color(opts.emissive); mat.emissiveIntensity = 0.9; }
    }
    const im = new THREE.InstancedMesh(o.geometry, mat, items.length);
    im.castShadow = opts.shadow !== false; im.receiveShadow = true;
    const local = o.matrixWorld.clone();
    items.forEach((it, i) => {
      const s = base * (it.s ?? 1);
      q.setFromAxisAngle(up, it.rot ?? 0);
      tmp.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(s, s, s));
      // offset so model's center/bottom sit at the instance point
      const off = new THREE.Matrix4().makeTranslation(-ctr.x, -minY, -ctr.z);
      im.setMatrixAt(i, tmp.clone().multiply(off).multiply(local));
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    group.add(im);
  });
  return group;
}

// ---- Pig recolor: swap the pink cells of Kenney's colormap for a breed color ----
const recolorCache = new Map();
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [h, s, l];
}
export function recolorTexture(srcTex, hex) {
  const key = hex;
  if (recolorCache.has(key)) return recolorCache.get(key);
  const img = srcTex.image;
  const w = img.width, h = img.height;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h); const p = data.data;
  const target = new THREE.Color(hex);
  const tr = target.r * 255, tg = target.g * 255, tb = target.b * 255;
  const refL = 0.78; // lightness of the main pink
  for (let i = 0; i < p.length; i += 4) {
    const [hh, s, l] = rgbToHsl(p[i], p[i + 1], p[i + 2]);
    const pinkish = (hh > 300 || hh < 15) && s > 0.25 && l > 0.35;
    if (pinkish) {
      const k = Math.min(1.35, l / refL);
      p[i] = Math.min(255, tr * k); p[i + 1] = Math.min(255, tg * k); p[i + 2] = Math.min(255, tb * k);
    }
  }
  ctx.putImageData(data, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = srcTex.flipY; t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = srcTex.magFilter; t.minFilter = srcTex.minFilter; t.wrapS = srcTex.wrapS; t.wrapT = srcTex.wrapT;
  t.generateMipmaps = srcTex.generateMipmaps;
  recolorCache.set(key, t);
  return t;
}

// ---- Procedural truffle mesh ----
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
export function truffleGeometry(bump = 0.25, seed = 1) {
  const g = new THREE.IcosahedronGeometry(0.5, 4);
  const pos = g.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    let d = 0;
    d += (hash3(Math.round(n.x * 6 + seed), Math.round(n.y * 6), Math.round(n.z * 6)) - 0.5) * bump * 0.9;
    d += Math.sin(n.x * 9 + seed) * Math.sin(n.y * 8) * Math.sin(n.z * 7) * bump * 0.5;
    d += (hash3(n.x * 40, n.y * 40, n.z * 40 + seed) - 0.5) * 0.06;
    v.copy(n).multiplyScalar(0.5 * (1 + d));
    v.y *= 0.85;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const geoCache = new Map();
export function truffleMesh(type) {
  if (!geoCache.has(type.id)) geoCache.set(type.id, truffleGeometry(type.bump, type.id.length * 3.7));
  const col = new THREE.Color(type.body);
  const mat = new THREE.MeshStandardMaterial({
    color: col, roughness: type.metal ? 0.35 : 0.85, metalness: type.metal ?? 0,
    emissive: col, emissiveIntensity: type.shine ?? 0,
  });
  const m = new THREE.Mesh(geoCache.get(type.id), mat);
  m.castShadow = true;
  m.userData.rainbow = !!type.rainbow;
  return m;
}

// Soft glow sprite texture
let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
