// ===== Truffle Farmer — game data =====

export const RARITIES = [
  { id: 'common',    name: 'Common',    color: '#4aa3ff', glow: 0x4aa3ff, depth: [0.35, 0.6],  xp: 6 },
  { id: 'uncommon',  name: 'Uncommon',  color: '#52d273', glow: 0x52d273, depth: [0.6, 1.0],   xp: 10 },
  { id: 'rare',      name: 'Rare',      color: '#ff8a3d', glow: 0xff8a3d, depth: [1.0, 1.6],   xp: 18 },
  { id: 'epic',      name: 'Epic',      color: '#b06bff', glow: 0xb06bff, depth: [1.7, 2.5],   xp: 32 },
  { id: 'legendary', name: 'Legendary', color: '#ffd23f', glow: 0xffd23f, depth: [2.6, 3.5],   xp: 60 },
  { id: 'mythic',    name: 'Mythic',    color: 'rainbow', glow: 0xff5fd2, depth: [3.6, 4.8],   xp: 120 },
];

// body = truffle color, bump = how lumpy, shine = emissive strength of its own color
export const TRUFFLES = [
  // Common (blue)
  { id: 'summer',    name: 'Summer Truffle',     r: 0, value: 8,    body: 0x4a3426, bump: 0.22, fact: 'Found in warm months. Smells a little like hazelnuts.' },
  { id: 'mudball',   name: 'Mudball Truffle',    r: 0, value: 6,    body: 0x5b4330, bump: 0.30, fact: 'Mostly mud. A little bit truffle. Still sells!' },
  { id: 'pebble',    name: 'Pebble Truffle',     r: 0, value: 9,    body: 0x3b3030, bump: 0.12, fact: 'Tiny and round. Pigs pop them like candy.' },
  { id: 'nugget',    name: 'Garden Nugget',      r: 0, value: 11,   body: 0x6a4a2b, bump: 0.18, fact: 'Grows near carrot patches. Nobody knows why.' },
  // Uncommon (green)
  { id: 'burgundy',  name: 'Burgundy Truffle',   r: 1, value: 30,   body: 0x3a2a24, bump: 0.26, fact: 'An autumn truffle with a cocoa smell.' },
  { id: 'chestnut',  name: 'Chestnut Truffle',   r: 1, value: 34,   body: 0x7a4a2a, bump: 0.20, fact: 'Shiny brown, like a chestnut wearing a sweater.' },
  { id: 'bianchetto',name: 'Bianchetto',         r: 1, value: 40,   body: 0xb59a74, bump: 0.18, fact: 'A small "whitish" truffle. Strong garlicky smell.' },
  { id: 'lumpy',     name: 'Lumpy Oxford',       r: 1, value: 28,   body: 0x4a3a2a, bump: 0.40, fact: 'Very lumpy. Very proud of it.' },
  // Rare (orange)
  { id: 'perigord',  name: 'Périgord Black',     r: 2, value: 110,  body: 0x1e1a1c, bump: 0.30, fact: 'The famous "black diamond" of French kitchens.' },
  { id: 'smoky',     name: 'Smoky Oak Truffle',  r: 2, value: 95,   body: 0x33302c, bump: 0.24, shine: 0.05, fact: 'Smells like a campfire under an old oak.' },
  { id: 'honeycomb', name: 'Honeycomb Truffle',  r: 2, value: 130,  body: 0xb07a2a, bump: 0.34, shine: 0.10, fact: 'Covered in little hex-shaped bumps. Bees are confused.' },
  { id: 'pinecone',  name: 'Pinecone Truffle',   r: 2, value: 150,  body: 0x6b4a2a, bump: 0.45, farms: ['pine'], fact: 'Only grows on Pine Ridge. Prickly to the touch.' },
  { id: 'maple',     name: 'Maple Syrup Truffle',r: 2, value: 145,  body: 0xa0521d, bump: 0.22, shine: 0.12, farms: ['maple'], fact: 'Only in Maple Hollow. Sticky. Delicious.' },
  // Epic (purple)
  { id: 'alba',      name: 'White Alba Truffle', r: 3, value: 320,  body: 0xe6d6b8, bump: 0.22, fact: 'One of the most valuable truffles in the real world!' },
  { id: 'plum',      name: 'Velvet Plum Truffle',r: 3, value: 290,  body: 0x5a2a5e, bump: 0.18, shine: 0.18, fact: 'Soft and purple. Feels like a tiny pillow.' },
  { id: 'frosted',   name: 'Frosted Truffle',    r: 3, value: 380,  body: 0xbfe3ff, bump: 0.26, shine: 0.25, farms: ['pine', 'moon'], fact: 'Cold to the touch, even in summer.' },
  { id: 'thunder',   name: 'Thunder Truffle',    r: 3, value: 420,  body: 0x2a2e4a, bump: 0.32, shine: 0.30, fact: 'Hums quietly. Your hair stands up a little.' },
  // Legendary (yellow)
  { id: 'golden',    name: 'Golden Truffle',     r: 4, value: 1100, body: 0xffc93c, bump: 0.22, shine: 0.45, metal: 0.8, fact: 'Pure gold-colored. Pigs go absolutely bonkers.' },
  { id: 'sunburst',  name: 'Sunburst Truffle',   r: 4, value: 1300, body: 0xff8f2a, bump: 0.28, shine: 0.55, fact: 'Warm like a sunrise. Glows at golden hour.' },
  { id: 'crown',     name: 'Royal Crown Truffle',r: 4, value: 1550, body: 0xd8a52a, bump: 0.50, shine: 0.40, metal: 0.6, fact: 'Has little points on top like a crown. Fancy.' },
  // Mythic (rainbow)
  { id: 'moonstone', name: 'Moonstone Truffle',  r: 5, value: 5200, body: 0xcfd8ff, bump: 0.18, shine: 0.7, farms: ['moon', 'gold'], fact: 'Said to fall from the moon on quiet nights.' },
  { id: 'rainbow',   name: 'Rainbow Truffle',    r: 5, value: 6400, body: 0xffffff, bump: 0.24, shine: 0.6, rainbow: true, fact: 'Changes color when you aren\'t looking. Probably.' },
  { id: 'dragonegg', name: 'Dragon Egg Truffle', r: 5, value: 8000, body: 0x2a7a5a, bump: 0.36, shine: 0.6, fact: 'It is not an egg. It is definitely not an egg. ...Is it warm?' },
];

export const FARMS = [
  { id: 'sunny', name: 'Sunny Acres',      cost: 0,      blurb: 'A cozy little farm. Good dirt, good vibes.',
    weights: [60, 28, 9, 2.5, 0.45, 0.05], ground: [0x6fae4a, 0x87c158, 0x5c9a3e], dirt: 0x7a5236,
    trees: ['CommonTree_1', 'CommonTree_2', 'CommonTree_5'], barn: 'barnlvl1', sky: 'normal', hidden: 26 },
  { id: 'maple', name: 'Maple Hollow',     cost: 2000,   blurb: 'Crunchy red leaves everywhere. Maple Syrup Truffles live here.',
    weights: [52, 30, 12, 4.5, 1.3, 0.2], ground: [0xa7a043, 0xc28a3a, 0x8f8b3a], dirt: 0x6e4428,
    trees: ['TwistedTree_1', 'TwistedTree_3', 'CommonTree_3'], barn: 'barnlvl2', sky: 'autumn', hidden: 28 },
  { id: 'pine',  name: 'Pine Ridge',       cost: 10000,  blurb: 'Cool, misty hills. Pinecone and Frosted Truffles hide here.',
    weights: [45, 30, 15, 7, 2.5, 0.5], ground: [0x4f8a5a, 0x6a9e6a, 0x3f7550], dirt: 0x5a4636,
    trees: ['Pine_1', 'Pine_2', 'Pine_3'], barn: 'barnlvl3', sky: 'misty', hidden: 30 },
  { id: 'moon',  name: 'Moonberry Meadow', cost: 40000,  blurb: 'Forever twilight. Glowing mushrooms. Moonstone Truffles?!',
    weights: [38, 29, 18, 10, 4, 1], ground: [0x5a7f92, 0x6a8f9e, 0x4d7286], dirt: 0x4e4058,
    trees: ['CommonTree_4', 'Pine_2', 'DeadTree_1'], barn: 'barnlvl2', sky: 'twilight', hidden: 30 },
  { id: 'gold',  name: 'Golden Valley',    cost: 150000, blurb: 'Where legends are dug. Everything glitters.',
    weights: [30, 28, 20, 13, 7, 2], ground: [0xc9b34a, 0xd8c25a, 0xb39e3c], dirt: 0x8a6232,
    trees: ['CommonTree_2', 'CommonTree_3', 'CommonTree_1'], barn: 'barnlvl3', sky: 'golden', hidden: 32, goldLeaves: true },
];

// Piglet breeds: recolor of the pink pig (or the wild hog model)
export const BREEDS = [
  { id: 'pink',      name: 'Pink',            model: 'pig', color: null },
  { id: 'berkshire', name: 'Berkshire Black', model: 'pig', color: '#56505a' },
  { id: 'tamworth',  name: 'Tamworth Ginger', model: 'pig', color: '#f2a265' },
  { id: 'mangalica', name: 'Mangalica Cream', model: 'pig', color: '#f6ead2' },
  { id: 'bluebutt',  name: 'Blue Butt Gray',  model: 'pig', color: '#b0c0d4' },
  { id: 'cocoa',     name: 'Cocoa Brown',     model: 'pig', color: '#b07e62' },
  { id: 'wild',      name: 'Wild Boarlet',    model: 'hog', color: null },
  { id: 'mint',      name: 'Minty Spotted',   model: 'pig', color: '#bdeed2' },
];
export const SHINY = { id: 'golden', name: '✨ Golden (super rare!)', model: 'pig', color: '#ffd970', shiny: true };

export const POWERS = [
  { id: 'goldsnout', name: 'Golden Snout',  desc: 'Finds rare truffles way more often (+35% rare+).' },
  { id: 'speedy',    name: 'Speedy Trotters', desc: 'Runs 40% faster to truffles.' },
  { id: 'deep',      name: 'Deep Sniffer',  desc: 'Deep truffles are worth +30% more.' },
  { id: 'twin',      name: 'Double Trouble', desc: '15% chance a dig gives TWO truffles.' },
  { id: 'night',     name: 'Night Nose',    desc: 'Super lucky in the evening (golden hour lasts longer & is stronger).' },
  { id: 'lucky',     name: 'Lucky Tail',    desc: 'Sometimes roots up a pouch of coins too.' },
  { id: 'digger',    name: 'Helper Hooves', desc: 'Helps you dig — 30% faster digging.' },
  { id: 'radar',     name: 'Truffle Radar', desc: 'Smells truffles from 50% farther away.' },
  { id: 'charmer',   name: 'Charmer',       desc: 'Customers adore them. +20% sell price.' },
];

export const QUIRKS = [
  'snores like a tiny tractor', 'is scared of butterflies', 'hums when happy', 'loves puns',
  'sneezes at flowers', 'thinks the moon is a truffle', 'collects shiny pebbles', 'does a little hop when excited',
  'pretends to be a dog sometimes', 'refuses to walk through puddles', 'naps standing up', 'is VERY dramatic',
];

export const PIG_NAMES = ['Biscuit', 'Truffles', 'Pickles', 'Waffles', 'Peanut', 'Mochi', 'Nugget', 'Pumpkin', 'Hamlet',
  'Bacon Bits', 'Sir Oinks', 'Clover', 'Muffin', 'Snoot', 'Tater', 'Dumpling', 'Porkchop', 'Bean', 'Noodle', 'Fig',
  'Gizmo', 'Twinkle', 'Hazel', 'Bubbles', 'Rosie', 'Captain Snout', 'Lady Sniffs', 'Gravy', 'Turnip', 'Pudding'];

// Pig skill tree (bought with money). req = parent id.
export const TREE = [
  // Nose
  { id: 'n1', b: 'nose', name: 'Sniffly Snout',     cost: 60,     req: null, desc: 'Smells truffles 3m farther.' },
  { id: 'n2', b: 'nose', name: 'Keen Snout',        cost: 350,    req: 'n1', desc: 'Smells truffles another 3m farther.' },
  { id: 'n3', b: 'nose', name: 'Rare Sense I',      cost: 900,    req: 'n2', desc: 'Rare+ truffles 25% more likely.' },
  { id: 'n4', b: 'nose', name: 'Rare Sense II',     cost: 4000,   req: 'n3', desc: 'Rare+ truffles another 25% more likely.' },
  { id: 'n5', b: 'nose', name: 'Truffle Whisperer', cost: 12000,  req: 'n4', desc: 'The "!" shows the truffle\'s rarity color.' },
  { id: 'n6', b: 'nose', name: 'Legend Nose',       cost: 60000,  req: 'n5', desc: 'Rare+ truffles 50% more likely. Wow.' },
  // Hooves
  { id: 'h1', b: 'hoof', name: 'Trotters',          cost: 80,     req: null, desc: 'Pig moves 25% faster.' },
  { id: 'h2', b: 'hoof', name: 'Zoom Trotters',     cost: 450,    req: 'h1', desc: 'Pig moves another 25% faster.' },
  { id: 'h3', b: 'hoof', name: 'Quick Rooter',      cost: 1300,   req: 'h2', desc: 'Pig roots up spots twice as fast.' },
  { id: 'h4', b: 'hoof', name: 'Dig Buddy',         cost: 5000,   req: 'h3', desc: 'Pig helps you dig: +20% dig speed.' },
  { id: 'h5', b: 'hoof', name: 'ZOOMIES',           cost: 22000,  req: 'h4', desc: 'Pig moves 60% faster. Pure chaos.' },
  // Heart
  { id: 'c1', b: 'heart', name: 'Cute Face',        cost: 100,    req: null, desc: 'Truffles sell for 10% more.' },
  { id: 'c2', b: 'heart', name: 'Charm School',     cost: 650,    req: 'c1', desc: 'Truffles sell for 15% more.' },
  { id: 'c3', b: 'heart', name: 'Lucky Snout',      cost: 2200,   req: 'c2', desc: '10% chance of a bonus coin pouch.' },
  { id: 'c4', b: 'heart', name: 'Twin Finder',      cost: 8500,   req: 'c3', desc: '8% chance a dig gives two truffles.' },
  { id: 'c5', b: 'heart', name: 'Star Pig',         cost: 35000,  req: 'c4', desc: 'Truffles sell for 25% more.' },
  // Style (cosmetic)
  { id: 's_bandana', b: 'style', name: 'Red Bandana',  cost: 50,    req: null,        slot: 'neck', desc: 'Very farm. Very cool.' },
  { id: 's_straw',   b: 'style', name: 'Straw Hat',    cost: 150,   req: 's_bandana', slot: 'hat',  desc: 'Classic farmer look.' },
  { id: 's_flower',  b: 'style', name: 'Flower Crown', cost: 450,   req: 's_straw',   slot: 'hat',  desc: 'For pigs who frolic.' },
  { id: 's_bow',     b: 'style', name: 'Bow Tie',      cost: 900,   req: 's_flower',  slot: 'neck', desc: 'Dinner-party ready.' },
  { id: 's_shades',  b: 'style', name: 'Cool Shades',  cost: 1600,  req: 's_bow',     slot: 'face', desc: 'Too cool for mud. (Still loves mud.)' },
  { id: 's_top',     b: 'style', name: 'Top Hat',      cost: 4500,  req: 's_shades',  slot: 'hat',  desc: 'Distinguished snout.' },
  { id: 's_chef',    b: 'style', name: 'Chef Hat',     cost: 9000,  req: 's_top',     slot: 'hat',  desc: 'Knows exactly what truffles go with.' },
  { id: 's_crown',   b: 'style', name: 'Royal Crown',  cost: 26000, req: 's_chef',    slot: 'hat',  desc: 'Bow down to the Pig.' },
  { id: 's_wizard',  b: 'style', name: 'Wizard Hat',   cost: 75000, req: 's_crown',   slot: 'hat',  desc: 'Can smell truffles in other dimensions.' },
];

export const BRANCHES = [
  { id: 'nose',  name: 'Nose',   icon: '👃', color: '#4aa3ff' },
  { id: 'hoof',  name: 'Hooves', icon: '🐾', color: '#52d273' },
  { id: 'heart', name: 'Heart',  icon: '💖', color: '#ff7aa8' },
  { id: 'style', name: 'Style',  icon: '🎩', color: '#ffd23f' },
];

export const BASKET = [8, 12, 18, 26, 40, 60, 99];
export const BASKET_COST = [0, 120, 600, 2500, 10000, 40000, 120000];
export const BOOTS = [1, 1.12, 1.25, 1.4];
export const BOOTS_COST = [0, 200, 1500, 9000];

// Tool: levels from digging XP. New look every 10 levels.
export const TOOL_TIERS = [
  { from: 1,  name: 'Rusty Trowel',   model: 'tool',                 tint: 0x9a6a4a },
  { from: 10, name: 'Garden Trowel',  model: 'tool_001',             tint: null },
  { from: 20, name: 'Sturdy Shovel',  model: 'tool-shovel',          tint: null },
  { from: 30, name: 'Steel Spade',    model: 'tool-shovel-upgraded', tint: null },
  { from: 40, name: 'Golden Spade',   model: 'tool-shovel-upgraded', tint: 0xffc93c, metal: true },
  { from: 50, name: 'Crystal Spade',  model: 'tool-shovel-upgraded', tint: 0xb98bff, crystal: true },
  { from: 60, name: 'Rainbow Spade',  model: 'tool-shovel-upgraded', tint: 0xffffff, rainbow: true },
];
export const TOOL_MAX = 60;
export function xpForLevel(l) { return Math.round(30 + l * 22 + l * l * 1.6); }

export const DAY_SECONDS = 360; // one cozy day = 6 minutes
export const GOLDEN_HOUR = 0.8;

export const TIPS = [
  'Truffles love to hide near tree roots.',
  'The rarer the truffle, the deeper you dig.',
  'Golden hour (late afternoon) = rarer truffles!',
  'Every pig has a secret talent. Find a truffle to reveal it.',
  'Your trowel gets a new look every 10 levels.',
  'Real truffle hunters really do use pigs (and dogs)!',
  'White Alba truffles are some of the priciest food on Earth.',
  'Fill your basket, then sell everything at the stand.',
];
