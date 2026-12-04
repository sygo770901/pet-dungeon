// 遊戲資料：稀有度、裝備部位、怪物種類、掉寶產生
// 所有存檔資料都是純 JSON，有自己的 id，之後要加連線也能直接傳

export const SAVE_KEY = 'petDungeon.save.v1';
export const SAVE_VERSION = 1;

export const RARITIES = [
  { key: 'common', name: '普通', color: '#e8e8e8', hex: 0xe8e8e8, mult: 1.0, tint: 0xffffff },
  { key: 'rare', name: '稀有', color: '#5aa2ff', hex: 0x5aa2ff, mult: 1.6, tint: 0x7fb4ff },
  { key: 'epic', name: '史詩', color: '#c07bff', hex: 0xc07bff, mult: 2.4, tint: 0xc895ff },
  { key: 'legend', name: '傳說', color: '#ffc43d', hex: 0xffc43d, mult: 3.4, tint: 0xffd36b },
];

export const SLOTS = [
  { key: 'weapon', name: '武器', icon: '⚔️' },
  { key: 'helmet', name: '頭盔', icon: '⛑️' },
  { key: 'armor', name: '鎧甲', icon: '🛡️' },
  { key: 'cape', name: '披風', icon: '🧣' },
  { key: 'boots', name: '鞋子', icon: '👢' },
  { key: 'shield', name: '盾牌', icon: '🔰' },
];

// 每個部位的外觀款式（variant）與名稱
export const SLOT_VARIANTS = {
  weapon: [
    { name: '木劍', model: '1H_Sword', atk: 1.0 },
    { name: '戰斧', model: 'axe', atk: 1.15 },
    { name: '短匕', model: 'dagger', atk: 0.9, spd: 0.15 },
    { name: '大劍', model: '2H_Sword', atk: 1.3 },
  ],
  helmet: [{ name: '鐵盔' }, { name: '羽飾盔' }, { name: '角盔' }],
  armor: [{ name: '皮甲' }, { name: '鎖子甲' }, { name: '板甲' }],
  cape: [{ name: '旅人披風' }, { name: '勇者披風' }],
  boots: [{ name: '皮靴' }, { name: '鐵靴' }],
  shield: [
    { name: '圓盾', model: 'Round_Shield' },
    { name: '方盾', model: 'Rectangle_Shield' },
    { name: '徽章盾', model: 'Badge_Shield' },
    { name: '尖刺盾', model: 'Spike_Shield' },
  ],
};

const PREFIX = [
  ['破舊的', '普通的', '結實的'],
  ['閃亮的', '精良的', '疾風'],
  ['紫晶', '暗影', '奧術'],
  ['龍王', '天使', '傳說'],
];

export const MONSTERS = {
  slime: {
    name: '史萊姆', hp: 34, atk: 4, def: 0, speed: 2.6, range: 1.4, aggro: 6.5, xp: 8,
    attackCd: 1.3, color: 0x6ee07a, ranged: false, scale: 1.0,
  },
  minion: {
    name: '小骷髏', model: 'skeleton_minion', hp: 55, atk: 7, def: 1, speed: 3.0, range: 1.7, aggro: 7.5, xp: 14,
    attackCd: 1.2, ranged: false, scale: 0.85,
  },
  mage: {
    name: '骷髏法師', model: 'skeleton_mage', hp: 42, atk: 9, def: 0, speed: 2.4, range: 7, aggro: 9, xp: 18,
    attackCd: 2.0, ranged: true, scale: 0.85,
  },
};

export const CAPTURE_HP_FRAC = 0.25; // 血量低於 25% 才能抓
export const DIZZY_SECONDS = 3.5; // 第一次被打到低血量時會暈眩，讓你有時間丟捕捉球

// 成功率：剛好 25% 血 → 25%；血越少越高，最高 85%
export function captureChance(hpFrac) {
  if (hpFrac > CAPTURE_HP_FRAC) return 0;
  const t = 1 - hpFrac / CAPTURE_HP_FRAC; // 0..1
  return Math.min(0.85, 0.25 + t * 0.6);
}

export function xpToNext(level) {
  return Math.round(30 + level * level * 12);
}

export function heroBaseStats(level) {
  return { maxHp: 100 + (level - 1) * 14, atk: 10 + (level - 1) * 2.2, def: 1 + (level - 1) * 0.6, speed: 5.2 };
}

export function petStats(type, level) {
  const m = MONSTERS[type];
  const g = 1 + (level - 1) * 0.18;
  return { maxHp: Math.round(m.hp * 1.6 * g), atk: m.atk * 1.3 * g, def: m.def + level * 0.3 };
}

let uid = 0;
export function newId(prefix) {
  uid = (uid + 1) % 1e6;
  return prefix + '_' + Date.now().toString(36) + '_' + uid.toString(36) + Math.floor(Math.random() * 1e4).toString(36);
}

export function rollRarity(rand = Math.random) {
  const r = rand();
  if (r < 0.04) return 3;
  if (r < 0.16) return 2;
  if (r < 0.44) return 1;
  return 0;
}

export function makeItem(slot, rarity, level, variant) {
  const vars = SLOT_VARIANTS[slot];
  const v = variant ?? Math.floor(Math.random() * vars.length);
  const V = vars[v];
  const R = RARITIES[rarity];
  const lv = Math.max(1, level);
  const stats = {};
  const jitter = () => 0.85 + Math.random() * 0.3;
  if (slot === 'weapon') stats.atk = Math.round((4 + lv * 1.6) * R.mult * (V.atk || 1) * jitter());
  if (slot === 'helmet') { stats.def = Math.round((1 + lv * 0.5) * R.mult * jitter()); stats.hp = Math.round((6 + lv * 2) * R.mult * jitter()); }
  if (slot === 'armor') { stats.def = Math.round((2 + lv * 0.8) * R.mult * jitter()); stats.hp = Math.round((10 + lv * 3) * R.mult * jitter()); }
  if (slot === 'cape') { stats.hp = Math.round((8 + lv * 2) * R.mult * jitter()); if (rarity >= 1) stats.atk = Math.round((1 + lv * 0.4) * R.mult * jitter()); }
  if (slot === 'boots') { stats.def = Math.round((1 + lv * 0.4) * R.mult * jitter()); stats.spd = +(0.25 * (1 + rarity * 0.5)).toFixed(2); }
  if (slot === 'shield') { stats.def = Math.round((2 + lv * 0.7) * R.mult * jitter()); }
  if (V.spd) stats.spd = (stats.spd || 0) + V.spd;
  const prefix = PREFIX[rarity][Math.floor(Math.random() * 3)];
  return { id: newId('it'), slot, rarity, level: lv, variant: v, name: prefix + V.name, stats };
}

export function itemScore(it) {
  if (!it) return 0;
  const s = it.stats;
  return (s.atk || 0) * 2 + (s.def || 0) * 1.6 + (s.hp || 0) * 0.3 + (s.spd || 0) * 10;
}

export function statText(s) {
  const out = [];
  if (s.atk) out.push('攻擊 +' + s.atk);
  if (s.def) out.push('防禦 +' + s.def);
  if (s.hp) out.push('生命 +' + s.hp);
  if (s.spd) out.push('速度 +' + s.spd);
  return out.join('　');
}

export function newSave() {
  return {
    v: SAVE_VERSION,
    player: { id: newId('p'), name: '勇者', level: 1, xp: 0, hp: 100 },
    equipped: { weapon: null, helmet: null, armor: null, cape: null, boots: null, shield: null },
    inventory: [],
    pets: [],
    activePets: [],
    balls: 5,
    stats: { kills: 0, captures: 0, itemsLooted: 0 },
  };
}
