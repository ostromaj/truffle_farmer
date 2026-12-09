import * as THREE from 'three';
import { buildPigModel, dressAtRest } from './pig.js';
import { truffleMesh, glowTexture } from './assets.js';
import { TRUFFLES, RARITIES, BREEDS, SHINY, PIG_NAMES } from './data.js';

export const TITLE_VARIANTS = [
  { id: 'dawn',   farm: 'sunny', t: 0.06, sub: '~ Dawn Patrol ~', glow: '#ffb070' },
  { id: 'rain',   farm: 'sunny', t: 0.45, sub: '~ It\'s Raining Truffles! ~', glow: '#4aa3ff' },
  { id: 'moon',   farm: 'moon',  t: 0.5,  sub: '~ Moonlit Sniff ~', glow: '#b06bff' },
  { id: 'parade', farm: 'maple', t: 0.84, sub: '~ The Great Pig Parade ~', glow: '#ff8a3d' },
  { id: 'golden', farm: 'gold',  t: 0.78, sub: '~ Legends of Golden Valley ~', glow: '#ffd23f' },
];

const pick = a => a[Math.floor(Math.random() * a.length)];

export class TitleDirector {
  constructor(world, camera) { this.world = world; this.cam = camera; this.actors = []; this.items = []; }
  clear() { for (const a of this.actors) this.world.scene.remove(a.obj); for (const i of this.items) this.world.scene.remove(i.obj || i); this.actors = []; this.items = []; }

  start(variant) {
    this.clear();
    this.v = variant; this.time = 0;
    const W = this.world; W.build(variant.farm);
    this.dayT = variant.t;
    const addPig = (breed, x, z, eq = null, h = 0.75) => {
      const p = buildPigModel(breed, h); p.obj.position.set(x, W.heightAt(x, z), z); W.scene.add(p.obj);
      if (eq) dressAtRest(p, eq);
      const a = { ...p, x, z, yaw: 0, t: Math.random() * 10 }; this.actors.push(a); return a;
    };
    const breeds = () => pick(BREEDS).id;
    if (variant.id === 'dawn') {
      const p = addPig(breeds(), 2, 4); p.mode = 'wander';
      const p2 = addPig(breeds(), -2, 3, null, 0.5); p2.mode = 'wander';
    } else if (variant.id === 'rain') {
      const p = addPig(breeds(), 0, 6, { hat: 's_straw' }); p.play('dance'); p.mode = 'stay'; p.yaw = Math.PI * 0.05;
      this.rain = []; this.prefill = 26;
    } else if (variant.id === 'moon') {
      const p = addPig(breeds(), 3, 8, { hat: 's_wizard' }); p.play('eat', 0, 1.4); p.mode = 'stay'; p.yaw = 0.62;
      this.digAt = { x: 3.45, z: 8.6 };
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xb06bff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.position.set(3.45, W.heightAt(3.45, 8.6) + 0.2, 8.6); glow.scale.setScalar(2.2); W.scene.add(glow); this.items.push(glow); this.moonGlow = glow;
    } else if (variant.id === 'parade') {
      const hats = [{ hat: 's_top', neck: 's_bow' }, { hat: 's_flower' }, { hat: 's_crown', face: 's_shades' }, { neck: 's_bandana', hat: 's_straw' }];
      for (let i = 0; i < 4; i++) { const p = addPig(breeds(), -20 + i * 2.2, 14, hats[i], i === 3 ? 0.5 : 0.72); p.mode = 'parade'; p.idx = i; p.play('walk', 0, 1.1); }
    } else if (variant.id === 'golden') {
      const p = addPig('golden', 0, 6, { hat: 's_crown' }); p.mode = 'stay'; p.play('gesture-positive'); p.yaw = 0.3;
      for (let i = 0; i < 5; i++) { const t = TRUFFLES.filter(x => x.r >= 3)[i % 6]; const m = truffleMesh(t); m.scale.setScalar(0.4); const a = i / 5 * Math.PI * 2; m.userData.a = a; W.scene.add(m); this.items.push(m); }
      this.orbitTruffles = true;
    }
  }

  update(dt) {
    this.time += dt; const T = this.time; const W = this.world;
    const cam = this.cam;
    const v = this.v.id;
    if (v === 'dawn') { const a = T * 0.06; cam.position.set(Math.sin(a) * 20, W.heightAt(0, 0) + 6 + Math.sin(T * 0.2) * 1, Math.cos(a) * 20 + 3); cam.lookAt(0, 1.5, 2); }
    if (v === 'rain') { cam.position.set(Math.sin(T * 0.1) * 1.5, 1.9, 9.8); cam.lookAt(0, 1.6, 5); }
    if (v === 'moon') { cam.position.set(5.2 + Math.sin(T * 0.1) * 1.2, 1.9, 12.2); cam.lookAt(3, 1.25, 8); }
    if (v === 'parade') { const x = -12 + ((T * 1.1) % 24); cam.position.set(x - 0.5, 1.7, 19.3); cam.lookAt(x - 1.5, 1.2, 14); }
    if (v === 'golden') { const a = T * 0.15; cam.position.set(Math.sin(a) * 5, 2 + Math.sin(T * 0.3) * 0.4, 6 + Math.cos(a) * 5); cam.lookAt(0, 0.9, 6); }

    for (const p of this.actors) {
      p.mixer.update(dt); p.t += dt;
      if (p.mode === 'wander') {
        if (!p.goal || p.t > 4) { p.goal = { x: (Math.random() - 0.5) * 14, z: (Math.random() - 0.2) * 12 }; p.t = 0; }
        const dx = p.goal.x - p.x, dz = p.goal.z - p.z, d = Math.hypot(dx, dz);
        if (d > 0.3) { p.x += dx / d * dt * 1.6; p.z += dz / d * dt * 1.6; p.yaw = Math.atan2(dx, dz); p.play('walk'); } else p.play(Math.random() < 0.5 ? 'eat' : 'idle');
      }
      if (p.mode === 'parade') { p.x = -12 + ((T * 1.1) % 24) + 1.4 - p.idx * 1.6; p.z = 14 + Math.sin(T * 2 + p.idx) * 0.15; p.yaw = Math.PI / 2; }
      p.obj.position.set(p.x, W.heightAt(p.x, p.z), p.z); p.obj.rotation.y = p.yaw;
    }
    if (v === 'rain') {
      let spawnN = this.prefill > 0 ? this.prefill : (Math.random() < dt * 9 ? 1 : 0); const pre = this.prefill > 0; this.prefill = 0;
      for (let k = 0; k < spawnN; k++) {
        const t = pick(TRUFFLES); const m = truffleMesh(t); m.scale.setScalar(0.25 + t.r * 0.03);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: RARITIES[t.r].glow, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
        glow.scale.setScalar(2.4); m.add(glow);
        m.position.set((Math.random() - 0.5) * 10, pre ? 1 + Math.random() * 10 : 9 + Math.random() * 4, 2 + Math.random() * 6);
        W.scene.add(m); this.items.push(m); this.rain.push({ m, vy: 0, life: 6, spin: (Math.random() - 0.5) * 6 });
      }
      for (const r of this.rain) {
        r.vy -= 9.8 * dt; r.m.position.y += r.vy * dt; r.m.rotation.x += r.spin * dt; r.life -= dt;
        const gy = W.heightAt(r.m.position.x, r.m.position.z) + 0.12;
        if (r.m.position.y < gy) { r.m.position.y = gy; r.vy = -r.vy * 0.45; r.spin *= 0.6; }
        if (r.life < 0.5) r.m.scale.multiplyScalar(0.9);
        if (r.life < 0) { W.scene.remove(r.m); }
      }
      this.rain = this.rain.filter(r => r.life > 0);
      if (this.items.length > 80) this.items = this.items.filter(i => i.parent);
    }
    if (v === 'moon' && this.moonGlow) { this.moonGlow.material.opacity = 0.5 + Math.sin(T * 3) * 0.3; this.moonGlow.material.color.setHSL(0.75 + Math.sin(T * 0.5) * 0.08, 0.9, 0.6); }
    if (this.orbitTruffles) this.items.forEach((m, i) => { const a = m.userData.a + T * 0.8; m.position.set(Math.cos(a) * 1.3, 1.3 + Math.sin(T * 2 + i) * 0.2, 6 + Math.sin(a) * 1.3); m.rotation.y += dt * 2; });
    return this.dayT;
  }
}

// ---- Starter pick ----
export function rollStarters() {
  const pool = BREEDS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  const out = pool.map(b => ({ breed: b.id }));
  if (Math.random() < 1 / 20) out[Math.floor(Math.random() * 3)].breed = SHINY.id;
  return out;
}
export function randomName() { return pick(PIG_NAMES); }

export class StarterDirector {
  constructor(world, camera) { this.world = world; this.cam = camera; this.pigs = []; this.items = []; this.sel = -1; }
  start(starters) {
    const W = this.world; W.build('sunny'); this.time = 0;
    for (const p of this.pigs) W.scene.remove(p.obj); for (const i of this.items) W.scene.remove(i);
    this.pigs = []; this.items = [];
    starters.forEach((s, i) => {
      const x = (i - 1) * 2.2, z = 3;
      const p = buildPigModel(s.breed, 0.62);
      p.obj.position.set(x, W.heightAt(x, z), z); p.obj.rotation.y = 0; W.scene.add(p.obj);
      const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: qTex(), transparent: true, depthTest: false }));
      q.scale.setScalar(0.55); q.position.set(x, W.heightAt(x, z) + 1.25, z); q.renderOrder = 5; W.scene.add(q);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 32), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, W.heightAt(x, z) + 0.05, z); W.scene.add(ring);
      this.items.push(q, ring);
      this.pigs.push({ ...p, q, ring, x, z, base: W.heightAt(x, z), hop: 0 });
    });
  }
  select(i) { this.sel = i; const p = this.pigs[i]; if (p) { p.play('dance'); p.hop = 0.5; } this.pigs.forEach((q, j) => { if (j !== i) q.play('idle'); }); }
  pickAt(ndc) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.cam);
    let best = -1, bd = 1e9;
    this.pigs.forEach((p, i) => { const hit = ray.intersectObject(p.obj, true)[0]; if (hit && hit.distance < bd) { bd = hit.distance; best = i; } });
    return best;
  }
  update(dt) {
    this.time += dt; const T = this.time;
    const s = this.sel >= 0 ? this.pigs[this.sel] : null;
    const tx = s ? s.x * 0.6 : 0, tz = s ? 6.2 : 7.4;
    const base = this.world.heightAt(0, 3);
    this.cam.position.lerp(new THREE.Vector3(tx, base + (s ? 1.3 : 1.8), tz), Math.min(1, dt * 3));
    const look = new THREE.Vector3(s ? s.x * 0.9 : 0, base + (s ? -0.35 : 0.55), 3);
    this._look = this._look ? this._look.lerp(look, Math.min(1, dt * 3)) : look;
    this.cam.lookAt(this._look);
    this.pigs.forEach((p, i) => {
      p.mixer.update(dt);
      p.q.position.y = p.base + 1.2 + Math.sin(T * 3 + i) * 0.08; p.q.visible = i !== this.sel;
      p.ring.material.opacity = i === this.sel ? 0.8 : 0; p.ring.rotation.z += dt;
      p.obj.rotation.y = Math.sin(T * 0.8 + i * 2) * 0.35;
      if (p.hop > 0) { p.hop -= dt; }
    });
  }
}
let _q = null;
function qTex() {
  if (_q) return _q;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#b06bff'; x.strokeStyle = '#2a1a3a'; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fill(); x.stroke();
  x.fillStyle = '#fff'; x.font = 'bold 80px "Lilita One", "Arial Black"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 64, 70);
  _q = new THREE.CanvasTexture(c); _q.colorSpace = THREE.SRGBColorSpace; return _q;
}
