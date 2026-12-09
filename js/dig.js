import * as THREE from 'three';
import { TRUFFLES, RARITIES } from './data.js';
import { truffleMesh, glowTexture } from './assets.js';

export function rollTruffle(farm, rareMul = 1) {
  const w = farm.weights.map((x, i) => i >= 2 ? x * rareMul : x);
  const tot = w.reduce((a, b) => a + b, 0);
  let roll = Math.random() * tot, r = 0;
  for (; r < w.length; r++) { roll -= w[r]; if (roll <= 0) break; }
  r = Math.min(r, 5);
  let pool = TRUFFLES.filter(t => t.r === r && (!t.farms || t.farms.includes(farm.id)));
  if (!pool.length) pool = TRUFFLES.filter(t => t.r === r && !t.farms);
  const type = pool[Math.floor(Math.random() * pool.length)];
  const R = RARITIES[r];
  const depth = R.depth[0] + Math.random() * (R.depth[1] - R.depth[0]);
  const sf = 0.7 + Math.random() * 0.8;
  const grams = Math.round(sf * [32, 45, 60, 80, 110, 150][r]);
  return { type, r, depth, sf, grams };
}

export class TruffleField {
  constructor(scene, world) {
    this.scene = scene; this.world = world;
    this.hidden = []; this.spots = [];
    // dirt particles
    this.maxP = 260;
    this.pMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshLambertMaterial({ color: 0x6a4630 }), this.maxP);
    this.pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.pMesh.frustumCulled = false;
    this.parts = []; for (let i = 0; i < this.maxP; i++) this.parts.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1 });
    this.pi = 0; this.dummy = new THREE.Object3D();
    scene.add(this.pMesh);
    this.spawnTimer = 0;
  }
  setDirtColor(c) { this.pMesh.material.color.set(c).multiplyScalar(0.85); }

  reset(farm) {
    for (const s of this.spots) this.scene.remove(s.group);
    this.spots = []; this.hidden = [];
    this.farm = farm;
    for (let i = 0; i < farm.hidden; i++) this.addHidden();
  }
  addHidden() {
    const W = this.world;
    for (let tries = 0; tries < 30; tries++) {
      let x, z;
      if (W.trees.length && Math.random() < 0.8) { const t = W.trees[Math.floor(Math.random() * W.trees.length)]; const a = Math.random() * 6.28, d = 1.6 + Math.random() * 4; x = t.x + Math.cos(a) * d; z = t.z + Math.sin(a) * d; }
      else { const a = Math.random() * 6.28, d = 26 + Math.random() * 46; x = Math.cos(a) * d; z = Math.sin(a) * d; }
      if (Math.hypot(x, z) > 74 || Math.hypot(x, z) < 25) continue;
      if (W.colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 0.6)) continue;
      if (this.hidden.some(h => Math.hypot(h.x - x, h.z - z) < 5)) continue;
      this.hidden.push({ x, z, gone: false, roll: null });
      return;
    }
  }
  update(dt, time) {
    // respawn hidden truffles slowly
    this.spawnTimer -= dt;
    if (this.farm && this.hidden.length < this.farm.hidden && this.spawnTimer <= 0) { this.addHidden(); this.spawnTimer = 12; }
    // particles
    let any = false;
    for (let i = 0; i < this.maxP; i++) {
      const q = this.parts[i];
      if (q.life > 0) {
        any = true; q.life -= dt; q.v.y -= 12 * dt; q.p.addScaledVector(q.v, dt);
        const gy = this.world.heightAt(q.p.x, q.p.z); if (q.p.y < gy) { q.p.y = gy; q.v.multiplyScalar(0.3); }
        this.dummy.position.copy(q.p); this.dummy.scale.setScalar(q.s * Math.min(1, q.life * 3)); this.dummy.rotation.set(q.life * 7, q.life * 5, 0);
      } else { this.dummy.scale.setScalar(0); }
      this.dummy.updateMatrix(); this.pMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (any || this._wasAny) this.pMesh.instanceMatrix.needsUpdate = true;
    this._wasAny = any;
    // spots
    for (const s of this.spots) {
      s.spark.position.y = s.baseY + 0.7 + Math.sin(time * 3 + s.x) * 0.12;
      s.spark.material.opacity = s.progress > 0 ? 0.35 : 0.85;
      const fill = Math.min(1, s.progress / s.roll.depth);
      s.hole.scale.setScalar(0.35 + fill * 0.75);
      s.rim.scale.set(1 + fill * 0.35, 1 + fill * 0.8, 1 + fill * 0.35);
      if (fill > 0.72) { s.glow.visible = true; s.glow.material.opacity = (fill - 0.72) * 3 * (0.65 + Math.sin(time * 6) * 0.2);
        if (s.roll.r === 5) s.glow.material.color.setHSL((time * 0.3) % 1, 0.9, 0.6); }
    }
  }
  dirt(x, z, n = 6, y = null) {
    const gy = y ?? this.world.heightAt(x, z);
    for (let i = 0; i < n; i++) {
      const q = this.parts[this.pi = (this.pi + 1) % this.maxP];
      q.life = 0.6 + Math.random() * 0.5; q.s = 0.6 + Math.random() * 1.2;
      q.p.set(x + (Math.random() - 0.5) * 0.4, gy + 0.1, z + (Math.random() - 0.5) * 0.4);
      q.v.set((Math.random() - 0.5) * 3, 2.5 + Math.random() * 3, (Math.random() - 0.5) * 3);
    }
  }
  // Pig rooted up a hidden truffle: make a visible dig spot.
  markSpot(h, roll) {
    h.gone = true; this.hidden = this.hidden.filter(x => x !== h);
    const g = new THREE.Group(); const y = this.world.heightAt(h.x, h.z);
    g.position.set(h.x, y, h.z);
    const dirtCol = new THREE.Color(this.farm.dirt);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 0.18, 14), new THREE.MeshLambertMaterial({ color: dirtCol }));
    rim.position.y = 0.04; rim.receiveShadow = true; rim.castShadow = true;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.5, 18), new THREE.MeshBasicMaterial({ color: dirtCol.clone().multiplyScalar(0.25) }));
    hole.rotation.x = -Math.PI / 2; hole.position.y = 0.14;
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe08a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    spark.scale.setScalar(0.9);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: RARITIES[roll.r].glow, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }));
    glow.scale.setScalar(1.6); glow.position.y = 0.3; glow.visible = false;
    // little flag so you can find it again
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 5), new THREE.MeshLambertMaterial({ color: 0x8a6a4a })); pole.position.set(0.7, 0.6, 0);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), new THREE.MeshLambertMaterial({ color: 0xff5a5a, side: THREE.DoubleSide })); flag.position.set(0.9, 1.06, 0);
    g.add(rim, hole, spark, glow, pole, flag);
    this.scene.add(g);
    const s = { x: h.x, z: h.z, baseY: 0, group: g, rim, hole, spark, glow, flag, roll, progress: 0 };
    spark.position.y = 0.7;
    this.spots.push(s);
    this.dirt(h.x, h.z, 14);
    return s;
  }
  removeSpot(s) { this.scene.remove(s.group); this.spots = this.spots.filter(x => x !== s); }
  nearestSpot(pos, maxD = 2.6) {
    let best = null, bd = maxD;
    for (const s of this.spots) { const d = Math.hypot(s.x - pos.x, s.z - pos.z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
}

// The truffle that pops out and spins in front of the camera
export class Reveal {
  constructor(vmScene) {
    this.scene = vmScene; this.active = null;
  }
  show(roll, done) {
    this.clear();
    const g = new THREE.Group();
    const m = truffleMesh(roll.type); m.scale.setScalar(0.28 * (0.8 + roll.sf * 0.3));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: RARITIES[roll.r].glow, transparent: true, depthWrite: false, opacity: 0.9, blending: THREE.AdditiveBlending }));
    glow.scale.setScalar(0.9 + roll.r * 0.15);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 8, 40), new THREE.MeshBasicMaterial({ color: RARITIES[roll.r].glow, transparent: true, opacity: 0.8 }));
    g.add(glow, ring, m);
    // sparkles
    const sg = new THREE.BufferGeometry(); const sp = [];
    for (let i = 0; i < 18 + roll.r * 10; i++) sp.push((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.3);
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const pts = new THREE.Points(sg, new THREE.PointsMaterial({ map: glowTexture(), color: RARITIES[roll.r].glow, size: 0.06, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(pts);
    g.position.set(0, -0.6, -1.1);
    this.scene.add(g);
    this.active = { g, m, glow, ring, pts, t: 0, roll, done, rainbow: roll.r === 5 || roll.type.rainbow };
  }
  clear() { if (this.active) { this.scene.remove(this.active.g); this.active = null; } }
  update(dt, time) {
    const a = this.active; if (!a) return;
    a.t += dt;
    const up = Math.min(1, a.t / 0.45); const e = 1 - Math.pow(1 - up, 3);
    a.g.position.y = -0.6 + e * 0.62 + Math.sin(time * 2) * 0.015;
    a.m.rotation.y += dt * 1.8; a.m.rotation.x = Math.sin(time * 1.3) * 0.25;
    a.ring.rotation.z += dt; a.ring.scale.setScalar(1 + Math.sin(time * 4) * 0.05);
    a.pts.rotation.z -= dt * 0.4;
    if (a.rainbow) { const c = new THREE.Color().setHSL((time * 0.25) % 1, 0.9, 0.6); a.glow.material.color.copy(c); a.ring.material.color.copy(c); a.pts.material.color.copy(c); if (a.roll.type.rainbow) a.m.material.color.copy(c); }
    if (a.t > 2.6 && a.done) { const d = a.done; a.done = null; d(); }
    if (a.t > 2.6) { a.g.position.y += (a.t - 2.6) * 0.5; a.g.scale.setScalar(Math.max(0.01, 1 - (a.t - 2.6) * 3)); if (a.t > 3) this.clear(); }
  }
}
