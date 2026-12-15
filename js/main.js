import * as THREE from 'three';
import { loadAll } from './assets.js';
import { World } from './world.js';
import { Pig } from './pig.js';
import { Player, isTouch } from './player.js';
import { TruffleField, Reveal, rollTruffle } from './dig.js';
import { TitleDirector, StarterDirector, TITLE_VARIANTS, rollStarters, randomName } from './title.js';
import { FARMS, POWERS, QUIRKS, TREE, RARITIES, TRUFFLES, BASKET, BASKET_COST, BOOTS, BOOTS_COST, TOOL_MAX, xpForLevel, DAY_SECONDS, GOLDEN_HOUR, TIPS } from './data.js';
import { newState, load, save, wipe } from './save.js';
import * as SaveMod from './save.js';
import { initAudio, sfx, setMood, setMusic, setSfx } from './audio.js';
import * as UI from './ui.js';
const { $ } = UI;
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const TEST = LOCAL && location.search.includes('test'); // test hooks only exist on a local dev server

// ---------- Renderer ----------
const canvas = $('game');
const low = isTouch || (navigator.hardwareConcurrency || 4) <= 4;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.25 : 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const camera = new THREE.PerspectiveCamera(70, 1, 0.08, 600);
if (isTouch) document.body.classList.add('touch');

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const world = new World(renderer, { lowQuality: low });
const player = new Player(camera, world, canvas);
const field = new TruffleField(world.scene, world);
const reveal = new Reveal(player.vmScene);
const titleDir = new TitleDirector(world, camera);
const starterDir = new StarterDirector(world, camera);

// ---------- Game object ----------
const G = {
  mode: 'loading', state: null, pig: null, farm: FARMS[0], stats: {},
  settings: { music: true, sfx: true, sens: 1 },
  panelOpen: false, digTick: 0, saveT: 0, goldenToast: false, fullWarned: false, lastAlert: null,
};
if (TEST) window.__G = G;
if (TEST) window.__T = { renderer, player, field, world, reveal, camera, openKind: (...a) => openKind(...a), closePanel: (...a) => closePanel(...a), endDay: () => endDay(), travel: f => travel(f) };

function computeStats() {
  const s = G.state, t = s.tree, pw = s.pig?.power;
  const st = {};
  st.sniffR = (7 + (t.n1 ? 3 : 0) + (t.n2 ? 3 : 0)) * (pw === 'radar' ? 1.5 : 1);
  st.rareMul = (1 + (t.n3 ? 0.25 : 0) + (t.n4 ? 0.25 : 0) + (t.n6 ? 0.5 : 0)) * (pw === 'goldsnout' ? 1.35 : 1);
  st.pigSpeed = (1 + (t.h1 ? 0.25 : 0) + (t.h2 ? 0.25 : 0) + (t.h5 ? 0.6 : 0)) * (pw === 'speedy' ? 1.4 : 1);
  st.rootTime = (t.h3 ? 0.9 : 1.8);
  st.digMul = (1 + (t.h4 ? 0.2 : 0)) * (pw === 'digger' ? 1.3 : 1);
  st.sellMul = (1 + (t.c1 ? 0.1 : 0) + (t.c2 ? 0.15 : 0) + (t.c5 ? 0.25 : 0)) * (pw === 'charmer' ? 1.2 : 1);
  st.lucky = (t.c3 ? 0.1 : 0) + (pw === 'lucky' ? 0.2 : 0);
  st.twin = (t.c4 ? 0.08 : 0) + (pw === 'twin' ? 0.15 : 0);
  st.goldenStart = pw === 'night' ? 0.68 : GOLDEN_HOUR;
  st.goldenMul = pw === 'night' ? 2.2 : 1.6;
  st.deepBonus = pw === 'deep' ? 0.3 : 0;
  st.whisper = !!t.n5;
  G.stats = st;
  player.speedMul = BOOTS[s.bootsLv];
  player.sens = G.settings.sens;
  return st;
}
function farmById(id) { return FARMS.find(f => f.id === id) || FARMS[0]; }

// ---------- Screens ----------
let titleVariant = null;
function showTitle() {
  G.mode = 'title'; closePanel(false);
  player.enabled = false; player.unlock();
  ['hud', 'starter', 'clickToPlay', 'loading'].forEach(id => $(id).classList.add('hidden'));
  $('title').classList.remove('hidden');
  if (G.pig) { G.pig.dispose(); G.pig = null; }
  field.reset({ hidden: 0, dirt: 0x6a4630, id: 'none' });
  reveal.clear();
  // pick a title screen we didn't just see
  const pool = TITLE_VARIANTS.filter(v => v !== titleVariant);
  titleVariant = pool[Math.floor(Math.random() * pool.length)];
  const forced = TEST && new URLSearchParams(location.search).get('title'); if (forced) titleVariant = TITLE_VARIANTS.find(v => v.id === forced) || titleVariant;
  titleDir.start(titleVariant);
  // logo
  const L = $('titleLogo');
  const row = (txt, cls, d0) => `<div class="row ${cls}">` + [...txt].map((c, i) => `<span class="ltr" style="animation-delay:${d0 + i * 0.07}s, ${i * 0.12}s">${c}</span>`).join('') + '</div>';
  L.innerHTML = row('TRUFFLE', 'row1', 0.1) + row('FARMER', 'row2', 0.6).replace('</div>', `<span class="truffle-dot" style="--glow:${titleVariant.glow};animation-delay:1.1s,0s"></span></div>`);
  $('titleSub').textContent = titleVariant.sub;
  $('titleTip').textContent = '💡 ' + TIPS[Math.floor(Math.random() * TIPS.length)];
  const saved = load();
  if (SaveMod.takeNote() === 'tampered') { setTimeout(() => { const t = document.createElement('div'); t.className = 'toast big'; t.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:20'; t.innerHTML = saved ? '🕵️ Nice try! That save was edited, so we loaded your last real one.' : '🕵️ Nice try! That save was edited, so it didn\'t count.'; document.body.appendChild(t); setTimeout(() => t.remove(), 3100); }, 800); }
  $('btnContinue').classList.toggle('hidden', !saved);
  if (saved) $('btnContinue').textContent = `▶ Continue — Day ${saved.day} with ${saved.pig.name}`;
  $('btnNew').textContent = saved ? '🌱 New Farm' : '🌱 Start Farming';
  setMood('title');
}

let starters = null, starterSel = -1;
function showStarter() {
  G.mode = 'starter';
  $('title').classList.add('hidden'); $('starter').classList.remove('hidden'); $('nameBox').classList.add('hidden');
  $('starterCards').classList.remove('hidden');
  titleDir.clear(); starters = rollStarters(); starterSel = -1;
  starterDir.start(starters); starterDir.sel = -1;
  $('starterCards').innerHTML = starters.map((s, i) => `<div class="scard ${s.breed === 'golden' ? 'shiny' : ''}" data-i="${i}"><div class="q">Piglet #${i + 1}</div><div class="bn">${s.breed === 'golden' ? '✨ A golden piglet?!' : 'Looks ' + ['curious', 'sleepy', 'bouncy', 'sneaky', 'hungry', 'brave'][Math.floor(Math.random() * 6)]}</div><div class="tal">Talent: ???</div></div>`).join('');
  fadeIn();
}
function chooseStarter(i) {
  if (i < 0) return;
  starterSel = i; starterDir.select(i); sfx.oink(1.3);
  document.querySelectorAll('.scard').forEach((c, j) => c.classList.toggle('sel', j === i));
  $('nameBox').classList.remove('hidden'); $('starterCards').classList.add('hidden');
  $('pigName').value = randomName();
}
function adopt() {
  if (starterSel < 0) return;
  const name = ($('pigName').value || '').trim().slice(0, 16) || randomName();
  const s = newState();
  s.pig = { name, breed: starters[starterSel].breed, power: POWERS[Math.floor(Math.random() * POWERS.length)].id, quirk: QUIRKS[Math.floor(Math.random() * QUIRKS.length)], revealed: false, level: 1, found: 0 };
  s.settings = { ...G.settings };
  wipe(); G.state = s; save(s);
  sfx.levelUp();
  startGame();
}

function startGame() {
  const s = G.state;
  G.settings = s.settings || G.settings; setMusic(G.settings.music); setSfx(G.settings.sfx);
  G.farm = farmById(s.farm);
  titleDir.clear();
  for (const p of starterDir.pigs) world.scene.remove(p.obj); for (const i of starterDir.items) world.scene.remove(i); starterDir.pigs = []; starterDir.items = [];
  world.build(G.farm.id);
  field.setDirtColor(G.farm.dirt); field.reset(G.farm);
  computeStats();
  if (G.pig) G.pig.dispose();
  G.pig = new Pig(s.pig, world.scene, world);
  G.pig.dress(s.equipped);
  player.pos.copy(world.spawn); player.pos.y = world.heightAt(player.pos.x, player.pos.z);
  player.yaw = 0; player.pitch = -0.08;
  G.pig.place(player.pos.x + 2.2, player.pos.z - 3.2);
  player.setTool(s.tool.level);
  ['title', 'starter', 'loading'].forEach(id => $(id).classList.add('hidden'));
  $('hud').classList.remove('hidden');
  if (isTouch) $('touch').classList.remove('hidden');
  G.mode = 'play'; player.enabled = true; G.goldenToast = s.dayT > G.stats.goldenStart;
  setMood(G.farm.id === 'moon' ? 'night' : 'day');
  UI.updateHud(G); showTutorial();
  if (!isTouch) $('clickToPlay').classList.remove('hidden');
  fadeIn();
}

function travel(farmId) {
  const s = G.state; s.farm = farmId; G.farm = farmById(farmId);
  closePanel(false);
  fadeOut(() => {
    world.build(farmId); field.setDirtColor(G.farm.dirt); field.reset(G.farm);
    player.pos.copy(world.spawn); player.pos.y = world.heightAt(player.pos.x, player.pos.z); player.yaw = 0;
    G.pig.world = world; G.pig.place(player.pos.x + 2.2, player.pos.z - 3.2); G.pig.state = 'follow'; G.pig.hideBubble(); G.pig.target = null;
    setMood(farmId === 'moon' ? 'night' : 'day');
    UI.toast(`📍 Welcome to <b>${G.farm.name}</b>!`, true); sfx.whoosh(); save(s); UI.updateHud(G);
    fadeIn(); resumePlay();
  });
}

// ---------- Fade ----------
function fadeOut(cb) { $('fade').classList.add('on'); setTimeout(cb, 520); }
function fadeIn() { requestAnimationFrame(() => $('fade').classList.remove('on')); }

// ---------- Panels ----------
let panelKind = null;
function openKind(kind, arg) {
  if (G.mode !== 'play' && G.mode !== 'dayend') return;
  panelKind = kind; G.panelOpen = true; player.digHeld = false; player.unlock();
  $('clickToPlay').classList.add('hidden');
  if (kind === 'sell') UI.sellPanel(G);
  if (kind === 'shop') UI.shopPanel(G, arg || 'tree');
  if (kind === 'dex') UI.dexPanel(G);
  if (kind === 'map') UI.mapPanel(G);
  if (kind === 'pause') UI.pausePanel(G);
  if (kind === 'talent') UI.talentPanel(G);
  if (kind === 'dayend') UI.dayEndPanel(G);
  sfx.click();
}
function closePanel(relock = true) {
  UI.closePanelDom(); G.panelOpen = false; panelKind = null;
  if (relock) resumePlay();
}
function resumePlay() { if (G.mode === 'play' && !G.panelOpen) { if (!isTouch) { player.lock(); setTimeout(() => { if (!document.pointerLockElement && G.mode === 'play' && !G.panelOpen) $('clickToPlay').classList.remove('hidden'); }, 250); } } }

$('panelWrap').addEventListener('click', e => {
  const el = e.target.closest('[data-a],[data-tab],[data-node],[data-gear],[data-farm],[data-buyfarm],[data-set],.close');
  if (!el) { if (e.target.id === 'panelWrap' && panelKind !== 'dayend' && panelKind !== 'talent') closePanel(); return; }
  const s = G.state;
  if (el.classList.contains('close') || el.dataset.a === 'close') { if (G.mode === 'title') { UI.closePanelDom(); G.panelOpen = false; return; } closePanel(); return; }
  if (el.dataset.a === 'title') { save(s); closePanel(false); showTitle(); return; }
  if (el.dataset.a === 'nextday') { nextDay(); return; }
  if (el.dataset.a === 'sellall') { doSell(); return; }
  if (el.dataset.tab) { sfx.click(); UI.shopPanel(G, el.dataset.tab); return; }
  if (el.dataset.set && el.tagName !== 'INPUT') { UI.applySetting(G, el.dataset.set); if (s) s.settings = G.settings; UI.pausePanel(G, G.mode === 'title'); save(s); return; }
  if (el.dataset.node) { buyNode(el.dataset.node); return; }
  if (el.dataset.gear) { buyGear(el.dataset.gear); return; }
  if (el.dataset.farm) { travel(el.dataset.farm); return; }
  if (el.dataset.buyfarm) { const f = farmById(el.dataset.buyfarm); if (s.money >= f.cost) { s.money -= f.cost; s.farms.push(f.id); sfx.buy(); UI.toast(`🎉 You bought <b>${f.name}</b>!`, true); save(s); travel(f.id); } else sfx.deny(); return; }
});
$('panelWrap').addEventListener('input', e => { if (e.target.dataset.set === 'sens') { UI.applySetting(G, 'sens', e.target.value); player.sens = G.settings.sens; if (G.state) { G.state.settings = G.settings; save(G.state); } } });

function buyNode(id) {
  const s = G.state; const n = TREE.find(x => x.id === id);
  if (s.tree[id]) {
    if (n.slot) { s.equipped[n.slot] = s.equipped[n.slot] === id ? null : id; G.pig.dress(s.equipped); sfx.pop(); save(s); UI.shopPanel(G, 'tree'); }
    return;
  }
  if (n.req && !s.tree[n.req]) { sfx.deny(); UI.toast('Learn the one above it first!'); return; }
  if (s.money < n.cost) { sfx.deny(); UI.toast(`Need ${UI.fmt(n.cost - s.money)} more!`); return; }
  s.money -= n.cost; s.tree[id] = true; sfx.buy();
  if (n.slot) { s.equipped[n.slot] = id; G.pig.dress(s.equipped); }
  computeStats(); save(s); UI.updateHud(G); UI.shopPanel(G, 'tree');
  UI.toast(`✨ <b>${n.name}</b>!`);
}
function buyGear(kind) {
  const s = G.state;
  if (kind === 'basket') { const c = BASKET_COST[s.basketLv + 1]; if (c && s.money >= c) { s.money -= c; s.basketLv++; sfx.buy(); } else return sfx.deny(); }
  if (kind === 'boots') { const c = BOOTS_COST[s.bootsLv + 1]; if (c && s.money >= c) { s.money -= c; s.bootsLv++; sfx.buy(); } else return sfx.deny(); }
  computeStats(); save(s); UI.updateHud(G); UI.shopPanel(G, 'gear');
}
function doSell() {
  const s = G.state; if (!s.basket.length) return closePanel();
  const total = Math.round(s.basket.reduce((a, b) => a + b.value, 0) * G.stats.sellMul);
  const btn = document.querySelector('[data-a="sellall"]'); if (btn) btn.disabled = true;
  const start = s.money; let t = 0; const dur = Math.min(1.6, 0.5 + s.basket.length * 0.08);
  s.money += total; s.totalEarned += total; s.stats.sold += s.basket.length; s.stats.dayEarned += total; s.basket = [];
  if (total > s.stats.best) s.stats.best = total;
  save(s);
  let i = 0;
  const iv = setInterval(() => {
    t += 0.05; const k = Math.min(1, t / dur);
    const el = $('sellTotal'); if (el) el.textContent = UI.fmt(total * (1 - k));
    $('money').textContent = Math.round(start + total * k).toLocaleString();
    if (i++ % 2 === 0) sfx.coin(i % 8);
    if (k >= 1) { clearInterval(iv); $('money').parentElement.classList.remove('bump'); void $('money').offsetWidth; $('money').parentElement.classList.add('bump'); UI.updateHud(G); UI.toast(`💰 Sold for <b>${UI.fmt(total)}</b>!`, true); closePanel(); G.fullWarned = false; if (s.tutorial === 3) { s.tutorial = 4; showTutorial(); } }
  }, 50);
}

// ---------- Tutorial ----------
function showTutorial() {
  const s = G.state; const el = $('tutorial');
  const T = isTouch ? {
    0: `Walk with the <b>joystick</b>, drag on the right to look. <b>${s.pig.name}</b> follows you and sniffs for truffles near <b>trees</b>.`,
    1: `<b>${s.pig.name}</b> smells something! Tap <b>LOOK!</b> 🐽 to send them searching.`,
    2: `A dig spot! Walk to the 🚩 flag and <b>hold DIG</b> ⛏. Rarer truffles are deeper.`,
    3: `Nice! When your basket is full, sell at the <b>Truffle Stand</b> by the barn (tap <b>USE</b>).`,
    4: `Spend money on <b>⭐ Upgrades</b>. At sunset, you take a break. No rush — it's cozy. 🌅`,
  } : {
    0: `Walk with <b>WASD</b>, look with the mouse. <b>${s.pig.name}</b> follows you and sniffs for truffles near <b>trees</b>.`,
    1: `<b>${s.pig.name}</b> smells something! Press <b>F</b> (or right-click) to tell them to <b>LOOK</b>.`,
    2: `A dig spot! Walk to the 🚩 flag and <b>hold left click</b> to dig. Rarer truffles are deeper.`,
    3: `Nice! When your basket is full, sell everything at the <b>Truffle Stand</b> by the barn (<b>E</b>).`,
    4: `Spend money on <b>⭐ Upgrades (U)</b>. At sunset, you take a break. No rush — it's cozy. 🌅`,
  };
  if (T[s.tutorial]) { el.innerHTML = T[s.tutorial]; el.classList.remove('hidden'); if (s.tutorial === 4) setTimeout(() => { if (s.tutorial === 4) { s.tutorial = 5; el.classList.add('hidden'); save(s); } }, 9000); }
  else el.classList.add('hidden');
}
function tutStep(from, to) { const s = G.state; if (s.tutorial === from) { s.tutorial = to; showTutorial(); } }

// ---------- Pig callbacks ----------
function goldenNow() { return G.state.dayT >= G.stats.goldenStart; }
const pigCtx = {
  player: player.pos, hidden: [], playerMoving: false, playerYaw: 0,
  onAlert(h) {
    if (!h.roll) h.roll = rollTruffle(G.farm, G.stats.rareMul * (goldenNow() ? G.stats.goldenMul : 1));
    const col = G.stats.whisper ? UI.rarityColor(h.roll.r) : '#ffd23f';
    G.pig.showBubble('!', col);
    tutStep(0, 1);
    if (isTouch) $('tLook').classList.add('pulse');
  },
  onLost() { $('tLook').classList.remove('pulse'); },
  onRooted(h) {
    field.markSpot(h, h.roll); $('tLook').classList.remove('pulse');
    UI.toast(`🐽 <b>${G.state.pig.name}</b> found a spot! Dig at the 🚩`);
    tutStep(1, 2);
  },
  dirt(x, z, n) { field.dirt(x, z, n); },
};

function completeDig(spot) {
  const s = G.state; const roll = spot.roll;
  field.removeSpot(spot); field.dirt(spot.x, spot.z, 20);
  const cap = BASKET[s.basketLv];
  const make = (r) => {
    const deep = r.depth > 1.5 ? G.stats.deepBonus : 0;
    return { id: r.type.id, name: r.type.name, r: r.r, grams: r.grams, value: Math.round(r.type.value * r.sf * (1 + deep)) };
  };
  const items = [make(roll)];
  if (Math.random() < G.stats.twin && s.basket.length + 2 <= cap) { const r2 = { ...roll, sf: 0.7 + Math.random() * 0.8 }; r2.grams = Math.round(r2.sf * [32, 45, 60, 80, 110, 150][r2.r]); items.push(make(r2)); }
  const isNew = !s.dex[roll.type.id];
  for (const it of items) {
    s.basket.push(it);
    const d = s.dex[it.id] ||= { count: 0, best: 0 }; d.count++; d.best = Math.max(d.best, it.grams);
  }
  s.stats.dug += items.length; s.stats.dayDug += items.length;
  if (!s.stats.dayBestR || roll.r > s.stats.dayBestR || (roll.r === s.stats.dayBestR && !s.stats.dayBest)) { s.stats.dayBest = roll.type.name; s.stats.dayBestR = roll.r; }
  // reveal
  reveal.show(roll, null);
  sfx.reveal(roll.r);
  showRevealCard(roll, items[0], isNew, items.length > 1);
  if (Math.random() < G.stats.lucky) { const coins = Math.round((10 + Math.random() * 30) * (1 + FARMS.indexOf(G.farm))); s.money += coins; s.totalEarned += coins; setTimeout(() => { UI.toast(`🪙 ${s.pig.name} also found a coin pouch: <b>${UI.fmt(coins)}</b>!`); sfx.coin(); }, 1200); }
  // tool xp
  const T = s.tool; T.xp += RARITIES[roll.r].xp + Math.round(roll.depth * 4);
  let leveled = false;
  while (T.level < TOOL_MAX && T.xp >= xpForLevel(T.level)) { T.xp -= xpForLevel(T.level); T.level++; leveled = true; }
  if (leveled) {
    const before = player.tierIndex; const tier = player.setTool(T.level);
    setTimeout(() => { sfx.levelUp(); UI.toast(player.tierIndex !== before ? `⛏ NEW TOOL LOOK! <b>${tier.name}</b> (Lv ${T.level})` : `⛏ Tool level <b>${T.level}</b>! Digging faster.`, player.tierIndex !== before); }, 1600);
  }
  // pig grows
  const P = s.pig; P.found++;
  const newLv = Math.min(12, 1 + Math.floor(Math.sqrt(P.found / 1.5)));
  if (newLv > P.level) { P.level = newLv; G.pig.level = newLv; G.pig.applySize(); setTimeout(() => UI.toast(`🐷 ${P.name} grew to <b>Level ${newLv}</b>!`), 2300); }
  G.pig.celebrate();
  if (!P.revealed) { P.revealed = true; computeStats(); setTimeout(() => { if (G.mode === 'play') openKind('talent'); }, 2900); }
  if (s.basket.length >= cap) setTimeout(() => UI.toast('🧺 Basket full! Sell at the <b>Truffle Stand</b>.'), 3200);
  tutStep(2, 3);
  save(s); UI.updateHud(G);
}
function showRevealCard(roll, item, isNew, twin) {
  document.querySelectorAll('.reveal-card').forEach(e => e.remove());
  const c = document.createElement('div'); c.className = 'reveal-card';
  c.innerHTML = `<div class="rar ${roll.r === 5 ? 'rainbow-text' : ''}" style="color:${UI.rarityColor(roll.r)}">${RARITIES[roll.r].name.toUpperCase()}!</div>
    <div class="nm">${roll.type.name}${isNew ? '<span class="new">NEW!</span>' : ''}</div>
    <div class="meta">${item.grams}g · worth about ${UI.fmt(item.value * G.stats.sellMul)} · dug ${roll.depth.toFixed(1)}m deep${twin ? ' · <b>×2 TWINS!</b>' : ''}</div>`;
  document.body.appendChild(c); setTimeout(() => c.remove(), 2800);
}

// ---------- Day cycle ----------
function endDay() {
  G.mode = 'dayend'; player.digHeld = false; player.enabled = false; player.unlock();
  $('clickToPlay').classList.add('hidden');
  save(G.state); setMood('night');
  openKind('dayend');
}
function nextDay() {
  const s = G.state;
  closePanel(false);
  fadeOut(() => {
    s.day++; s.dayT = 0.06; s.stats.dayDug = 0; s.stats.dayEarned = 0; s.stats.dayBest = null; s.stats.dayBestR = 0;
    while (field.hidden.length < G.farm.hidden) field.addHidden();
    player.pos.copy(world.spawn); player.pos.y = world.heightAt(player.pos.x, player.pos.z); player.yaw = 0;
    G.pig.place(player.pos.x + 2.2, player.pos.z - 3.2); G.pig.state = 'follow'; G.pig.hideBubble();
    G.goldenToast = false; G.mode = 'play'; player.enabled = true;
    setMood(G.farm.id === 'moon' ? 'night' : 'day'); save(s); UI.updateHud(G);
    UI.toast(`☀️ Good morning! <b>Day ${s.day}</b>`, true);
    fadeIn(); resumePlay();
  });
}

// ---------- Input wiring ----------
player.on('look', () => { if (G.mode !== 'play' || G.panelOpen || !G.pig) return; const ok = G.pig.look(); if (ok) { tutStep(1, 1); $('tLook').classList.remove('pulse'); } });
player.on('use', () => {
  if (G.mode !== 'play' || G.panelOpen) return;
  const near = nearWhat();
  if (near === 'stand') openKind('sell'); else if (near === 'truck') openKind('map');
});
player.on('dex', () => { if (G.panelOpen && panelKind === 'dex') return closePanel(); if (!G.panelOpen) openKind('dex'); });
player.on('shop', () => { if (G.panelOpen && panelKind === 'shop') return closePanel(); if (!G.panelOpen) openKind('shop'); });
player.on('map', () => { if (G.panelOpen && panelKind === 'map') return closePanel(); if (!G.panelOpen) openKind('map'); });
player.on('pause', () => {
  if (G.mode === 'title' && G.panelOpen) { UI.closePanelDom(); G.panelOpen = false; return; }
  if (G.panelOpen && panelKind !== 'dayend' && panelKind !== 'talent') { closePanel(false); $('clickToPlay').classList.toggle('hidden', isTouch); return; }
  if (G.mode === 'play' && !G.panelOpen) openKind('pause');
});
player.on('unlocked', () => { if (G.mode === 'play' && !G.panelOpen) $('clickToPlay').classList.remove('hidden'); });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) $('clickToPlay').classList.add('hidden'); });
$('clickToPlay').addEventListener('click', () => { initAudio(); player.lock(); });
$('hbDex').onclick = () => openKind('dex'); $('hbShop').onclick = () => openKind('shop'); $('hbMap').onclick = () => openKind('map'); $('hbPause').onclick = () => openKind('pause');

// touch buttons
if (isTouch) {
  player.bindTouch($('stick'), $('knob'), $('lookZone'));
  const hold = (el, on, off) => { el.addEventListener('touchstart', e => { e.preventDefault(); on(); }, { passive: false }); el.addEventListener('touchend', e => { e.preventDefault(); off && off(); }); el.addEventListener('touchcancel', () => off && off()); };
  hold($('tDig'), () => { player.digHeld = true; $('tDig').classList.add('held'); }, () => { player.digHeld = false; $('tDig').classList.remove('held'); });
  hold($('tLook'), () => player.emit('look'));
  hold($('tUse'), () => player.emit('use'));
}

// title + starter buttons
$('btnNew').onclick = () => { initAudio(); sfx.click(); if (load() && !confirm('Start a brand new farm? Your old farm will be replaced.')) return; fadeOut(showStarter); };
$('btnContinue').onclick = () => { initAudio(); sfx.click(); const s = load(); if (!s) return; G.state = s; fadeOut(startGame); };
$('btnSettingsT').onclick = () => { initAudio(); G.panelOpen = true; UI.pausePanel(G, true); };
$('starterCards').addEventListener('click', e => { const c = e.target.closest('.scard'); if (c) chooseStarter(+c.dataset.i); });
canvas.addEventListener('click', e => {
  if (G.mode !== 'starter') return;
  const r = canvas.getBoundingClientRect();
  const i = starterDir.pickAt(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1));
  if (i >= 0) chooseStarter(i);
});
$('btnDice').onclick = () => { $('pigName').value = randomName(); sfx.oink(1.2); };
$('btnBack').onclick = () => { starterSel = -1; starterDir.select(-1); $('nameBox').classList.add('hidden'); $('starterCards').classList.remove('hidden'); document.querySelectorAll('.scard').forEach(c => c.classList.remove('sel')); };
$('btnAdopt').onclick = () => { initAudio(); fadeOut(adopt); };
$('pigName').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnAdopt').click(); e.stopPropagation(); });
addEventListener('keydown', e => {
  if (G.mode === 'title' && !G.panelOpen && (e.code === 'Enter' || e.code === 'Space')) { (load() ? $('btnContinue') : $('btnNew')).click(); }
  if (G.mode === 'starter' && $('nameBox').classList.contains('hidden')) { const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code]; if (n !== undefined) chooseStarter(n); }
});
// ---------- Secret word: type it any time while playing for free cash ----------
const SECRET = 'rosebud'; let typed = '', typedAt = 0;
addEventListener('keydown', e => {
  if (G.mode !== 'play' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT' || e.key.length !== 1) return;
  const now = performance.now(); if (now - typedAt > 2500) typed = ''; typedAt = now;
  typed = (typed + e.key.toLowerCase()).slice(-SECRET.length);
  // Once "rose" is on its way, keep E, B, U and D from selling, opening menus or walking
  for (let n = 4; n <= SECRET.length; n++) if (typed.endsWith(SECRET.slice(0, n))) { e.stopImmediatePropagation(); break; }
  if (typed !== SECRET) return;
  typed = '';
  const s = G.state, cash = SaveMod.CHEAT_CASH; if (!cash) return;
  s.money += cash; s.totalEarned += cash; s.cheats = (s.cheats || 0) + 1; save(s);
  UI.updateHud(G); sfx.buy(); UI.toast(`🌹 Rosebud! <b>+${UI.fmt(cash)}</b>`, true);
  if (G.panelOpen && (panelKind === 'shop' || panelKind === 'map')) openKind(panelKind); // refresh what you can afford
}, true);
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state && G.mode === 'play') save(G.state); });

function nearWhat() {
  const p = player.pos;
  if (Math.hypot(p.x - (world.stand.x - 2.6), p.z - (world.stand.z + 1.5)) < 4.2) return 'stand';
  if (Math.hypot(p.x - world.truck.x, p.z - world.truck.z) < 3.8) return 'truck';
  return null;
}

// ---------- Main loop ----------
const clock = new THREE.Clock();
let time = 0, promptKey = '';
function setPrompt(html) { if (html === promptKey) return; promptKey = html; const p = $('prompt'); if (!html) p.classList.add('hidden'); else { p.innerHTML = html; p.classList.remove('hidden'); } }

function loop() {
  requestAnimationFrame(loop);
  const rawDt = clock.getDelta(); const dt = Math.min(0.05, rawDt); time += dt;
  if (G.mode === 'title') {
    const t = titleDir.update(dt);
    world.update(t, dt, camera.position, time);
    renderer.render(world.scene, camera); return;
  }
  if (G.mode === 'starter') {
    starterDir.update(dt); world.update(0.3, dt, camera.position, time);
    renderer.render(world.scene, camera); return;
  }
  if (G.mode !== 'play' && G.mode !== 'dayend') return;
  const s = G.state;
  const paused = G.panelOpen || G.mode === 'dayend' || (!isTouch && !TEST && !document.pointerLockElement);
  const frozen = paused;
  const stab = player.update(paused ? 0 : dt, time, frozen);
  if (!paused) {
    s.dayT += dt / DAY_SECONDS;
    if (!G.goldenToast && s.dayT >= G.stats.goldenStart) { G.goldenToast = true; UI.toast('✨ <b>Golden hour!</b> Rarer truffles are out!', true); sfx.reveal(2); }
    if (s.dayT >= 1) { s.dayT = 1; endDay(); }
  }
  // pig
  pigCtx.hidden = field.hidden; pigCtx.playerMoving = player.moving; pigCtx.playerYaw = player.yaw;
  pigCtx.sniffR = G.stats.sniffR; pigCtx.speedMul = G.stats.pigSpeed; pigCtx.rootTime = G.stats.rootTime;
  if (G.pig && !paused) G.pig.update(dt, pigCtx, time);
  if (!paused) field.update(dt, time);
  reveal.update(dt, time);

  // digging + prompts
  let prompt = '';
  const spot = field.nearestSpot(player.pos, 2.6);
  const cap = BASKET[s.basketLv];
  if (spot && !paused) {
    const full = s.basket.length >= cap;
    $('depth').classList.remove('hidden');
    if (full) prompt = '🧺 Basket full! Sell at the <b>Truffle Stand</b> first.';
    else prompt = isTouch ? 'Hold <b>DIG ⛏</b>' : '<b>Hold CLICK</b> to dig ⛏';
    if (player.digHeld && !full && !reveal.active?.done) {
      const lvBoost = 1 + (s.tool.level - 1) * 0.045;
      spot.progress += dt * 0.5 * lvBoost * G.stats.digMul;
      G.digTick -= dt;
      if (G.digTick <= 0) { G.digTick = 0.38; sfx.dig(); field.dirt(spot.x, spot.z, 5); }
      if (spot.progress >= spot.roll.depth) completeDig(spot);
    }
    const shown = 5;
    $('depthFill').style.height = Math.min(100, spot.progress / shown * 100) + '%';
    const k = spot.progress / spot.roll.depth;
    const g = $('depthGlow');
    if (k > 0.72) { g.style.opacity = Math.min(1, (k - 0.72) * 4); g.style.background = spot.roll.r === 5 ? 'linear-gradient(90deg,#ff5a5a,#ffe03a,#4aa3ff,#b06bff)' : UI.rarityColor(spot.roll.r); g.style.top = Math.min(92, spot.roll.depth / shown * 100) - 8 + '%'; g.style.bottom = 'auto'; g.style.height = '16%'; }
    else g.style.opacity = 0;
    $('depthNum').textContent = spot.progress.toFixed(1) + 'm';
  } else $('depth').classList.add('hidden');
  if (!spot && !paused) {
    const near = nearWhat();
    if (near === 'stand') prompt = isTouch ? 'Tap <b>USE</b> to sell truffles 🏪' : '<b>E</b> — sell your truffles 🏪';
    else if (near === 'truck') prompt = isTouch ? 'Tap <b>USE</b> for the Farm Map 🗺️' : '<b>E</b> — open the Farm Map 🗺️';
    else if (G.pig?.state === 'alert') prompt = isTouch ? `🐽 ${s.pig.name} smells something! Tap <b>LOOK!</b>` : `🐽 ${s.pig.name} smells something! Press <b>F</b>`;
    if (isTouch) $('tUse').classList.toggle('hidden', !near);
  }
  setPrompt(prompt);

  // HUD (cheap enough every few frames)
  if ((time * 10 | 0) % 3 === 0) UI.updateHud(G);
  G.saveT += dt; if (G.saveT > 10) { G.saveT = 0; save(s); }
  // auto quality: if the first few seconds of play are choppy, go lighter
  if (!G.qDone && !paused) { G.qT = (G.qT || 0) + 1; G.qSum = (G.qSum || 0) + rawDt; if (G.qSum > 6) { G.qDone = true; const fps = G.qT / G.qSum; if (fps < 32) { renderer.setPixelRatio(Math.min(1, devicePixelRatio)); if (fps < 22) world.sun.castShadow = false; resize(); } } }

  world.update(s.dayT, dt, player.pos, time);
  renderer.render(world.scene, camera);
  if (G.mode === 'play') player.renderViewmodel(renderer, camera.aspect);
}

// ---------- Boot ----------
(async function boot() {
  const saved = load(); if (saved?.settings) { G.settings = saved.settings; setMusic(G.settings.music); setSfx(G.settings.sfx); }
  const msgs = ['Sniffing out the farm…', 'Polishing truffles…', 'Feeding the piglets…', 'Raking the dirt…', 'Waking up the rooster…'];
  let mi = 0; const mt = setInterval(() => $('loadText').textContent = msgs[++mi % msgs.length], 900);
  await loadAll(p => $('loadFill').style.width = (p * 100) + '%');
  clearInterval(mt);
  // warm up the world once so the first frame isn't empty
  showTitle();
  loop();
  addEventListener('pointerdown', () => initAudio(), { once: true });
})();
