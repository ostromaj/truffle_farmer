import { RARITIES, TRUFFLES, FARMS, TREE, BRANCHES, BASKET, BASKET_COST, BOOTS, BOOTS_COST, TOOL_TIERS, TOOL_MAX, POWERS, xpForLevel } from './data.js';
import { breedOf } from './pig.js';
import { sfx, setMusic, setSfx } from './audio.js';

export const $ = id => document.getElementById(id);
export const fmt = n => '$' + Math.round(n).toLocaleString();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function rarityColor(r) { return r === 5 ? '#ff5fd2' : RARITIES[r].color; }
export function rarityName(r, cls = '') { return r === 5 ? `<span class="rainbow-text ${cls}">${RARITIES[r].name}</span>` : `<span class="${cls}" style="color:${RARITIES[r].color}">${RARITIES[r].name}</span>`; }

export function toast(html, big = false) {
  const t = document.createElement('div'); t.className = 'toast' + (big ? ' big' : ''); t.innerHTML = html;
  $('toasts').appendChild(t); setTimeout(() => t.remove(), 3100);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
}

export function openPanel(html, cls = '') {
  const p = $('panel'); p.className = 'panel ' + cls; p.innerHTML = html; $('panelWrap').classList.remove('hidden'); p.scrollTop = 0; return p;
}
export function closePanelDom() { $('panelWrap').classList.add('hidden'); }

export function updateHud(g) {
  const s = g.state;
  $('money').textContent = Math.round(s.money).toLocaleString();
  $('farmName').textContent = '📍 ' + g.farm.name;
  $('dayNum').textContent = 'Day ' + s.day;
  const t = s.dayT;
  $('dayPhase').textContent = t < 0.15 ? '🌅 Morning' : t < 0.5 ? '☀️ Midday' : t < g.stats.goldenStart ? '🌤 Afternoon' : t < 0.96 ? '✨ Golden Hour' : '🌇 Sunset';
  $('sunIcon').style.left = (t * 100) + '%';
  $('sunIcon').textContent = t > 0.9 ? '🌇' : t > g.stats.goldenStart ? '🌞' : '☀️';
  document.querySelector('.golden-zone').style.left = (g.stats.goldenStart * 100) + '%';
  const cap = BASKET[s.basketLv];
  $('basket').textContent = `${s.basket.length}/${cap}`;
  $('basketCard').classList.toggle('full', s.basket.length >= cap);
  const lv = s.tool.level; let tier = TOOL_TIERS[0]; TOOL_TIERS.forEach(x => { if (lv >= x.from) tier = x; });
  $('toolName').textContent = `Lv ${lv} ${tier.name}`;
  $('xpFill').style.width = lv >= TOOL_MAX ? '100%' : Math.min(100, s.tool.xp / xpForLevel(lv) * 100) + '%';
  const pig = s.pig; const br = breedOf(pig.breed);
  $('pigNameHud').textContent = pig.name;
  const pw = POWERS.find(p => p.id === pig.power);
  $('pigInfo').innerHTML = `Lv ${pig.level} · ${br.name}<br>Talent: ${pig.revealed ? '<b>' + esc(pw.name) + '</b>' : '<b>???</b>'}`;
  $('pigFace').style.background = br.color || (br.model === 'hog' ? '#c98a5a' : '#ffc2d6');
}

// ---------- Sell stand ----------
export function sellPanel(g) {
  const s = g.state;
  if (!s.basket.length) {
    openPanel(`<button class="close">✕</button><h2>🏪 Truffle Stand</h2><div class="sub">Your basket is empty! Go find some truffles with ${esc(s.pig.name)}.</div><div class="center"><button class="btn" data-a="close">OK!</button></div>`);
    return;
  }
  const total = s.basket.reduce((a, b) => a + b.value, 0) * g.stats.sellMul;
  const chips = s.basket.slice().sort((a, b) => b.r - a.r).map(i => `<span class="sell-chip" style="background:${rarityColor(i.r)}">${esc(i.name)} · ${i.grams}g</span>`).join('');
  openPanel(`<button class="close">✕</button><h2>🏪 Truffle Stand</h2>
    <div class="sub">The chef inspects your basket… ${g.stats.sellMul > 1 ? `(${esc(s.pig.name)}'s charm bonus: +${Math.round((g.stats.sellMul - 1) * 100)}%)` : ''}</div>
    <div class="sell-list">${chips}</div>
    <div class="sell-total" id="sellTotal">${fmt(total)}</div>
    <div class="center" style="margin-top:10px"><button class="btn green big" data-a="sellall">SELL EVERYTHING 💰</button></div>`);
  return total;
}

// ---------- Upgrades ----------
export function shopPanel(g, tab = 'tree') {
  const s = g.state;
  const tabs = `<div class="tabs"><button class="tab ${tab === 'tree' ? 'on' : ''}" data-tab="tree">🐷 Pig Skill Tree</button><button class="tab ${tab === 'gear' ? 'on' : ''}" data-tab="gear">🧺 Farmer Gear</button></div>`;
  let body = '';
  if (tab === 'tree') {
    body = `<div class="tree">` + BRANCHES.map(b => {
      const nodes = TREE.filter(n => n.b === b.id).map(n => {
        const owned = !!s.tree[n.id]; const can = !owned && (!n.req || s.tree[n.req]);
        const eq = n.slot && s.equipped[n.slot] === n.id;
        return `<div class="node ${owned ? 'owned' : can ? 'buyable' : 'locked'}" data-node="${n.id}">
          ${eq ? '<span class="eq">WEARING</span>' : ''}
          <div class="nn">${esc(n.name)}</div><div>${esc(n.desc)}</div>
          <div class="cost">${owned ? (n.slot ? (eq ? 'Tap to take off' : 'Tap to wear') : '✔ Learned') : fmt(n.cost)}</div></div>`;
      }).join('');
      return `<div class="branch" style="--bc:${b.color}"><h3>${b.icon} ${b.name}</h3>${nodes}</div>`;
    }).join('') + `</div>`;
  } else {
    const bl = s.basketLv, bo = s.bootsLv;
    const lv = s.tool.level;
    body = `
      <div class="gear-row"><div><div class="gt">🧺 Basket — holds ${BASKET[bl]}</div><div class="gd">${bl < BASKET.length - 1 ? `Next: holds ${BASKET[bl + 1]}` : 'Biggest basket in the county!'}</div></div>
        ${bl < BASKET.length - 1 ? `<button class="btn small" data-gear="basket" ${s.money < BASKET_COST[bl + 1] ? 'disabled' : ''}>${fmt(BASKET_COST[bl + 1])}</button>` : ''}</div>
      <div class="gear-row"><div><div class="gt">🥾 Muddy Boots — speed ×${BOOTS[bo]}</div><div class="gd">${bo < BOOTS.length - 1 ? `Next: ×${BOOTS[bo + 1]} walking speed` : 'Fastest boots around.'}</div></div>
        ${bo < BOOTS.length - 1 ? `<button class="btn small" data-gear="boots" ${s.money < BOOTS_COST[bo + 1] ? 'disabled' : ''}>${fmt(BOOTS_COST[bo + 1])}</button>` : ''}</div>
      <div class="gear-row" style="display:block"><div class="gt">⛏ Your Digging Tool — Level ${lv}${lv >= TOOL_MAX ? ' (MAX!)' : ''}</div>
        <div class="gd">Your tool levels up by <b>digging</b> (no money needed). Every level digs a little faster. Every 10 levels it gets a brand new look!</div>
        <div class="tool-ladder">${TOOL_TIERS.map(t => `<span class="${lv >= t.from ? 'on' : ''}">Lv ${t.from}: ${t.name}</span>`).join('')}</div></div>`;
  }
  openPanel(`<button class="close">✕</button><h2>⭐ Upgrades</h2><div class="sub">You have <b>${fmt(s.money)}</b></div>${tabs}${body}`);
}

// ---------- Truffle book ----------
export function dexPanel(g) {
  const s = g.state;
  const found = TRUFFLES.filter(t => s.dex[t.id]).length;
  const items = TRUFFLES.map(t => {
    const d = s.dex[t.id]; const col = rarityColor(t.r);
    const ball = `background: radial-gradient(circle at 35% 35%, #${(t.body | 0x202020).toString(16).padStart(6, '0')}, #${t.body.toString(16).padStart(6, '0')} 60%, #000);`;
    return `<div class="dex-item ${d ? '' : 'locked'}" style="border-color:${col};--g:${col}">
      <div class="ball" style="${ball}"></div>
      <div class="nm">${d ? esc(t.name) : '???'}</div>
      <div class="rr">${rarityName(t.r)}${t.farms ? ' · ' + t.farms.map(f => FARMS.find(x => x.id === f).name).join(', ') + ' only' : ''}</div>
      ${d ? `<div class="st">Found ${d.count} · Biggest ${d.best}g</div><div class="fact">${esc(t.fact)}</div>` : `<div class="st">Not found yet</div>`}
    </div>`;
  }).join('');
  openPanel(`<button class="close">✕</button><h2>📖 Truffle Book</h2><div class="sub">${found} / ${TRUFFLES.length} discovered · ${s.stats.dug} dug all-time · best sale ${fmt(s.stats.best)}</div>
    <div class="sub" style="font-size:13px">${RARITIES.map((r, i) => rarityName(i)).join(' · ')}</div><div class="grid">${items}</div>`);
}

// ---------- Farm map ----------
const SW = { sunny: 'linear-gradient(135deg,#87c158,#4e9ae6)', maple: 'linear-gradient(135deg,#c28a3a,#b0302a)', pine: 'linear-gradient(135deg,#3f7550,#a0b8c8)', moon: 'linear-gradient(135deg,#2a2a66,#a070c0)', gold: 'linear-gradient(135deg,#ffd23f,#d8a52a)' };
export function mapPanel(g) {
  const s = g.state;
  const cards = FARMS.map(f => {
    const own = s.farms.includes(f.id), here = s.farm === f.id;
    const best = f.weights.slice(3).reduce((a, b) => a + b, 0);
    return `<div class="farm-card ${here ? 'here' : ''}"><div class="fc-sw" style="background:${SW[f.id]}"></div>
      <div><div class="fc-t">${esc(f.name)}</div><div class="fc-d">${esc(f.blurb)}</div><div class="fc-d">Epic+ chance: ~${best.toFixed(1)}%</div></div>
      <div class="fc-b">${here ? '<b>📍 You are here</b>' : own ? `<button class="btn small green" data-farm="${f.id}">Travel</button>` : `<button class="btn small" data-buyfarm="${f.id}" ${s.money < f.cost ? 'disabled' : ''}>Buy ${fmt(f.cost)}</button>`}</div></div>`;
  }).join('');
  openPanel(`<button class="close">✕</button><h2>🗺️ Farm Map</h2><div class="sub">Make enough money to buy new farms. Rarer truffles live farther away!</div>${cards}`);
}

// ---------- Pause / settings ----------
export function pausePanel(g, fromTitle = false) {
  const st = g.settings;
  openPanel(`<button class="close">✕</button><h2>${fromTitle ? '⚙ Settings' : '⏸ Taking a breather'}</h2>
    <div class="toggle-row">🎵 Music <button class="btn small" data-set="music">${st.music ? 'ON' : 'OFF'}</button></div>
    <div class="toggle-row">🔊 Sounds <button class="btn small" data-set="sfx">${st.sfx ? 'ON' : 'OFF'}</button></div>
    <div class="toggle-row">🖱 Look speed <input type="range" min="0.2" max="2.5" step="0.1" value="${st.sens}" data-set="sens" style="width:160px"></div>
    <div class="sub" style="margin-top:12px"><b>Controls:</b> WASD move · Shift run · Space jump · Mouse look · <b>Hold click</b> dig · <b>F</b> (or right-click) tell your pig to LOOK · <b>E</b> sell / use · <b>Tab</b> truffle book · <b>U</b> upgrades · <b>M</b> farm map</div>
    ${fromTitle ? '' : `<div class="center" style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px"><button class="btn green" data-a="close">Keep farming</button><button class="btn small" data-a="title">Title screen</button></div>`}`);
}
export function applySetting(g, key, val) {
  const st = g.settings;
  if (key === 'music') { st.music = !st.music; setMusic(st.music); }
  if (key === 'sfx') { st.sfx = !st.sfx; setSfx(st.sfx); }
  if (key === 'sens') { st.sens = parseFloat(val); }
}

// ---------- End of day ----------
const DIARY = [
  (n, q) => `Dear diary, today I sniffed ${q.dug} things. ${q.dug ? 'Some were truffles!' : 'None were truffles. One was a shoe.'} Tomorrow I will sniff MORE.`,
  (n, q) => `Dear diary, the farmer is pretty good at digging. Not as good as me. But pretty good. ${q.best ? 'The ' + q.best + ' was my favorite.' : ''}`,
  (n, q) => `Dear diary, I ${n.quirk}. The farmer says that's "normal." I agree.`,
  (n, q) => `Dear diary, we made ${q.earned} today. I would like to spend it on mud. Lots of mud.`,
  (n, q) => `Dear diary, I dreamed about a truffle the size of a barn. I'm going to find it. Someday.`,
  (n, q) => `Dear diary, I wore my best snout today. Everyone noticed. (Nobody noticed.)`,
];
export function dayEndPanel(g) {
  const s = g.state; const q = s.stats;
  const d = DIARY[(s.day + s.pig.name.length) % DIARY.length](s.pig, { dug: q.dayDug, best: q.dayBest, earned: fmt(q.dayEarned) });
  openPanel(`<div class="zzz">🌙 🐷 💤</div><h2 class="center">Time to take a break!</h2>
    <div class="center sub" style="color:#fff">The sun sets on Day ${s.day} at ${esc(g.farm.name)}.</div>
    <div class="stats">
      <div class="stat"><div class="v">${q.dayDug}</div><div class="k">TRUFFLES DUG</div></div>
      <div class="stat"><div class="v">${fmt(q.dayEarned)}</div><div class="k">EARNED TODAY</div></div>
      <div class="stat"><div class="v">${q.dayBest ? esc(q.dayBest) : '—'}</div><div class="k">BEST FIND</div></div>
      <div class="stat"><div class="v">${s.basket.length}</div><div class="k">STILL IN BASKET</div></div>
    </div>
    <div class="diary">📔 <b>${esc(s.pig.name)}'s diary:</b> "${esc(d)}"</div>
    <div class="center"><button class="btn big" data-a="nextday">☀️ Wake up for Day ${s.day + 1}</button></div>`, 'night');
}

export function talentPanel(g) {
  const s = g.state; const pw = POWERS.find(p => p.id === s.pig.power);
  openPanel(`<div class="center" style="font-size:56px">✨🐷✨</div><h2 class="center">${esc(s.pig.name)} revealed a hidden talent!</h2>
    <div class="center" style="font-family:'Lilita One';font-size:36px;color:#b06bff;margin:8px 0">${esc(pw.name)}</div>
    <div class="center sub" style="font-size:18px">${esc(pw.desc)}</div>
    <div class="center sub">Also, ${esc(s.pig.name)} ${esc(s.pig.quirk)}. Just so you know.</div>
    <div class="center"><button class="btn big green" data-a="close">Awesome!</button></div>`);
}
