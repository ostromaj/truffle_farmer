import * as THREE from 'three';
import { model, animations, recolorTexture, glowTexture } from './assets.js';
import { BREEDS, SHINY } from './data.js';
import { sfx } from './audio.js';

export function breedOf(id) { return id === 'golden' ? SHINY : (BREEDS.find(b => b.id === id) || BREEDS[0]); }

// Build a pig model (used for the companion, title screens and the starter pick)
export function buildPigModel(breedId, height = 0.8) {
  const breed = breedOf(breedId);
  const wrap = model(breed.model, height);
  const inner = wrap.children[0];
  if (breed.color) {
    inner.traverse(o => {
      if (o.isMesh) { o.material = o.material.clone(); if (o.material.map) o.material.map = recolorTexture(o.material.map, breed.color); if (breed.shiny) { o.material.metalness = 0.35; o.material.roughness = 0.4; } }
    });
  }
  const mixer = new THREE.AnimationMixer(inner);
  const actions = {};
  for (const clip of animations(breed.model)) actions[clip.name] = mixer.clipAction(clip);
  let current = null;
  const play = (name, fade = 0.25, speed = 1) => {
    const a = actions[name]; if (!a) return;
    a.timeScale = speed;
    if (current === a) return;
    a.reset().fadeIn(fade).play();
    if (current) current.fadeOut(fade);
    current = a;
  };
  play('idle', 0);
  if (breed.shiny) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd23f, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.setScalar(height * 2.6); sp.position.y = height * 0.5; wrap.add(sp);
  }
  return { obj: wrap, inner, mixer, actions, play, breed };
}

// ---- Cosmetics (simple handmade meshes that sit on the pig's head) ----
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
function makeCosmetic(id, w) {
  const g = new THREE.Group();
  if (id === 's_straw') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.72, w * 0.75, w * 0.05, 20), M(0xe8c56a));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.33, w * 0.38, w * 0.3, 16), M(0xe2bb5a));
    top.position.y = w * 0.17; const band = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.385, w * 0.385, w * 0.07, 16), M(0xc0392b)); band.position.y = w * 0.06;
    g.add(brim, top, band);
  } else if (id === 's_top') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.5, w * 0.04, 20), M(0x1d1d22));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.32, w * 0.55, 18), M(0x1d1d22));
    top.position.y = w * 0.29; const band = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.325, w * 0.325, w * 0.1, 18), M(0xb0203a)); band.position.y = w * 0.08;
    g.add(brim, top, band);
  } else if (id === 's_crown') {
    const gold = M(0xffc93c, { metalness: 0.8, roughness: 0.3, emissive: 0x5a3a00, emissiveIntensity: 0.3 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.36, w * 0.38, w * 0.18, 16, 1, true), gold); ring.material.side = THREE.DoubleSide; ring.position.y = w * 0.09;
    g.add(ring);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(w * 0.07, w * 0.2, 6), gold); sp.position.set(Math.cos(a) * w * 0.36, w * 0.27, Math.sin(a) * w * 0.36); g.add(sp);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(w * 0.04, 8, 6), M([0xe23a5a, 0x3a8ae2, 0x3ae28a][i % 3], { emissive: [0xe23a5a, 0x3a8ae2, 0x3ae28a][i % 3], emissiveIntensity: 0.4 })); gem.position.set(Math.cos(a) * w * 0.38, w * 0.1, Math.sin(a) * w * 0.38); g.add(gem); }
  } else if (id === 's_flower') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.38, w * 0.05, 8, 20), M(0x4a9a3a)); ring.rotation.x = Math.PI / 2; ring.position.y = w * 0.03; g.add(ring);
    const cols = [0xff7aa8, 0xffd23f, 0xffffff, 0xb06bff, 0xff8a3d];
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const f = new THREE.Mesh(new THREE.SphereGeometry(w * 0.08, 8, 6), M(cols[i % 5])); f.position.set(Math.cos(a) * w * 0.38, w * 0.07, Math.sin(a) * w * 0.38); g.add(f); }
  } else if (id === 's_chef') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.34, w * 0.34, w * 0.2, 16), M(0xf4f1ea)); base.position.y = w * 0.1; g.add(base);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const p = new THREE.Mesh(new THREE.SphereGeometry(w * 0.2, 10, 8), M(0xf4f1ea)); p.position.set(Math.cos(a) * w * 0.17, w * 0.33, Math.sin(a) * w * 0.17); g.add(p); }
    const p = new THREE.Mesh(new THREE.SphereGeometry(w * 0.22, 10, 8), M(0xf4f1ea)); p.position.y = w * 0.42; g.add(p);
  } else if (id === 's_wizard') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.6, w * 0.6, w * 0.04, 20), M(0x4b2a8a)); g.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(w * 0.36, w * 0.9, 18), M(0x5a32a8)); cone.position.y = w * 0.46; cone.rotation.z = 0.15; g.add(cone);
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(w * 0.05), M(0xffd23f, { emissive: 0xffd23f, emissiveIntensity: 0.6 })); s.position.set(Math.sin(i * 2.3) * w * 0.2, w * (0.15 + i * 0.13), Math.cos(i * 2.3) * w * 0.2 * (1 - i * 0.15)); g.add(s); }
  } else if (id === 's_bandana') {
    const cloth = new THREE.Mesh(new THREE.ConeGeometry(w * 0.3, w * 0.35, 3), M(0xc0392b)); cloth.rotation.x = Math.PI; cloth.scale.z = 0.25; g.add(cloth);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(w * 0.06, 8, 6), M(0xa82e22)); knot.position.y = w * 0.14; g.add(knot);
  } else if (id === 's_bow') {
    const red = M(0xd62e5a);
    const l = new THREE.Mesh(new THREE.ConeGeometry(w * 0.12, w * 0.22, 4), red); l.rotation.z = Math.PI / 2; l.position.x = -w * 0.11;
    const r = l.clone(); r.rotation.z = -Math.PI / 2; r.position.x = w * 0.11;
    const k = new THREE.Mesh(new THREE.SphereGeometry(w * 0.06, 8, 6), red);
    g.add(l, r, k);
  } else if (id === 's_shades') {
    const black = M(0x111111, { roughness: 0.2, metalness: 0.5 });
    const L = new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, w * 0.18, w * 0.04), black); L.position.x = -w * 0.2;
    const R = L.clone(); R.position.x = w * 0.2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.14, w * 0.04, w * 0.03), black);
    g.add(L, R, b);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function dressPig(p, equipped) {
  if (p.cosmetics) for (const c of p.cosmetics) c.parent && c.parent.remove(c);
  p.cosmetics = [];
  const body = p.inner.getObjectByName('body');
  if (!body) return;
  p.obj.updateMatrixWorld(true);
  // the cube-pet body IS the head; measure only its own mesh (not legs)
  const box = new THREE.Box3();
  body.traverse(o => { if (o.isMesh) box.expandByObject(o); });
  const sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const w = sz.x;
  const put = (id, pos, s = 1) => {
    const c = makeCosmetic(id, w * s); c.position.copy(pos);
    p.obj.add(c); c.updateMatrixWorld(true); body.attach(c); p.cosmetics.push(c);
  };
  if (equipped.hat) put(equipped.hat, new THREE.Vector3(ctr.x, box.max.y - sz.y * 0.03, ctr.z - sz.z * 0.08), 0.8);
  if (equipped.face) put(equipped.face, new THREE.Vector3(ctr.x, box.min.y + sz.y * 0.8, box.max.z + 0.01), 0.85);
  if (equipped.neck) put(equipped.neck, new THREE.Vector3(ctr.x, box.min.y + sz.y * 0.16, box.max.z + 0.02), 0.9);
}

// Dress a pig while it stands at the origin in its rest pose (so hats line up), then put it back.
export function dressAtRest(p, eq) {
  const o = p.obj; const parent = o.parent;
  const q = o.quaternion.clone(), pos = o.position.clone(), sc = o.scale.clone();
  if (parent) parent.remove(o);
  o.quaternion.identity(); o.position.set(0, 0, 0); o.scale.set(1, 1, 1);
  const prev = Object.values(p.actions).filter(a => a.isRunning());
  p.mixer.stopAllAction(); p.actions.static?.play(); p.mixer.update(0); o.updateMatrixWorld(true);
  dressPig(p, eq);
  p.actions.static?.stop(); prev.forEach(a => a.play());
  o.quaternion.copy(q); o.position.copy(pos); o.scale.copy(sc);
  if (parent) parent.add(o);
}

// ---- Speech-bubble sprites ----
const bubbleCache = new Map();
function bubbleTexture(symbol, bg) {
  const key = symbol + bg;
  if (bubbleCache.has(key)) return bubbleCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = bg; x.strokeStyle = '#3a2a1a'; x.lineWidth = 7;
  x.beginPath(); x.arc(64, 56, 44, 0, Math.PI * 2); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(52, 96); x.lineTo(64, 122); x.lineTo(76, 96); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = bg; x.fillRect(50, 88, 28, 12);
  x.fillStyle = '#3a2a1a'; x.font = 'bold 66px "Lilita One", "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(symbol, 64, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  bubbleCache.set(key, t); return t;
}

export class Pig {
  constructor(data, scene, world) {
    this.data = data; this.world = world; this.scene = scene;
    this.level = data.level || 1;
    const m = buildPigModel(data.breed, 1);
    Object.assign(this, m);
    this.obj.userData.pig = true;
    scene.add(this.obj);
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture('!', '#ffd23f'), depthTest: false, transparent: true }));
    this.bubble.scale.setScalar(0.75); this.bubble.renderOrder = 10; this.bubble.visible = false;
    scene.add(this.bubble);
    this.pos = new THREE.Vector3(); this.yaw = 0;
    this.state = 'follow'; this.timer = 0; this.target = null; this.wanderTo = null;
    this.alertCool = 0; this.bubbleT = 0; this.cosmetics = [];
    this.applySize();
  }
  applySize() { const s = 0.55 + Math.min(this.level - 1, 12) * 0.035; this.obj.scale.setScalar(s); this.size = s; }
  dress(eq) { dressAtRest(this, eq); }
  place(x, z) { this.pos.set(x, this.world.heightAt(x, z), z); this.obj.position.copy(this.pos); }
  showBubble(sym, bg = '#ffd23f', dur = 0) { this.bubble.material.map = bubbleTexture(sym, bg); this.bubble.material.needsUpdate = true; this.bubble.visible = true; this.bubbleT = dur; this.bubbleSym = sym; }
  hideBubble() { this.bubble.visible = false; this.bubbleSym = null; }

  moveTo(tx, tz, speed, dt) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z; const d = Math.hypot(dx, dz);
    if (d < 0.05) return d;
    const step = Math.min(d, speed * dt);
    this.pos.x += dx / d * step; this.pos.z += dz / d * step;
    this.world.collide(this.pos, 0.35);
    const want = Math.atan2(dx, dz);
    let diff = want - this.yaw; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 8);
    return d;
  }
  face(tx, tz, dt) { const want = Math.atan2(tx - this.pos.x, tz - this.pos.z); let diff = want - this.yaw; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2; this.yaw += diff * Math.min(1, dt * 6); }

  // ctx: { player:Vector3, playerMoving, hidden:[], speedMul, sniffR, rootTime, onAlert(h), onRooted(h) }
  update(dt, ctx, time) {
    this.mixer.update(dt);
    this.alertCool -= dt; this.timer -= dt;
    const P = ctx.player; const toP = Math.hypot(P.x - this.pos.x, P.z - this.pos.z);
    const walk = 2.4 * ctx.speedMul, run = 5.2 * ctx.speedMul;
    switch (this.state) {
      case 'follow': case 'wander': {
        // look for truffles
        if (this.alertCool <= 0 && ctx.hidden.length) {
          let best = null, bd = ctx.sniffR;
          for (const h of ctx.hidden) { const d = Math.hypot(h.x - this.pos.x, h.z - this.pos.z); if (d < bd) { bd = d; best = h; } }
          if (best) { this.target = best; this.state = 'alert'; ctx.onAlert(best); sfx.alert(); sfx.oink(1.2); this.timer = 0; break; }
        }
        if (toP > 4 || (this.state === 'wander' && toP > 12)) {
          this.state = 'follow';
          const side = new THREE.Vector3(Math.sin(ctx.playerYaw + 2.3), 0, Math.cos(ctx.playerYaw + 2.3)).multiplyScalar(-2.2);
          this.moveTo(P.x + side.x, P.z + side.z, toP > 9 ? run : walk, dt);
          this.play(toP > 9 ? 'run' : 'walk', 0.2, toP > 9 ? 1.2 : 1.1);
        } else if (!ctx.playerMoving) {
          // explore nearby while you stand still
          if (!this.wanderTo || this.timer <= 0) { const a = Math.random() * 6.28, d = 3 + Math.random() * 6; this.wanderTo = { x: P.x + Math.cos(a) * d, z: P.z + Math.sin(a) * d }; this.timer = 3 + Math.random() * 3; this.state = 'wander'; }
          const d = this.moveTo(this.wanderTo.x, this.wanderTo.z, walk * 0.8, dt);
          if (d < 0.3) { this.play(Math.random() < 0.5 ? 'eat' : 'idle', 0.3); if (Math.random() < 0.005) sfx.sniff(); }
          else this.play('walk', 0.2, 0.9);
        } else { this.play('idle', 0.3); this.face(P.x, P.z, dt); }
        break;
      }
      case 'alert': {
        const h = this.target;
        if (!h || h.gone) { this.state = 'follow'; this.hideBubble(); break; }
        this.face(h.x, h.z, dt);
        this.play('gesture-positive', 0.2);
        // keep up if the player walks away
        if (toP > 14) { this.moveTo(P.x, P.z, run, dt); this.play('run', 0.2); }
        if (Math.hypot(h.x - this.pos.x, h.z - this.pos.z) > ctx.sniffR + 8) { this.state = 'follow'; this.hideBubble(); this.target = null; this.alertCool = 2; ctx.onLost && ctx.onLost(); }
        if (Math.sin(time * 3) > 0.995) sfx.oink(1.3);
        break;
      }
      case 'seek': {
        const h = this.target;
        const d = this.moveTo(h.x - Math.sin(this.yaw) * 0.6, h.z - Math.cos(this.yaw) * 0.6, run * 1.1, dt);
        this.play('run', 0.15, 1.3);
        if (d < 0.5) { this.state = 'root'; this.timer = ctx.rootTime; this.play('eat', 0.15, 1.6); this.showBubble('♪', '#ffffff'); }
        break;
      }
      case 'root': {
        this.face(this.target.x, this.target.z, dt);
        if (Math.random() < dt * 6) { ctx.dirt && ctx.dirt(this.target.x, this.target.z, 2); }
        if (Math.random() < dt * 2) sfx.sniff();
        if (this.timer <= 0) {
          this.hideBubble(); ctx.onRooted(this.target);
          // step aside so the farmer can dig
          const a = Math.atan2(this.target.x - P.x, this.target.z - P.z) + Math.PI / 2;
          this.waitSpot = { x: this.target.x + Math.sin(a) * 2.4, z: this.target.z + Math.cos(a) * 2.4 };
          this.target = null; this.state = 'wait'; this.timer = 2.2; sfx.oink(1.4);
        }
        break;
      }
      case 'wait': {
        if (this.timer <= 0) { this.state = 'follow'; this.alertCool = 1.5; }
        const d = this.waitSpot ? this.moveTo(this.waitSpot.x, this.waitSpot.z, walk * 1.3, dt) : 0;
        if (d > 0.2) this.play('walk', 0.2, 1.3); else { this.play('gesture-positive', 0.3); this.face(P.x, P.z, dt); }
        break;
      }
      case 'happy': { this.play('dance', 0.2); this.face(P.x, P.z, dt); if (this.timer <= 0) { this.state = 'follow'; this.hideBubble(); this.alertCool = 1; } break; }
      case 'sad': { this.play('gesture-negative', 0.2); this.face(P.x, P.z, dt); if (this.timer <= 0) { this.state = 'follow'; this.hideBubble(); } break; }
    }
    // personal space: never stand inside the farmer's face
    const px = this.pos.x - P.x, pz = this.pos.z - P.z, pd = Math.hypot(px, pz), minD = 1.6;
    if (pd < minD && this.state !== 'root') { const k = pd < 0.01 ? 1 : minD / pd; this.pos.x = P.x + (pd < 0.01 ? minD : px * k); this.pos.z = P.z + (pd < 0.01 ? 0 : pz * k); }
    this.pos.y = this.world.heightAt(this.pos.x, this.pos.z);
    this.obj.position.copy(this.pos);
    this.obj.rotation.y = this.yaw;
    // bubble
    if (this.bubble.visible) {
      this.bubble.position.set(this.pos.x, this.pos.y + this.size * 1.5 + 0.35 + Math.sin(time * 5) * 0.07, this.pos.z);
      const s = this.bubbleSym === '!' ? 0.75 + Math.sin(time * 8) * 0.06 : 0.6; this.bubble.scale.setScalar(s);
      if (this.bubbleT > 0) { this.bubbleT -= dt; if (this.bubbleT <= 0) this.hideBubble(); }
    }
  }
  look() {
    if (this.state === 'alert' && this.target) { this.state = 'seek'; this.hideBubble(); sfx.oink(1.5); return true; }
    if (this.state === 'follow' || this.state === 'wander') { this.state = 'sad'; this.timer = 1.2; this.showBubble('?', '#ffffff', 1.2); sfx.oink(0.8); return false; }
    return false;
  }
  celebrate() { this.state = 'happy'; this.timer = 2.2; this.showBubble('♥', '#ff9ec4', 2.2); sfx.oink(1.6); }
  sniffOut(sym, color) { this.showBubble(sym, color); }
  dispose() { this.scene.remove(this.obj); this.scene.remove(this.bubble); }
}
