import * as THREE from 'three';
import { model } from './assets.js';
import { TOOL_TIERS } from './data.js';
import { sfx } from './audio.js';

export const isTouch = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && matchMedia('(pointer: coarse)').matches;

export class Player {
  constructor(camera, world, dom) {
    this.cam = camera; this.world = world; this.dom = dom;
    this.pos = new THREE.Vector3(0, 0, 10); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = -0.1; this.vy = 0; this.onGround = true;
    this.keys = {}; this.enabled = false; this.digHeld = false; this.moving = false;
    this.speedMul = 1; this.sens = 1; this.lookDX = 0; this.lookDY = 0; this.bob = 0; this.stepT = 0;
    this.touch = { mx: 0, my: 0, sprint: false };
    this.handlers = {};
    this.bindInput();
    // viewmodel
    this.vmScene = new THREE.Scene();
    this.vmCam = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
    this.vmScene.add(new THREE.HemisphereLight(0xffffff, 0x665544, 1.6));
    this.vmLight = new THREE.DirectionalLight(0xffffff, 1.6); this.vmLight.position.set(1, 2, 1); this.vmScene.add(this.vmLight);
    this.toolHolder = new THREE.Group(); this.vmScene.add(this.toolHolder);
    this.tierIndex = -1; this.digAnim = 0; this.swing = 0;
  }
  on(ev, fn) { this.handlers[ev] = fn; }
  emit(ev, ...a) { this.handlers[ev] && this.handlers[ev](...a); }

  bindInput() {
    const d = this.dom;
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      this.keys[e.code] = true;
      if (e.code === 'Tab') e.preventDefault();
      if (e.repeat) return;
      const map = { KeyF: 'look', KeyQ: 'look', KeyE: 'use', Tab: 'dex', KeyB: 'dex', KeyU: 'shop', KeyM: 'map', Escape: 'pause', KeyP: 'pause' };
      if (map[e.code]) this.emit(map[e.code]);
      if (e.code === 'Space' && this.enabled && this.onGround) { this.vy = 5; this.onGround = false; }
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; this.digHeld = false; });
    d.addEventListener('mousedown', e => {
      if (isTouch) return;
      if (!this.enabled) return;
      if (document.pointerLockElement !== d) { this.lock(); return; }
      if (e.button === 0) this.digHeld = true;
      if (e.button === 2) this.emit('look');
    });
    addEventListener('mouseup', e => { if (e.button === 0) this.digHeld = false; });
    d.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => {
      if (document.pointerLockElement !== d || !this.enabled) return;
      const mx = e.movementX, my = e.movementY;
      // Chrome sometimes reports a giant bogus jump while locked: ignore those
      if (Math.abs(mx) > 250 || Math.abs(my) > 250) return;
      this.lookDX += Math.max(-80, Math.min(80, mx)); this.lookDY += Math.max(-80, Math.min(80, my));
    });
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== d && this.enabled && !isTouch) this.emit('unlocked'); });
  }
  lock() {
    if (isTouch || !this.dom.requestPointerLock) return;
    // raw mouse input (no OS acceleration) where the browser supports it
    try { const p = this.dom.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { this.dom.requestPointerLock(); } catch (e) {} }); }
    catch (e) { try { this.dom.requestPointerLock(); } catch (e2) {} }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  // Touch controls: joystick (left), look (right drag). Buttons are wired by the UI.
  bindTouch(stickEl, knobEl, lookEl) {
    let stickId = null, sx = 0, sy = 0, lookId = null, lx = 0, ly = 0;
    const R = 55;
    stickEl.addEventListener('touchstart', e => { const t = e.changedTouches[0]; stickId = t.identifier; const r = stickEl.getBoundingClientRect(); sx = r.left + r.width / 2; sy = r.top + r.height / 2; e.preventDefault(); }, { passive: false });
    lookEl.addEventListener('touchstart', e => { const t = e.changedTouches[0]; lookId = t.identifier; lx = t.clientX; ly = t.clientY; e.preventDefault(); }, { passive: false });
    addEventListener('touchmove', e => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) { let dx = t.clientX - sx, dy = t.clientY - sy; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } this.touch.mx = dx / R; this.touch.my = dy / R; this.touch.sprint = d > R * 0.95; knobEl.style.transform = `translate(${dx}px,${dy}px)`; }
        if (t.identifier === lookId) { this.yaw -= (t.clientX - lx) * 0.0045 * this.sens; this.pitch -= (t.clientY - ly) * 0.0038 * this.sens; this.pitch = Math.max(-1.4, Math.min(1.3, this.pitch)); lx = t.clientX; ly = t.clientY; }
      }
    }, { passive: true });
    const end = e => { for (const t of e.changedTouches) { if (t.identifier === stickId) { stickId = null; this.touch.mx = this.touch.my = 0; this.touch.sprint = false; knobEl.style.transform = ''; } if (t.identifier === lookId) lookId = null; } };
    addEventListener('touchend', end); addEventListener('touchcancel', end);
  }

  setTool(level, time = 0) {
    let idx = 0; TOOL_TIERS.forEach((t, i) => { if (level >= t.from) idx = i; });
    if (idx === this.tierIndex) return TOOL_TIERS[idx];
    this.tierIndex = idx; const tier = TOOL_TIERS[idx];
    this.toolHolder.clear();
    const m = tier.model.startsWith('tool-') ? model(tier.model, 0.52) : model(tier.model, null, 0.85);
    m.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material = o.material.clone();
      if (tier.tint) { o.material.color = new THREE.Color(tier.tint); if (tier.from >= 40) o.material.map = null; }
      if (tier.metal) { o.material.metalness = 0.8; o.material.roughness = 0.25; o.material.emissive = new THREE.Color(0x553300); o.material.emissiveIntensity = 0.4; }
      if (tier.crystal) { o.material.transparent = true; o.material.opacity = 0.85; o.material.emissive = new THREE.Color(0x7a40ff); o.material.emissiveIntensity = 0.5; o.material.roughness = 0.1; }
      if (tier.rainbow) { o.userData.rainbow = true; o.material.emissiveIntensity = 0.5; o.material.emissive = new THREE.Color(0xff00ff); }
    } });
    if (tier.model.startsWith('tool-')) { m.rotation.set(-0.55, 0.6, 0.35); m.position.set(0.02, -0.2, 0.02); }
    else { m.rotation.set(0.75, -Math.PI / 2 + 0.35, 0.0); m.position.set(-0.04, 0.14, 0.02); }
    this.toolHolder.add(m);
    return tier;
  }

  update(dt, time, frozen) {
    const k = this.keys;
    // smooth mouse look: spread each movement over a couple of frames
    if (this.lookDX || this.lookDY) {
      const take = frozen ? 1 : Math.min(1, dt * 30);
      const ux = this.lookDX * take, uy = this.lookDY * take;
      this.lookDX -= ux; this.lookDY -= uy;
      if (Math.abs(this.lookDX) < 0.01) this.lookDX = 0; if (Math.abs(this.lookDY) < 0.01) this.lookDY = 0;
      if (!frozen) { this.yaw -= ux * 0.0014 * this.sens; this.pitch -= uy * 0.0014 * this.sens; this.pitch = Math.max(-1.45, Math.min(1.35, this.pitch)); }
    }
    let fx = 0, fz = 0;
    if (this.enabled && !frozen) {
      if (k.KeyW || k.ArrowUp) fz += 1; if (k.KeyS || k.ArrowDown) fz -= 1;
      if (k.KeyA || k.ArrowLeft) fx -= 1; if (k.KeyD || k.ArrowRight) fx += 1;
      if (isTouch) { fx += this.touch.mx; fz -= this.touch.my; }
    }
    const len = Math.hypot(fx, fz); if (len > 1) { fx /= len; fz /= len; }
    const sprint = (k.ShiftLeft || k.ShiftRight || this.touch.sprint) && !this.digHeld;
    const speed = (sprint ? 7.2 : 4.4) * this.speedMul * (this.digHeld ? 0.35 : 1);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wx = (-sin * fz + cos * fx) * speed, wz = (-cos * fz - sin * fx) * speed;
    this.vel.x += (wx - this.vel.x) * Math.min(1, dt * 10); this.vel.z += (wz - this.vel.z) * Math.min(1, dt * 10);
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.world.collide(this.pos, 0.45);
    const gy = this.world.heightAt(this.pos.x, this.pos.z);
    this.vy -= 14 * dt; this.pos.y += this.vy * dt;
    if (this.pos.y <= gy) { this.pos.y = gy; this.vy = 0; this.onGround = true; }
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.moving = hs > 0.5;
    if (this.moving && this.onGround) { this.bob += dt * hs * 1.9; this.stepT -= dt * hs; if (this.stepT <= 0) { sfx.step(); this.stepT = 2.1; } }
    const bobY = Math.sin(this.bob * 2) * 0.045 * Math.min(1, hs / 4);
    this.cam.position.set(this.pos.x, this.pos.y + 1.62 + bobY, this.pos.z);
    this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    // tool sway + dig swing
    this.swing += ((this.digHeld && !frozen ? 1 : 0) - this.swing) * Math.min(1, dt * 10);
    this.digAnim += dt * (this.digHeld ? 1 : 0);
    const stab = this.digHeld ? Math.max(0, Math.sin(this.digAnim * Math.PI * 2 / 0.38)) : 0;
    this.toolHolder.position.set(0.42 + Math.cos(this.bob) * 0.012, -0.34 + bobY * 0.6 - stab * 0.12 * this.swing, -0.55 - stab * 0.1);
    this.toolHolder.rotation.set(-stab * 0.6 * this.swing - this.swing * 0.25, 0.1, 0.05);
    this.toolHolder.traverse(o => { if (o.userData.rainbow) o.material.emissive.setHSL((time * 0.2) % 1, 1, 0.5); });
    return stab;
  }
  renderViewmodel(renderer, aspect) {
    this.vmCam.aspect = aspect; this.vmCam.updateProjectionMatrix();
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(this.vmScene, this.vmCam); renderer.autoClear = true;
  }
}
