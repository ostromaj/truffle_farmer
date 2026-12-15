// Saves are scrambled + signed, kept in two copies, and checked for "impossible" numbers.
// Hand-edited saves are rejected and the last good copy is used instead.
import { TRUFFLES, FARMS, TREE, BASKET, BOOTS, TOOL_MAX, POWERS, BREEDS, SHINY } from './data.js';

const KEY = 'tf.save', BACKUP = 'tf.save.b', LEGACY = 'truffleFarmer.v1';
export const CHEAT_CASH = 6000; // paid each time a player types the secret word
export let loadNote = null; // set when a tampered save was thrown out

export function newState() {
  return {
    v: 1, money: 0, totalEarned: 0, day: 1, dayT: 0.1,
    farm: 'sunny', farms: ['sunny'],
    pig: null,
    tree: {}, equipped: { hat: null, neck: null, face: null },
    basket: [], basketLv: 0, bootsLv: 0,
    tool: { level: 1, xp: 0 },
    dex: {},
    stats: { dug: 0, sold: 0, best: 0, dayDug: 0, dayEarned: 0, dayBest: null },
    tutorial: 0, cheats: 0,
    settings: { music: true, sfx: true, sens: 1 },
  };
}

// --- signing (cyrb53-style hash, two rounds, salted) ---
const P = ['tR', 'uF', '7f', 'L3', 'sN', '0u', 'Tz', '!9'];
function h53(str, seed) {
  let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
function sign(body) { const salt = P.join(''); return h53(salt + body + salt.split('').reverse().join(''), 7919) + h53(body + salt, 104729); }

// --- scrambling (so the save isn't readable JSON in DevTools) ---
function scramble(str) {
  const bytes = new TextEncoder().encode(str); let k = 0x5f;
  for (let i = 0; i < bytes.length; i++) { k = (k * 73 + 41) & 255; bytes[i] ^= k; }
  let bin = ''; for (const x of bytes) bin += String.fromCharCode(x);
  return btoa(bin);
}
function unscramble(b64) {
  const bin = atob(b64); const bytes = new Uint8Array(bin.length); let k = 0x5f;
  for (let i = 0; i < bin.length; i++) { k = (k * 73 + 41) & 255; bytes[i] = bin.charCodeAt(i) ^ k; }
  return new TextDecoder().decode(bytes);
}
function pack(s) { const body = JSON.stringify(s); return scramble(sign(body) + '|' + body); }
function unpack(raw) {
  if (!raw) return null;
  try { const txt = unscramble(raw); const i = txt.indexOf('|'); if (i < 0) return false;
    const sig = txt.slice(0, i), body = txt.slice(i + 1);
    if (sig !== sign(body)) return false;
    return JSON.parse(body);
  } catch (e) { return false; }
}

// --- "could this save really happen?" checks ---
const num = (x, lo, hi) => typeof x === 'number' && isFinite(x) && x >= lo && x <= hi;
export function plausible(s) {
  try {
    if (!s || s.v !== 1 || !s.pig) return false;
    const dug = s.stats?.dug ?? 0;
    if (!num(dug, 0, 1e7) || !num(s.money, 0, 1e12) || !num(s.totalEarned, 0, 1e12)) return false;
    // You can't have more money than you ever earned, and each truffle is worth at most ~$40k
    if (s.money > s.totalEarned + 1) return false;
    const cheats = s.cheats ?? 0; // secret-word uses (older saves don't have this)
    if (!Number.isInteger(cheats) || !num(cheats, 0, 1e7)) return false;
    if (s.totalEarned > dug * 40000 + 2000 + cheats * CHEAT_CASH) return false;
    if (!num(s.day, 1, 1e6) || !num(s.dayT, 0, 1)) return false;
    if (!num(s.tool?.level, 1, TOOL_MAX) || !num(s.tool?.xp, 0, 1e6)) return false;
    if (s.tool.level > 1 + dug * 2) return false;
    if (!num(s.basketLv, 0, BASKET.length - 1) || !num(s.bootsLv, 0, BOOTS.length - 1)) return false;
    if (!Array.isArray(s.basket) || s.basket.length > BASKET[s.basketLv]) return false;
    for (const it of s.basket) { const t = TRUFFLES.find(x => x.id === it.id); if (!t || !num(it.value, 0, t.value * 2) || it.r !== t.r) return false; }
    const farmIds = FARMS.map(f => f.id);
    if (!Array.isArray(s.farms) || !s.farms.every(f => farmIds.includes(f)) || !s.farms.includes(s.farm)) return false;
    for (const id in s.tree) if (!TREE.some(n => n.id === id)) return false;
    for (const id in s.tree) { const n = TREE.find(x => x.id === id); if (n.req && !s.tree[n.req]) return false; }
    // Spending check: everything you own had to be paid for
    const spent = Object.keys(s.tree).reduce((a, id) => a + TREE.find(n => n.id === id).cost, 0)
      + s.farms.reduce((a, f) => a + FARMS.find(x => x.id === f).cost, 0);
    if (spent + s.money > s.totalEarned + 1) return false;
    let dexCount = 0; for (const id in s.dex) { if (!TRUFFLES.some(t => t.id === id)) return false; dexCount += s.dex[id].count; }
    if (dexCount > dug) return false;
    const p = s.pig;
    if (typeof p.name !== 'string' || p.name.length > 16) return false;
    if (!POWERS.some(x => x.id === p.power) || ![...BREEDS, SHINY].some(b => b.id === p.breed)) return false;
    if (!num(p.level, 1, 12) || !num(p.found, 0, dug)) return false;
    return true;
  } catch (e) { return false; }
}

function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }

export function takeNote() { const n = loadNote; loadNote = null; return n; }
export function load() {
  const main = unpack(read(KEY)), back = unpack(read(BACKUP));
  const ok = x => x && plausible(x);
  if (ok(main)) { lastPacked = read(KEY); return Object.assign(newState(), main); }
  if (ok(back)) { if (read(KEY)) loadNote = 'tampered'; save(back); return Object.assign(newState(), back); }
  if (main === false || back === false || (main && !ok(main))) loadNote = 'tampered';
  // one-time move from the old plain-JSON save (only if it looks honest)
  if (!read(KEY) && !read(BACKUP)) {
    try { const old = JSON.parse(read(LEGACY)); if (old && plausible(old)) { save(old); localStorage.removeItem(LEGACY); return Object.assign(newState(), old); } } catch (e) {}
  }
  return null;
}
let lastPacked = null;
export function save(s) {
  if (!s) return;
  try {
    const p = pack(s);
    if (lastPacked) localStorage.setItem(BACKUP, lastPacked);
    localStorage.setItem(KEY, p); lastPacked = p;
  } catch (e) {}
}
export function wipe() { try { [KEY, BACKUP, LEGACY].forEach(k => localStorage.removeItem(k)); lastPacked = null; } catch (e) {} }
export function hasSave() { return !!load(); }
