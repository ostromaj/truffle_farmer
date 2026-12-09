import * as THREE from 'three';
import { model, instanced, glowTexture } from './assets.js';
import { FARMS } from './data.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return (h(xi, zi) * (1 - u) + h(xi + 1, zi) * u) * (1 - v) + (h(xi, zi + 1) * (1 - u) + h(xi + 1, zi + 1) * u) * v;
}
function fbm(x, z) { return vnoise(x, z) * 0.6 + vnoise(x * 2.1, z * 2.1) * 0.28 + vnoise(x * 4.3, z * 4.3) * 0.12; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const PLAY_RADIUS = 76;

// Sky keyframes: [t, top, bottom, sunColor, sunIntensity, hemiIntensity]
const SKIES = {
  normal: [[0, '#7c9bd6', '#ffc7a1', '#ffcf9a', 1.1, 0.9], [0.22, '#4e9ae6', '#cfe8ff', '#fff2dc', 2.5, 1.25], [0.62, '#4a96e3', '#d6ecff', '#fff2dc', 2.5, 1.25], [0.82, '#6688cf', '#ffd08a', '#ffb35c', 2.1, 1.05], [1, '#2c3770', '#ff8c6a', '#ff7a4a', 0.8, 0.65]],
  autumn: [[0, '#8a96cc', '#ffbf8f', '#ffc489', 1.1, 0.9], [0.22, '#5a98d8', '#ffe2bd', '#ffe8c8', 2.4, 1.2], [0.62, '#5a98d8', '#ffe2bd', '#ffe8c8', 2.4, 1.2], [0.82, '#6a7ec4', '#ffb46a', '#ff9e48', 2.1, 1.0], [1, '#3a3268', '#ff7a55', '#ff6a3a', 0.8, 0.6]],
  misty:  [[0, '#8ea3b8', '#d8c8c0', '#ffd9b8', 0.9, 1.0], [0.22, '#7fa3c0', '#dde8ee', '#f4f6ff', 2.0, 1.3], [0.62, '#7fa3c0', '#dde8ee', '#f4f6ff', 2.0, 1.3], [0.82, '#7a8cb4', '#f0c9a0', '#ffc78a', 1.7, 1.1], [1, '#3a4266', '#c9907a', '#ff9a6a', 0.7, 0.7]],
  twilight:[[0, '#2e3478', '#9a6ab8', '#c8d0ff', 1.6, 1.25], [0.5, '#34448a', '#b080d0', '#d8deff', 1.9, 1.35], [0.82, '#2e3478', '#d07aaa', '#ffc0dc', 1.7, 1.25], [1, '#1d1c50', '#7a4a8a', '#aa9aff', 1.1, 1.0]],
  golden: [[0, '#8aa0d8', '#ffd09a', '#ffd08a', 1.3, 1.0], [0.22, '#6aa8e8', '#ffeec4', '#fff0c8', 2.6, 1.3], [0.62, '#6aa8e8', '#ffeec4', '#fff0c8', 2.6, 1.3], [0.82, '#7a90d0', '#ffc860', '#ffb040', 2.4, 1.15], [1, '#3a3a70', '#ff9a5a', '#ff8a3a', 1.0, 0.7]],
};
function sampleSky(keys, t) {
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) if (t >= keys[i][0] && t <= keys[i + 1][0]) { a = keys[i]; b = keys[i + 1]; break; }
  const k = b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]);
  const c = (i) => new THREE.Color(a[i]).lerp(new THREE.Color(b[i]), k);
  return { top: c(1), bottom: c(2), sun: c(3), sunI: a[4] + (b[4] - a[4]) * k, hemiI: a[5] + (b[5] - a[5]) * k };
}

export class World {
  constructor(renderer, { lowQuality = false } = {}) {
    this.renderer = renderer; this.low = lowQuality;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xcfe8ff, 40, 170);
    this.colliders = []; this.trees = []; this.anims = [];
    this.farmGroup = null; this.farm = null;

    // Sky dome
    const skyGeo = new THREE.SphereGeometry(400, 24, 12);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.15,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.8)),1.0); }',
    });
    this.sky = new THREE.Mesh(skyGeo, this.skyMat); this.sky.renderOrder = -10; this.scene.add(this.sky);

    // Sun glow sprite + stars
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff0c0, fog: false, depthWrite: false, transparent: true, opacity: 0.9 }));
    this.sunSprite.scale.setScalar(70); this.scene.add(this.sunSprite);
    const sg = new THREE.BufferGeometry(); const sp = [];
    const r = rng(7);
    for (let i = 0; i < 500; i++) { const th = r() * Math.PI * 2, ph = r() * 1.2 + 0.15; sp.push(Math.cos(th) * Math.cos(ph) * 380, Math.sin(ph) * 380, Math.sin(th) * Math.cos(ph) * 380); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff6d8, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.scene.add(this.stars);

    // Lights
    this.hemi = new THREE.HemisphereLight(0xdfefff, 0x5a7040, 1.2); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.4);
    this.sun.castShadow = true;
    const sz = this.low ? 1024 : 2048;
    this.sun.shadow.mapSize.set(sz, sz);
    const sc = this.sun.shadow.camera; sc.left = -35; sc.right = 35; sc.top = 35; sc.bottom = -35; sc.near = 1; sc.far = 160;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun); this.scene.add(this.sun.target);

    // Clouds
    this.clouds = new THREE.Group();
    const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: 0.92, fog: false });
    const cg = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 5; j++) { const m = new THREE.Mesh(cg, cm); m.position.set((j - 2) * 4 + r() * 2, r() * 2, r() * 3); m.scale.setScalar(3 + r() * 3); c.add(m); }
      const a = r() * Math.PI * 2, d = 140 + r() * 120;
      c.position.set(Math.cos(a) * d, 70 + r() * 30, Math.sin(a) * d); c.scale.y = 0.6;
      this.clouds.add(c);
    }
    this.scene.add(this.clouds);
    this.cloudMat = cm;

    this.fireflies = null;
    this.t = 0.3;
  }

  heightAt(x, z) {
    const d = Math.hypot(x, z);
    let h = (fbm(x * 0.03 + this.seedOff, z * 0.03) - 0.45) * 5.5 * smooth(16, 42, d);
    h += smooth(78, 105, d) * 9 * (0.6 + fbm(x * 0.05, z * 0.05));
    // flatten the yard
    return h;
  }

  build(farmId) {
    if (this.farmGroup) { this.scene.remove(this.farmGroup); this.farmGroup.traverse(o => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); } }); }
    this.farm = FARMS.find(f => f.id === farmId) || FARMS[0];
    const F = this.farm;
    this.seedOff = FARMS.indexOf(F) * 17.3;
    const R = rng(1000 + FARMS.indexOf(F) * 97);
    const G = new THREE.Group(); this.farmGroup = G; this.scene.add(G);
    this.colliders = []; this.trees = []; this.anims = []; this.lanterns = [];
    const add = (o, x, z, rot = 0, col = 0) => { o.position.set(x, this.heightAt(x, z), z); o.rotation.y = rot; G.add(o); if (col) this.colliders.push({ x, z, r: col }); return o; };

    // --- Terrain ---
    const size = 260, seg = this.low ? 90 : 130;
    const tg = new THREE.PlaneGeometry(size, size, seg, seg); tg.rotateX(-Math.PI / 2);
    const pos = tg.attributes.position; const cols = [];
    const g0 = new THREE.Color(F.ground[0]), g1 = new THREE.Color(F.ground[1]), g2 = new THREE.Color(F.ground[2]), dirt = new THREE.Color(F.dirt);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, this.heightAt(x, z));
      const n = fbm(x * 0.06 + 3, z * 0.06); const n2 = fbm(x * 0.2, z * 0.2);
      const c = g0.clone().lerp(g1, smooth(0.35, 0.7, n)).lerp(g2, smooth(0.5, 0.8, n2) * 0.6);
      const d = Math.hypot(x, z);
      // dirt yard + path to the stand
      const yard = 1 - smooth(7, 13, Math.hypot(x - 1, z - 2));
      c.lerp(dirt, yard * 0.75 * (0.7 + n2 * 0.3));
      c.multiplyScalar(0.92 + n2 * 0.16);
      if (d > 90) c.lerp(g2, 0.4);
      cols.push(c.r, c.g, c.b);
    }
    tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    tg.computeVertexNormals();
    const ground = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true }));
    ground.receiveShadow = true; ground.userData.own = true; G.add(ground);
    this.ground = ground;

    // --- Farmyard ---
    const barnH = { barnlvl1: 6.5, barnlvl2: 8, barnlvl3: 9 }[F.barn];
    add(model(F.barn, barnH), -15, -11, 0.55, 4.6);
    add(model('towerlvl1', 9), 17, -15, -0.6, 3);
    const stall = add(model('building_market_red', 3.4), 7.5, 2, -Math.PI / 2 - 0.35, 0);
    this.stand = { x: 7.5, z: 2, front: new THREE.Vector3(4.6, 0, 3.2) };
    this.colliders.push({ x: 8.4, z: 1.4, r: 2.4 });
    const sign = this.makeSign('TRUFFLES\nBOUGHT HERE!', '#7a3b1e');
    sign.position.set(5.2, this.heightAt(5.2, 5.4), 5.4); sign.rotation.y = -0.9; G.add(sign);
    add(model('truck', 2.5), -7.5, 5.5, 0.9, 1.8);
    this.truck = { x: -7.5, z: 5.5 };
    const tsign = this.makeSign('FARM MAP\n(press M)', '#2e5a8a'); tsign.position.set(-5.2, this.heightAt(-5.2, 7.6), 7.6); tsign.rotation.y = 0.5; G.add(tsign);
    add(model('building_well_red', 3.2), 2, -9, 0.4, 1.3);
    add(model('haystackround', 1.9), -21, -3, 0.3, 2.2);
    add(model('haystackcube', 1.6), -19, -5.5, 1.1, 0.9);
    add(model('haystackcube', 1.6), -7.5, -15, 0.2, 0.9);
    add(model('woodenbox_001', 1.8), -9.5, -6, 0.2, 1.3);
    add(model('barrel', 1.1), 10.5, -1.5, 0.2, 0.5);
    add(model('barrel', 1.1), 11.2, -0.3, 1.2, 0.5);
    add(model('crate_A_big', 0.9), 4.3, -1.2, 0.4, 0.6);
    add(model('crate_open', 0.7), 3.6, -0.2, 1.4, 0.6);
    add(model('wheelbarrow', 1.1), -3.5, -5.5, 2.2, 0.9);
    add(model('cart', 2.2), -22, 7, 1.3, 2.2);
    add(model('tractor', 2.3), 15, -6, -0.4, 2.0);
    add(model('mailbox', 1.3), -1.5, 11, 0.2, 0.3);
    add(model('benchlittle', 0.9), 12, 6, -1.8, 0.7);
    add(model('bucketwooden', 0.5), 2.8, -7.4, 0, 0);
    add(model('wateringcan_001', 0.5), 11.6, 5.5, 0.4, 0);
    add(model('pond', 1.3, 3.2), -26, 18, 0.4, 5.5);
    // Lantern posts (glow at dusk)
    for (const [x, z, a] of [[5.5, 13.5, 0.3], [-4, -3, 2.5], [12, -10, -0.8], [-12, 3, 1.4]]) {
      const l = add(model('post_lantern', 3.2), x, z, a, 0.3);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffb040, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      gl.position.set(0, 2.05, 1.05); gl.scale.setScalar(2.2); l.add(gl);
      this.lanterns.push(gl);
    }
    // Crop patch with scarecrow
    const crops = { corn: [], carrot_: [], wheat: [] };
    for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) {
      const kind = i < 2 ? 'corn' : i < 4 ? 'carrot_' : 'wheat';
      const x = 18 + j * 1.3 + (R() - 0.5) * 0.3, z = 7 + i * 1.5 + (R() - 0.5) * 0.3;
      crops[kind].push({ x, y: this.heightAt(x, z), z, rot: R() * 6, s: 0.8 + R() * 0.4 });
    }
    G.add(instanced('corn', 1.4, crops.corn));
    G.add(instanced('carrot_', 0.7, crops.carrot_));
    G.add(instanced('wheat', 1.3, crops.wheat));
    add(model('scarecrow', 2.4), 22.5, 11.5, -0.6, 0.5);
    this.colliders.push({ x: 22, z: 10.5, r: 5 }); // keep crops tidy

    // Fence around the yard with a few gaps
    const posts = [];
    const rails = [];
    const FR = 24;
    for (let a = 0; a < Math.PI * 2; a += 0.11) {
      const gap = [0.05, 1.6, 3.1, 4.7].some(g => Math.abs(((a - g + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.22);
      if (gap) continue;
      const x = Math.cos(a) * FR, z = Math.sin(a) * FR;
      posts.push({ x, y: this.heightAt(x, z), z, rot: R() * 0.3 });
      const a2 = a + 0.11, x2 = Math.cos(a2) * FR, z2 = Math.sin(a2) * FR;
      const gap2 = [0.05, 1.6, 3.1, 4.7].some(g => Math.abs(((a2 - g + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.22);
      if (!gap2) {
        for (const hh of [0.45, 0.85]) {
          const rail = model('fencemiddle', null, 1); const len = Math.hypot(x2 - x, z2 - z);
          rail.scale.set(len / 0.82, 1.3, 1.3);
          const mx = (x + x2) / 2, mz = (z + z2) / 2;
          rail.position.set(mx, this.heightAt(mx, mz) + hh, mz); rail.rotation.y = -Math.atan2(z2 - z, x2 - x);
          rails.push(rail);
        }
      }
    }
    G.add(instanced('fence_', 1.2, posts));
    rails.forEach(r => G.add(r));
    this.fenceRadius = FR;

    // --- Trees (truffle groves) ---
    const treeItems = {}; F.trees.forEach(t => treeItems[t] = []);
    const groves = [];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + R() * 0.5; const d = 34 + R() * 30; groves.push([Math.cos(a) * d, Math.sin(a) * d]); }
    const treeH = (t) => t.startsWith('Pine') ? 9 + R() * 4 : t.startsWith('Twisted') ? 10 + R() * 3 : t.startsWith('Dead') ? 8 + R() * 2 : 7.5 + R() * 3.5;
    const placeTree = (x, z, ring = false) => {
      if (Math.hypot(x, z) < FR + 3 && !ring) return;
      if (this.colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 2)) return;
      const t = F.trees[Math.floor(R() * F.trees.length)];
      const h = treeH(t);
      const key = ring ? t + '|ring' : t;
      (treeItems[key] ||= []).push({ x, y: this.heightAt(x, z) - 0.1, z, rot: R() * 6.28, s: h / 8 });
      if (!ring) { this.colliders.push({ x, z, r: 0.7 }); this.trees.push({ x, z }); }
    };
    for (const [gx, gz] of groves) { const n = 5 + Math.floor(R() * 4); for (let i = 0; i < n; i++) placeTree(gx + (R() - 0.5) * 18, gz + (R() - 0.5) * 18); }
    for (let i = 0; i < 18; i++) { const a = R() * 6.28, d = 28 + R() * 45; placeTree(Math.cos(a) * d, Math.sin(a) * d); }
    // edge forest ring (no colliders, visual)
    for (let i = 0; i < (this.low ? 55 : 90); i++) { const a = R() * 6.28, d = 84 + R() * 40; placeTree(Math.cos(a) * d, Math.sin(a) * d, true); }
    const leafOpts = F.goldLeaves ? { tint: 0xffd24a, tintMat: m => /Leaves/.test(m.name) } : {};
    const ringItems = [];
    for (const k in treeItems) { const [t, ring] = k.split('|'); if (ring) ringItems.push(...treeItems[k]); else G.add(instanced(t, 8, treeItems[k], leafOpts)); }
    G.add(this.lowPolyForest(ringItems, F));

    // --- Scatter ---
    const scatter = (name, h, n, minD, maxD, opts = {}) => {
      const items = [];
      for (let i = 0; i < n; i++) {
        let x, z;
        if (opts.nearTrees && this.trees.length) { const t = this.trees[Math.floor(R() * this.trees.length)]; const a = R() * 6.28, d = 1 + R() * 3; x = t.x + Math.cos(a) * d; z = t.z + Math.sin(a) * d; }
        else { const a = R() * 6.28, d = minD + R() * (maxD - minD); x = Math.cos(a) * d; z = Math.sin(a) * d; }
        if (!opts.anywhere && Math.hypot(x - 1, z - 2) < 13) continue;
        if (opts.col && this.colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 1.5)) continue;
        items.push({ x, y: this.heightAt(x, z) - 0.05, z, rot: R() * 6.28, s: 0.7 + R() * 0.6 });
        if (opts.col) this.colliders.push({ x, z, r: opts.col * (items[items.length - 1].s) });
      }
      G.add(instanced(name, h, items, opts));
      return items;
    };
    const q = this.low ? 0.55 : 1;
    scatter('Grass_Common_Short', 0.55, 900 * q, 6, 80, { shadow: false });
    scatter('Grass_Common_Tall', 0.8, 380 * q, 10, 80, { shadow: false });
    scatter('Grass_Wispy_Tall', 0.8, 160 * q, 20, 85, { shadow: false });
    scatter('Clover_1', 0.3, 140 * q, 8, 70, { shadow: false });
    scatter(F.id === 'maple' ? 'Bush_Common' : 'Bush_Common_Flowers', 1.4, 40, 26, 78, { col: 0.8 });
    scatter('Flower_3_Group', 0.6, 90 * q, 12, 75, { shadow: false });
    scatter('Flower_4_Group', 0.6, 70 * q, 12, 75, { shadow: false });
    scatter('Fern_1', 0.7, 60 * q, 0, 0, { nearTrees: true, shadow: false });
    scatter('Rock_Medium_' + (1 + Math.floor(R() * 3)), 1.2, 14, 28, 75, { col: 1.3 });
    scatter('Rock_Medium_2', 0.9, 10, 28, 75, { col: 1.0 });
    const glow = F.id === 'moon';
    scatter('Mushroom_Common', 0.35, glow ? 90 : 35, 0, 0, { nearTrees: true, shadow: false, ...(glow ? { emissive: 0x6af0ff, emissiveMat: () => true } : {}) });
    scatter('Mushroom_Laetiporus', 0.45, glow ? 30 : 14, 0, 0, { nearTrees: true, shadow: false, ...(glow ? { emissive: 0xff7ae0, emissiveMat: () => true } : {}) });
    if (F.id === 'gold' || F.id === 'maple') scatter('wheat', 1.2, 200 * q, 26, 80, { shadow: false });
    if (F.id === 'pine') scatter('Rock_Medium_3', 1.6, 14, 30, 78, { col: 1.5 });

    // Fireflies (twilight / dusk)
    if (this.fireflies) { this.scene.remove(this.fireflies); this.fireflies = null; }
    const ffg = new THREE.BufferGeometry(); const ffp = [];
    for (let i = 0; i < (glow ? 260 : 120); i++) { const a = R() * 6.28, d = 6 + R() * 70; const x = Math.cos(a) * d, z = Math.sin(a) * d; ffp.push(x, this.heightAt(x, z) + 0.6 + R() * 2.5, z); }
    ffg.setAttribute('position', new THREE.Float32BufferAttribute(ffp, 3));
    this.fireflyBase = ffp.slice();
    this.fireflies = new THREE.Points(ffg, new THREE.PointsMaterial({ map: glowTexture(), color: glow ? 0x9ff0ff : 0xfff07a, size: 0.5, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(this.fireflies);

    this.spawn = new THREE.Vector3(0.5, 0, 11);
    return this;
  }

  // Cheap far-away trees (seen through fog) so phones and Chromebooks stay smooth
  lowPolyForest(items, F) {
    const leaf = { sunny: [0x4f8a3a, 0x5f9a44], maple: [0xb8402a, 0xd87a2a], pine: [0x2f5e3e, 0x3a6e48], moon: [0x3a6e7a, 0x4a5e8a], gold: [0xd8b43a, 0xc89a2a] }[F.id] || [0x4f8a3a, 0x5f9a44];
    const pine = F.id === 'pine';
    const paint = (g, c) => { const col = new THREE.Color(c); const a = []; for (let i = 0; i < g.attributes.position.count; i++) a.push(col.r, col.g, col.b); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return g; };
    const trunk = paint(new THREE.CylinderGeometry(0.25, 0.4, 3, 6).translate(0, 1.5, 0), 0x6a4a30);
    const parts = [trunk];
    if (pine) { parts.push(paint(new THREE.ConeGeometry(2.4, 4.5, 7).translate(0, 4.5, 0), leaf[0]), paint(new THREE.ConeGeometry(1.7, 3.5, 7).translate(0, 6.8, 0), leaf[1])); }
    else { parts.push(paint(new THREE.IcosahedronGeometry(2.4, 0).translate(0, 4.8, 0), leaf[0]), paint(new THREE.IcosahedronGeometry(1.7, 0).translate(0.9, 6.2, 0.3), leaf[1])); }
    const geo = mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), items.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    items.forEach((it, i) => { const sc = it.s * 1.1; q.setFromAxisAngle(up, it.rot); m.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(sc, sc * (0.9 + (i % 5) * 0.06), sc)); mesh.setMatrixAt(i, m); });
    mesh.userData.own = true; mesh.computeBoundingSphere();
    return mesh;
  }

  makeSign(text, color) {
    const g = new THREE.Group();
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#c99a62'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#7a5530'; x.lineWidth = 10; x.strokeRect(5, 5, 246, 118);
    for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(90,60,30,0.15)'; x.fillRect(0, 18 + i * 20, 256, 3); }
    x.fillStyle = color; x.font = 'bold 30px "Lilita One", "Arial Black", sans-serif'; x.textAlign = 'center';
    text.split('\n').forEach((l, i) => x.fillText(l, 128, 55 + i * 40));
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.08), [0, 0, 0, 0, 0, 0].map((_, i) => new THREE.MeshLambertMaterial(i === 4 || i === 5 ? { map: tex } : { color: 0x9a6a3a })));
    board.position.y = 1.5; board.castShadow = true; board.userData.own = true;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), new THREE.MeshLambertMaterial({ color: 0x6a4a2a }));
    post.position.y = 0.8; post.castShadow = true;
    g.add(board, post);
    return g;
  }

  // t: 0..1 through the day
  update(t, dt, playerPos, time) {
    this.t = t;
    const s = sampleSky(SKIES[this.farm.sky] || SKIES.normal, Math.min(1, t));
    this.skyMat.uniforms.top.value.copy(s.top);
    this.skyMat.uniforms.bottom.value.copy(s.bottom);
    this.scene.fog.color.copy(s.bottom).lerp(s.top, 0.25);
    const misty = this.farm.sky === 'misty';
    this.scene.fog.near = misty ? 18 : 40; this.scene.fog.far = misty ? 120 : 175;
    this.sun.color.copy(s.sun); this.sun.intensity = s.sunI;
    this.hemi.intensity = s.hemiI; this.hemi.color.copy(s.top).lerp(new THREE.Color(0xffffff), 0.55);
    // sun arc
    const ang = -0.15 + t * (Math.PI + 0.3);
    const twilight = this.farm.sky === 'twilight';
    const elev = twilight ? 0.45 + Math.sin(t * Math.PI) * 0.25 : Math.max(0.12, Math.sin(ang) * 1.0);
    const dir = new THREE.Vector3(Math.cos(ang), elev, -0.45).normalize();
    this.sun.position.copy(playerPos).addScaledVector(dir, 70);
    this.sun.target.position.copy(playerPos);
    this.sky.position.copy(playerPos); this.stars.position.copy(playerPos);
    this.sunSprite.position.copy(playerPos).addScaledVector(dir, 330);
    this.sunSprite.material.color.copy(s.sun);
    const dark = twilight ? 0.85 : smooth(0.8, 1.0, t);
    this.stars.material.opacity = dark;
    this.fireflies.material.opacity = Math.max(dark, this.farm.id === 'moon' ? 0.9 : 0) * 0.9;
    this.cloudMat.color.copy(s.bottom).lerp(new THREE.Color(0xffffff), 0.6);
    this.clouds.rotation.y += dt * 0.004;
    // fireflies drift
    const p = this.fireflies.geometry.attributes.position; const b = this.fireflyBase;
    if (this.fireflies.material.opacity > 0.01) {
      for (let i = 0; i < p.count; i++) p.setXYZ(i, b[i * 3] + Math.sin(time * 0.6 + i) * 0.6, b[i * 3 + 1] + Math.sin(time * 0.9 + i * 1.7) * 0.4, b[i * 3 + 2] + Math.cos(time * 0.5 + i * 0.7) * 0.6);
      p.needsUpdate = true;
    }
    // lanterns glow at dusk
    const lamp = Math.max(dark, smooth(0.75, 0.95, t));
    for (const l of this.lanterns) l.material.opacity = lamp * 0.9;
    return { golden: t > 0.8 };
  }

  collide(pos, radius = 0.4) {
    for (const c of this.colliders) {
      const dx = pos.x - c.x, dz = pos.z - c.z; const d = Math.hypot(dx, dz); const min = c.r + radius;
      if (d < min && d > 0.0001) { pos.x = c.x + dx / d * min; pos.z = c.z + dz / d * min; }
    }
    const d = Math.hypot(pos.x, pos.z);
    if (d > PLAY_RADIUS) { pos.x *= PLAY_RADIUS / d; pos.z *= PLAY_RADIUS / d; }
  }
}
