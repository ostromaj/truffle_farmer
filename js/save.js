const KEY = 'truffleFarmer.v1';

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
    tutorial: 0,
    settings: { music: true, sfx: true, sens: 1 },
  };
}

export function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1 && s.pig) return Object.assign(newState(), s); } catch (e) {}
  return null;
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
export function wipe() { try { localStorage.removeItem(KEY); } catch (e) {} }
export function hasSave() { return !!load(); }
