// 寵物地城 v2 — 遊戲資料與規則
// 存檔是純 JSON，每個玩家／物品／寵物都有 id，之後要加連線可以直接同步

export const SAVE_KEY = 'petDungeon.save.v2';
export const OLD_SAVE_KEY = 'petDungeon.save.v1';
export const SAVE_VERSION = 2;

export const RARITIES = [
  { key: 'common', name: '普通', color: '#e8e8e8', hex: 0xe8e8e8, mult: 1.0, affixes: 0, glow: 0 },
  { key: 'rare', name: '稀有', color: '#5aa2ff', hex: 0x5aa2ff, mult: 1.5, affixes: 1, glow: 0.15 },
  { key: 'epic', name: '史詩', color: '#c07bff', hex: 0xc07bff, mult: 2.2, affixes: 2, glow: 0.3 },
  { key: 'legend', name: '傳說', color: '#ffc43d', hex: 0xffc43d, mult: 3.1, affixes: 3, glow: 0.5 },
  { key: 'mythic', name: '神話', color: '#ff7a1a', hex: 0xff7a1a, mult: 4.2, affixes: 4, glow: 0.8 },
];

export const SLOTS = [
  { key: 'weapon', name: '武器', icon: '⚔️' },
  { key: 'helmet', name: '頭盔', icon: '⛑️' },
  { key: 'armor', name: '鎧甲', icon: '🥋' },
  { key: 'cape', name: '披風', icon: '🧣' },
  { key: 'boots', name: '鞋子', icon: '👢' },
  { key: 'shield', name: '副手', icon: '🛡️' },
];

// 武器類型決定攻擊方式
export const WEAPON_CLASSES = {
  fist: { name: '空手', range: 2.0, cd: 0.7, mult: 0.8, anim: 'Unarmed_Melee_Attack_Punch_A' },
  sword: { name: '劍', range: 2.4, cd: 0.7, mult: 1.0, anim: '1H_Melee_Attack_Chop' },
  heavy: { name: '重武器', range: 2.8, cd: 1.0, mult: 1.55, anim: '2H_Melee_Attack_Chop', cleave: 1.6 },
  dagger: { name: '匕首', range: 2.1, cd: 0.42, mult: 0.7, anim: '1H_Melee_Attack_Stab', crit: 0.15 },
  spear: { name: '長槍', range: 3.4, cd: 0.8, mult: 1.1, anim: '1H_Melee_Attack_Stab', pierce: true },
  ranged: { name: '弓弩', range: 7.5, cd: 0.85, mult: 0.9, anim: '1H_Ranged_Shoot', proj: 'arrow' },
  magic: { name: '法器', range: 6.5, cd: 0.95, mult: 1.05, anim: 'Spellcast_Shoot', proj: 'orb', splash: 1.4 },
};

// 每件基礎裝備都有自己的外觀（look）：不同模型、不同形狀
export const GEAR_BASES = {
  weapon: [
    { key: 'w_sword', name: '騎士長劍', cls: 'sword', look: { model: 'sword_1handed' } },
    { key: 'w_greatsword', name: '雙手大劍', cls: 'heavy', look: { model: 'sword_2handed' } },
    { key: 'w_axe', name: '單手戰斧', cls: 'sword', look: { model: 'axe_1handed' } },
    { key: 'w_greataxe', name: '狂戰巨斧', cls: 'heavy', look: { model: 'axe_2handed' } },
    { key: 'w_dagger', name: '盜賊匕首', cls: 'dagger', look: { model: 'dagger' } },
    { key: 'w_staff', name: '大法師法杖', cls: 'magic', look: { model: 'staff' } },
    { key: 'w_wand', name: '星光魔杖', cls: 'magic', look: { model: 'wand' } },
    { key: 'w_crossbow', name: '輕弩', cls: 'ranged', look: { model: 'crossbow_1handed' } },
    { key: 'w_heavycrossbow', name: '重型連弩', cls: 'ranged', look: { model: 'crossbow_2handed' } },
    { key: 'w_boneblade', name: '骸骨彎刀', cls: 'sword', look: { model: 'skeleton_blade' } },
    { key: 'w_boneaxe', name: '骸骨戰斧', cls: 'heavy', look: { model: 'skeleton_axe' } },
    { key: 'w_bonestaff', name: '亡靈骨杖', cls: 'magic', look: { model: 'skeleton_staff' } },
    { key: 'w_hammer', name: '巨岩戰鎚', cls: 'heavy', look: { proc: 'hammer' } },
    { key: 'w_spear', name: '龍牙長槍', cls: 'spear', look: { proc: 'spear' } },
    { key: 'w_bow', name: '精靈長弓', cls: 'ranged', look: { proc: 'bow' } },
  ],
  helmet: [
    { key: 'h_knight', name: '騎士頭盔', look: { node: ['knight', 'Knight_Helmet'] } },
    { key: 'h_barbarian', name: '狂戰士毛帽', look: { node: ['barbarian', 'Barbarian_Hat'] } },
    { key: 'h_mage', name: '巫師尖帽', look: { node: ['mage', 'Mage_Hat'] } },
    { key: 'h_bonehelm', name: '骸骨戰盔', look: { node: ['skeleton_warrior', 'Skeleton_Warrior_Helmet'] } },
    { key: 'h_shadowhood', name: '暗影兜帽', look: { node: ['skeleton_rogue', 'Skeleton_Rogue_Hood'] } },
    { key: 'h_lichhat', name: '巫妖法冠', look: { node: ['skeleton_mage', 'Skeleton_Mage_Hat'] } },
    { key: 'h_hood', name: '遊俠頭巾', look: { head: ['rogue_hooded', 'Rogue_Head_Hooded'] } },
    { key: 'h_crown', name: '黃金王冠', look: { proc: 'crown' } },
    { key: 'h_horned', name: '牛角戰盔', look: { node: ['knight', 'Knight_Helmet'], proc: 'horns' } },
  ],
  armor: [
    { key: 'a_plate', name: '騎士板甲', look: { body: 'knight', proc: 'pauldrons' } },
    { key: 'a_fur', name: '狂戰士獸皮', look: { body: 'barbarian' } },
    { key: 'a_robe', name: '法師長袍', look: { body: 'mage' } },
    { key: 'a_leather', name: '遊俠皮衣', look: { body: 'rogue' } },
    { key: 'a_bone', name: '骸骨胸甲', look: { body: 'skeleton_warrior' } },
    { key: 'a_shadow', name: '暗影輕甲', look: { body: 'skeleton_rogue', proc: 'spikes' } },
    { key: 'a_crystal', name: '水晶戰甲', look: { body: 'knight', proc: 'crystals' } },
  ],
  cape: [
    { key: 'c_knight', name: '騎士披風', look: { node: ['knight', 'Knight_Cape'] } },
    { key: 'c_fur', name: '狼皮斗篷', look: { node: ['barbarian', 'Barbarian_Cape'] } },
    { key: 'c_mage', name: '星辰長披風', look: { node: ['mage', 'Mage_Cape'] } },
    { key: 'c_rogue', name: '遊俠短斗篷', look: { node: ['rogue', 'Rogue_Cape'] } },
    { key: 'c_tattered', name: '破爛亡靈披風', look: { node: ['skeleton_rogue', 'Skeleton_Rogue_Cape'] } },
    { key: 'c_angel', name: '天使之翼', look: { proc: 'angelwings' } },
    { key: 'c_demon', name: '惡魔之翼', look: { proc: 'demonwings' } },
  ],
  boots: [
    { key: 'b_knight', name: '騎士鐵靴', look: { legs: 'knight', proc: 'ironboots' } },
    { key: 'b_fur', name: '毛皮長靴', look: { legs: 'barbarian', proc: 'furboots' } },
    { key: 'b_mage', name: '法師軟鞋', look: { legs: 'mage' } },
    { key: 'b_rogue', name: '遊俠綁腿', look: { legs: 'rogue' } },
    { key: 'b_bone', name: '骸骨腿甲', look: { legs: 'skeleton_warrior' } },
    { key: 'b_winged', name: '赫密士飛靴', look: { legs: 'knight', proc: 'wingboots' } },
    { key: 'b_flame', name: '烈焰戰靴', look: { legs: 'barbarian', proc: 'flameboots' } },
  ],
  shield: [
    { key: 's_round', name: '木製圓盾', look: { model: 'shield_round' } },
    { key: 's_barbarian', name: '蠻族圓盾', look: { model: 'shield_round_barbarian' } },
    { key: 's_square', name: '方形塔盾', look: { model: 'shield_square' } },
    { key: 's_spikes', name: '尖刺盾', look: { model: 'shield_spikes' } },
    { key: 's_badge', name: '聖徽盾', look: { model: 'shield_badge' } },
    { key: 's_bonelarge', name: '骸骨巨盾', look: { model: 'skeleton_shield_large_a' } },
    { key: 's_bonesmall', name: '骸骨小圓盾', look: { model: 'skeleton_shield_small_a' } },
    { key: 's_book', name: '咒文魔法書', look: { model: 'spellbook_open' } },
    { key: 's_bomb', name: '煙霧彈袋', look: { model: 'smokebomb' } },
  ],
};

// 套裝：同一套湊越多件，加成越多；整身穿起來有一致的造型
export const SETS = {
  paladin: { name: '聖騎士', color: '#ffe680', pieces: { weapon: 'w_greatsword', helmet: 'h_knight', armor: 'a_plate', cape: 'c_knight', boots: 'b_knight', shield: 's_badge' },
    bonus: { 2: { def: 8, text: '防禦 +8' }, 4: { hpPct: 0.2, text: '生命 +20%' }, 6: { healOnKill: 0.05, text: '每打倒一隻怪回 5% 血' } } },
  berserker: { name: '狂戰士', color: '#ff9a5a', pieces: { weapon: 'w_greataxe', helmet: 'h_barbarian', armor: 'a_fur', cape: 'c_fur', boots: 'b_fur', shield: 's_barbarian' },
    bonus: { 2: { atkPct: 0.12, text: '攻擊 +12%' }, 4: { atkSpd: 0.25, text: '攻擊速度 +25%' }, 6: { lifesteal: 0.08, text: '吸血 8%' } } },
  archmage: { name: '大法師', color: '#9fd0ff', pieces: { weapon: 'w_staff', helmet: 'h_mage', armor: 'a_robe', cape: 'c_mage', boots: 'b_mage', shield: 's_book' },
    bonus: { 2: { skillCdr: 0.2, text: '技能冷卻 -20%' }, 4: { atkPct: 0.2, text: '攻擊 +20%' }, 6: { skillDmg: 1.0, text: '技能傷害 ×2' } } },
  shadow: { name: '暗影刺客', color: '#b48cff', pieces: { weapon: 'w_dagger', helmet: 'h_hood', armor: 'a_leather', cape: 'c_rogue', boots: 'b_rogue', shield: 's_bomb' },
    bonus: { 2: { crit: 0.1, text: '暴擊率 +10%' }, 4: { spd: 0.6, text: '移動速度 +0.6' }, 6: { critDmg: 1.0, text: '暴擊傷害 +100%' } } },
  boneking: { name: '骸骨王', color: '#d8f0c0', pieces: { weapon: 'w_boneaxe', helmet: 'h_bonehelm', armor: 'a_bone', cape: 'c_tattered', boots: 'b_bone', shield: 's_bonelarge' },
    bonus: { 2: { petDmg: 0.3, text: '寵物傷害 +30%' }, 4: { captureBonus: 0.1, text: '捕捉率 +10%' }, 6: { petDmg: 0.7, text: '寵物傷害再 +70%' } } },
};

export const AFFIXES = [
  { key: 'atk', name: '攻擊', roll: (lv) => Math.round(2 + lv * 0.8), fmt: (v) => `攻擊 +${v}` },
  { key: 'def', name: '防禦', roll: (lv) => Math.round(1 + lv * 0.5), fmt: (v) => `防禦 +${v}` },
  { key: 'hp', name: '生命', roll: (lv) => Math.round(8 + lv * 3), fmt: (v) => `生命 +${v}` },
  { key: 'crit', name: '暴擊', roll: () => +(0.03 + Math.random() * 0.05).toFixed(2), fmt: (v) => `暴擊率 +${Math.round(v * 100)}%` },
  { key: 'lifesteal', name: '吸血', roll: () => +(0.02 + Math.random() * 0.03).toFixed(2), fmt: (v) => `吸血 ${Math.round(v * 100)}%` },
  { key: 'spd', name: '移速', roll: () => +(0.2 + Math.random() * 0.3).toFixed(2), fmt: (v) => `移動速度 +${v}` },
  { key: 'atkSpd', name: '攻速', roll: () => +(0.05 + Math.random() * 0.08).toFixed(2), fmt: (v) => `攻擊速度 +${Math.round(v * 100)}%` },
  { key: 'skillCdr', name: '冷卻', roll: () => +(0.05 + Math.random() * 0.07).toFixed(2), fmt: (v) => `技能冷卻 -${Math.round(v * 100)}%` },
  { key: 'petDmg', name: '寵物', roll: () => +(0.08 + Math.random() * 0.12).toFixed(2), fmt: (v) => `寵物傷害 +${Math.round(v * 100)}%` },
  { key: 'captureBonus', name: '捕捉', roll: () => +(0.02 + Math.random() * 0.03).toFixed(2), fmt: (v) => `捕捉率 +${Math.round(v * 100)}%` },
  { key: 'magicFind', name: '尋寶', roll: () => +(0.05 + Math.random() * 0.1).toFixed(2), fmt: (v) => `掉寶率 +${Math.round(v * 100)}%` },
];

// ---------- 怪物 ----------
// fam：kk = KayKit 人形（共用騎士動畫）、qb = Quaternius 圓滾滾、qg = Quaternius 大隻、qf = Quaternius 飛行
// role 決定怪物行為；pet 決定當寵物時的特殊能力
export const SPECIES = {
  slime: { name: '史萊姆', fam: 'qb', model: 'q_greenblob', evo: ['q_spikyblob'], h: 1.3, role: 'splitter', floor: 1, hp: 32, atk: 4, speed: 2.6, xp: 8, pet: 'aoe', rarity: 0, look: '綠色果凍圓球，死掉會分裂成兩隻小的' },
  mushnub: { name: '蘑菇寶寶', fam: 'qb', model: 'q_mushnub', evo: ['q_mushnub_evo'], h: 1.5, role: 'healer', floor: 1, hp: 38, atk: 3, speed: 2.2, xp: 9, pet: 'heal', rarity: 1, look: '頂著大紅菇傘的小胖菇，會幫同伴補血' },
  pigeon: { name: '咕咕鴿', fam: 'qf', model: 'q_pigeon', evo: ['q_birb'], evoFam: ['qg'], h: 1.2, role: 'fast', floor: 1, hp: 24, atk: 4, speed: 4.4, xp: 8, pet: 'dash', rarity: 0, fly: true, look: '拍翅膀的灰鴿子，飛很快' },
  skeleton: { name: '小骷髏', fam: 'kk', model: 'skeleton_minion', h: 2.0, role: 'melee', floor: 1, hp: 50, atk: 7, speed: 3.0, xp: 12, pet: 'melee', rarity: 0, look: '拿短刀的小骷髏兵' },
  chicken: { name: '咕咕雞', fam: 'qb', model: 'q_chicken', h: 1.3, role: 'charger', floor: 2, hp: 34, atk: 8, speed: 3.2, xp: 11, pet: 'dash', rarity: 0, look: '白色胖雞，會先低頭再衝撞' },
  skelmage: { name: '骷髏法師', fam: 'kk', model: 'skeleton_mage', h: 2.0, role: 'ranged', floor: 2, hp: 40, atk: 9, speed: 2.4, xp: 15, pet: 'ranged', rarity: 1, look: '戴尖帽的骷髏，丟紫色魔彈' },
  armabee: { name: '盔甲蜂', fam: 'qf', model: 'q_armabee', evo: ['q_armabee_evo'], h: 1.3, role: 'fast', floor: 2, hp: 30, atk: 7, speed: 4.8, xp: 12, pet: 'poison', rarity: 1, fly: true, look: '穿甲殼的胖蜜蜂，會俯衝螫人' },
  cactoro: { name: '仙人掌怪', fam: 'qb', model: 'q_cactoro', evo: ['q_cactoro_big'], evoFam: ['qg'], h: 1.7, role: 'ringshot', floor: 3, hp: 52, atk: 7, speed: 1.6, xp: 16, pet: 'aoe', rarity: 1, look: '帶刺的仙人掌，一次往四周射 8 根刺' },
  skelwarrior: { name: '骷髏戰士', fam: 'kk', model: 'skeleton_warrior', h: 2.2, role: 'tank', floor: 3, hp: 110, atk: 9, def: 4, speed: 2.2, xp: 22, pet: 'taunt', rarity: 1, look: '戴頭盔、披斗篷的重裝骷髏' },
  glub: { name: '泡泡魚', fam: 'qf', model: 'q_glub', evo: ['q_glub_evo'], h: 1.4, role: 'slower', floor: 3, hp: 36, atk: 6, speed: 2.4, xp: 15, pet: 'slow', rarity: 1, fly: true, look: '漂浮的胖魚，吐泡泡讓你變慢' },
  goleling: { name: '小石魔', fam: 'qf', model: 'q_goleling', evo: ['q_goleling_evo'], h: 1.4, role: 'tank', floor: 4, hp: 130, atk: 10, def: 5, speed: 1.8, xp: 24, pet: 'shield', rarity: 2, fly: true, look: '浮在空中的石頭小魔像' },
  ghost: { name: '幽靈', fam: 'qf', model: 'q_ghost', evo: ['q_ghost_skull'], h: 1.8, role: 'phaser', floor: 4, hp: 48, atk: 9, speed: 3.0, xp: 20, pet: 'crit', rarity: 2, fly: true, look: '半透明白幽靈，會隱身躲攻擊' },
  puffer: { name: '河豚炸彈', fam: 'qb', model: 'q_fish', evo: ['q_fish_big'], evoFam: ['qg'], h: 1.4, role: 'exploder', floor: 4, hp: 30, atk: 22, speed: 3.6, xp: 14, pet: 'explode', rarity: 1, look: '圓滾滾的河豚，衝過來自爆' },
  ninja: { name: '小忍者', fam: 'qb', model: 'q_ninja', evo: ['q_ninja_big'], evoFam: ['qg'], h: 1.6, role: 'assassin', floor: 5, hp: 44, atk: 12, speed: 4.2, xp: 22, pet: 'crit', rarity: 2, look: '蒙面黑衣忍者，會瞬間閃到你身邊' },
  wizard: { name: '小巫師', fam: 'qb', model: 'q_wizard', h: 1.6, role: 'summoner', floor: 5, hp: 50, atk: 7, speed: 2.0, xp: 24, pet: 'summon', rarity: 2, look: '戴巫師帽的圓球，會召喚史萊姆' },
  skelrogue: { name: '骷髏盜賊', fam: 'kk', model: 'skeleton_rogue', h: 2.0, role: 'fast', floor: 5, hp: 46, atk: 10, speed: 4.4, xp: 20, pet: 'dash', rarity: 1, look: '戴兜帽、披破斗篷的骷髏，跑很快' },
  orc: { name: '小獸人', fam: 'qb', model: 'q_orc', evo: ['q_orc_big', 'q_orc_skull'], evoFam: ['qg', 'qg'], h: 1.6, role: 'charger', floor: 6, hp: 90, atk: 14, speed: 2.8, xp: 28, pet: 'melee', rarity: 2, look: '綠皮獠牙小獸人，會衝撞' },
  squidle: { name: '飛天章魚', fam: 'qf', model: 'q_squidle', h: 1.5, role: 'ranged', floor: 6, hp: 50, atk: 11, speed: 2.4, xp: 24, pet: 'slow', rarity: 2, fly: true, look: '有觸手的飛行章魚，噴墨汁' },
  hywirl: { name: '旋風精', fam: 'qf', model: 'q_hywirl', h: 1.8, role: 'spinner', floor: 6, hp: 70, atk: 12, speed: 2.8, xp: 26, pet: 'aoe', rarity: 2, fly: true, look: '捲成龍捲風的風精靈，會轉圈打一整圈' },
  yeti: { name: '雪怪寶寶', fam: 'qb', model: 'q_yeti', evo: ['q_yeti_big'], evoFam: ['qg'], h: 1.7, role: 'tank', floor: 7, hp: 160, atk: 14, def: 6, speed: 2.0, xp: 32, pet: 'taunt', rarity: 2, look: '白毛大腳雪怪' },
  alien: { name: '外星人', fam: 'qb', model: 'q_alien', evo: ['q_alien_big'], evoFam: ['qg'], h: 1.6, role: 'sniper', floor: 7, hp: 56, atk: 18, speed: 2.4, xp: 30, pet: 'ranged', rarity: 3, look: '大眼睛綠色外星人，會蓄力射雷射' },
  alpaking: { name: '羊駝王子', fam: 'qf', model: 'q_alpaking', evo: ['q_alpaking_evo'], h: 1.6, role: 'charger', floor: 8, hp: 110, atk: 16, speed: 3.0, xp: 34, pet: 'loot', rarity: 3, fly: true, look: '戴小皇冠的羊駝，用頭撞人' },
  dragonling: { name: '小飛龍', fam: 'qf', model: 'q_dragon', evo: ['q_dragon_evo'], h: 1.5, role: 'ranged', floor: 8, hp: 80, atk: 16, speed: 2.8, xp: 34, pet: 'ranged', rarity: 3, fly: true, look: '紅色小龍，噴火球' },
  tribal: { name: '部落祭司', fam: 'qf', model: 'q_tribal', evo: ['q_tribal_big'], evoFam: ['qg'], h: 2.0, role: 'summoner', floor: 9, hp: 90, atk: 12, speed: 2.2, xp: 36, pet: 'summon', rarity: 3, fly: true, look: '戴大面具的部落祭司，召喚小鴿子' },
  demon: { name: '小惡魔', fam: 'qf', model: 'q_demon_fly', evo: ['q_demon_big'], evoFam: ['qg'], h: 1.5, role: 'ringshot', floor: 9, hp: 85, atk: 15, speed: 3.0, xp: 36, pet: 'aoe', rarity: 3, fly: true, look: '長翅膀的紅色小惡魔，一圈火球' },
  frog: { name: '跳跳蛙', fam: 'qg', model: 'q_frog', h: 1.9, role: 'leaper', floor: 10, hp: 120, atk: 18, speed: 2.6, xp: 40, pet: 'aoe', rarity: 3, look: '大嘴青蛙，跳起來砸地' },
};

// 魔王：每 3 層一隻，輪流出現
export const BOSSES = {
  mushking: { name: '蘑菇大王', fam: 'qg', model: 'q_mushroomking', h: 4.6, hp: 900, atk: 18, speed: 2.0, xp: 300, attacks: ['slam', 'summon', 'ring'], summon: 'mushnub', pet: 'heal', look: '戴王冠的巨大蘑菇國王' },
  skelking: { name: '骸骨國王', fam: 'kk', model: 'skeleton_warrior', h: 4.8, hp: 1100, atk: 22, speed: 2.4, xp: 340, attacks: ['charge', 'spin', 'slam'], parts: ['crown', 'bigsword', 'cape'], pet: 'taunt', look: '巨大骷髏戰士，戴金冠、拿巨劍、披紅披風' },
  dragon: { name: '炎龍', fam: 'qf', model: 'q_dragon_evo', h: 4.2, hp: 1000, atk: 24, speed: 2.6, xp: 380, attacks: ['meteor', 'charge', 'ring'], pet: 'ranged', fly: true, look: '有大翅膀和角的成年飛龍' },
  bluedemon: { name: '藍焰魔王', fam: 'qg', model: 'q_bluedemon', h: 4.4, hp: 1200, atk: 26, speed: 2.4, xp: 420, attacks: ['ring', 'meteor', 'charge', 'slam'], pet: 'crit', look: '藍色大角惡魔' },
};
export const BOSS_ORDER = ['mushking', 'skelking', 'dragon', 'bluedemon'];
export function bossForFloor(floor) { return floor % 3 === 0 ? BOSS_ORDER[(floor / 3 - 1) % BOSS_ORDER.length] : null; }

export const PET_ABILITIES = {
  melee: '近戰撲咬',
  ranged: '遠程射擊',
  heal: '每 6 秒幫你回血',
  aoe: '範圍震擊，打一圈怪',
  dash: '衝刺撞擊，傷害加倍',
  poison: '攻擊讓怪中毒',
  slow: '攻擊讓怪變慢',
  taunt: '嘲諷：怪物優先打牠，皮很厚',
  shield: '每 8 秒給你一層護盾',
  crit: '常常暴擊',
  explode: '自爆炸一圈，然後 5 秒後復活',
  summon: '召喚小幫手一起打',
  loot: '讓怪物掉更多寶物',
};

export const EVO_LEVELS = [5, 10]; // 5 級第一次進化、10 級第二次進化
export function evoStage(level) { return level >= EVO_LEVELS[1] ? 2 : level >= EVO_LEVELS[0] ? 1 : 0; }

export const CAPTURE_HP_FRAC = 0.25;
export const DIZZY_SECONDS = 3.2;
// v2 比 v1 難抓：25% 血 → 15%，接近 0 → 70%；魔王 3%～12%
export function captureChance(hpFrac, isBoss = false, bonus = 0) {
  if (hpFrac > CAPTURE_HP_FRAC) return 0;
  const t = 1 - hpFrac / CAPTURE_HP_FRAC;
  const c = isBoss ? 0.03 + t * 0.09 : Math.min(0.7, 0.15 + t * 0.55);
  return Math.min(isBoss ? 0.2 : 0.85, c + bonus);
}

export function floorScale(floor) { return 1 + (floor - 1) * 0.28; }
export function monsterLevel(floor) { return Math.max(1, Math.round(floor * 1.5)); }
export function killQuota(floor) { return 6 + Math.min(10, floor); }

export function xpToNext(level) { return Math.round(30 + level * level * 12); }
export function heroBaseStats(level) { return { maxHp: 100 + (level - 1) * 16, atk: 10 + (level - 1) * 2.6, def: 1 + (level - 1) * 0.7, speed: 5.2 }; }
export function petStats(type, level, isBoss = false) {
  const s = isBoss ? BOSSES[type] : SPECIES[type];
  const g = 1 + (level - 1) * 0.2;
  const k = isBoss ? 0.12 : 1;
  return { maxHp: Math.round(s.hp * 1.5 * g * k + (isBoss ? 60 * g : 0)), atk: s.atk * 1.2 * g * (isBoss ? 0.5 : 1), def: (s.def || 0) + level * 0.3 };
}

let uid = 0;
export function newId(prefix) { uid = (uid + 1) % 1e6; return prefix + '_' + Date.now().toString(36) + '_' + uid.toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

export function rollRarity(floor = 1, bonus = 0, rand = Math.random) {
  const r = rand() / (1 + bonus);
  const f = Math.min(0.06, floor * 0.004);
  if (r < 0.006 + f * 0.3) return 4;
  if (r < 0.04 + f) return 3;
  if (r < 0.15 + f) return 2;
  if (r < 0.42) return 1;
  return 0;
}

export function baseOf(it) { return GEAR_BASES[it.slot].find((b) => b.key === it.base) || GEAR_BASES[it.slot][0]; }

export function makeItem(slot, rarity, level, baseKey, setKey) {
  const bases = GEAR_BASES[slot];
  const base = (baseKey && bases.find((b) => b.key === baseKey)) || bases[Math.floor(Math.random() * bases.length)];
  const R = RARITIES[rarity];
  const lv = Math.max(1, level);
  const j = () => 0.85 + Math.random() * 0.3;
  const stats = {};
  const cls = slot === 'weapon' ? WEAPON_CLASSES[base.cls] : null;
  if (slot === 'weapon') stats.atk = Math.round((4 + lv * 1.7) * R.mult * cls.mult * j());
  if (slot === 'helmet') { stats.def = Math.round((1 + lv * 0.5) * R.mult * j()); stats.hp = Math.round((6 + lv * 2) * R.mult * j()); }
  if (slot === 'armor') { stats.def = Math.round((2 + lv * 0.8) * R.mult * j()); stats.hp = Math.round((10 + lv * 3) * R.mult * j()); }
  if (slot === 'cape') { stats.hp = Math.round((8 + lv * 2) * R.mult * j()); stats.atk = Math.round((1 + lv * 0.4) * R.mult * j()); }
  if (slot === 'boots') { stats.def = Math.round((1 + lv * 0.4) * R.mult * j()); stats.spd = +(0.2 * (1 + rarity * 0.4)).toFixed(2); }
  if (slot === 'shield') { stats.def = Math.round((2 + lv * 0.7) * R.mult * j()); stats.hp = Math.round((4 + lv) * R.mult * j()); }
  const affixes = [];
  const pool = [...AFFIXES];
  for (let i = 0; i < R.affixes; i++) { const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; affixes.push({ key: a.key, v: a.roll(lv) }); }
  const PRE = [['破舊', '普通', '結實'], ['閃亮', '精良', '疾風'], ['紫晶', '暗影', '奧術'], ['龍王', '天使', '傳說'], ['神話', '創世', '星辰']];
  const set = setKey && SETS[setKey] ? setKey : null;
  const name = set ? `${SETS[set].name}的${base.name}` : `${PRE[rarity][Math.floor(Math.random() * 3)]}${base.name}`;
  return { id: newId('it'), slot, base: base.key, rarity, level: lv, name, stats, affixes, set };
}

// 隨機一件套裝（只在史詩以上）
export function makeSetItem(rarity, level, setKey, slot) {
  const keys = Object.keys(SETS);
  const sk = setKey || keys[Math.floor(Math.random() * keys.length)];
  const sl = slot || SLOTS[Math.floor(Math.random() * SLOTS.length)].key;
  return makeItem(sl, rarity, level, SETS[sk].pieces[sl], sk);
}

export function itemScore(it) {
  if (!it) return 0;
  const s = it.stats;
  let v = (s.atk || 0) * 2 + (s.def || 0) * 1.6 + (s.hp || 0) * 0.3 + (s.spd || 0) * 10;
  for (const a of it.affixes || []) v += ({ atk: 2, def: 1.6, hp: 0.3 }[a.key] || 0) * a.v + (['atk', 'def', 'hp'].includes(a.key) ? 0 : 6 + a.v * 40);
  if (it.set) v *= 1.08;
  return v;
}

export function statText(s) {
  const out = [];
  if (s.atk) out.push('攻擊 +' + s.atk);
  if (s.def) out.push('防禦 +' + s.def);
  if (s.hp) out.push('生命 +' + s.hp);
  if (s.spd) out.push('速度 +' + s.spd);
  return out.join('　');
}
export function affixText(it) { return (it.affixes || []).map((a) => AFFIXES.find((x) => x.key === a.key)?.fmt(a.v)).filter(Boolean); }

export function newSave() {
  return {
    v: SAVE_VERSION,
    player: { id: newId('p'), name: '勇者', level: 1, xp: 0, hp: 100 },
    equipped: { weapon: null, helmet: null, armor: null, cape: null, boots: null, shield: null },
    inventory: [],
    pets: [],
    activePets: [],
    balls: 5,
    floor: 1,
    bestFloor: 1,
    codex: {}, // key -> { seen: true, caught: n }
    settings: { muted: false, lowgfx: null },
    stats: { kills: 0, captures: 0, itemsLooted: 0, bossKills: 0 },
  };
}

// v1 存檔 → v2（舊的 variant 編號對應到新的基礎裝備）
const V1_MAP = {
  weapon: ['w_sword', 'w_axe', 'w_dagger', 'w_greatsword'],
  helmet: ['h_knight', 'h_knight', 'h_horned'],
  armor: ['a_leather', 'a_bone', 'a_plate'],
  cape: ['c_rogue', 'c_knight'],
  boots: ['b_rogue', 'b_knight'],
  shield: ['s_round', 's_square', 's_badge', 's_spikes'],
};
const V1_PET = { slime: 'slime', minion: 'skeleton', mage: 'skelmage' };
export function migrateV1(old) {
  const s = newSave();
  try {
    if (old.player) { s.player.level = old.player.level || 1; s.player.xp = old.player.xp || 0; s.player.id = old.player.id || s.player.id; }
    const conv = (it) => {
      if (!it || !GEAR_BASES[it.slot]) return null;
      const base = V1_MAP[it.slot][it.variant] || GEAR_BASES[it.slot][0].key;
      return { id: it.id || newId('it'), slot: it.slot, base, rarity: Math.min(4, it.rarity || 0), level: it.level || 1, name: it.name || baseOf({ slot: it.slot, base }).name, stats: it.stats || {}, affixes: [], set: null };
    };
    for (const k of Object.keys(s.equipped)) s.equipped[k] = conv(old.equipped?.[k]);
    s.inventory = (old.inventory || []).map(conv).filter(Boolean);
    s.pets = (old.pets || []).filter((p) => V1_PET[p.type]).map((p) => ({ id: p.id, type: V1_PET[p.type], name: p.name, level: p.level || 1, xp: p.xp || 0, caughtAt: p.caughtAt || Date.now() }));
    s.activePets = (old.activePets || []).filter((id) => s.pets.some((p) => p.id === id)).slice(0, 2);
    s.balls = Math.max(3, old.balls || 0);
    s.stats = { ...s.stats, ...(old.stats || {}) };
    for (const p of s.pets) s.codex[p.type] = { seen: true, caught: (s.codex[p.type]?.caught || 0) + 1 };
    s.migratedFrom = 1;
  } catch (e) { return newSave(); }
  return s;
}
