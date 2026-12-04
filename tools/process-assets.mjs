// 把 KayKit CC0 原始檔精簡成遊戲用的小檔
// 只有 knight.glb 保留動畫；所有 KayKit 角色骨架一樣，動畫可共用
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, quantize } from '@gltf-transform/functions';
import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const S = '/workspace/pet-dungeon-assets-src/';
const ADV = S + 'KayKit-Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures/';
const SK = S + 'KayKit-Character-Pack-Skeletons-1.0/addons/kaykit_character_pack_skeletons/';
const DG = S + 'KayKit-Dungeon-Remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf/';
const OUT = 'assets/models/';
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
async function ch(src, out, keep) {
  const doc = await io.read(src);
  for (const a of doc.getRoot().listAnimations()) if (!keep.includes(a.getName())) { a.listChannels().forEach((c) => c.dispose()); a.listSamplers().forEach((s) => s.dispose()); a.dispose(); }
  await doc.transform(resample(), dedup(), prune(), quantize());
  await io.write(OUT + out, doc);
}
const ANIMS = ['Idle', 'Running_A', 'Walking_A', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Stab', '2H_Melee_Attack_Spin', '2H_Melee_Attack_Chop', 'Hit_A', 'Death_A', 'Throw', 'Cheer', 'Spellcast_Shoot', 'Spellcast_Summon', 'Unarmed_Melee_Attack_Punch_A', '1H_Ranged_Shoot', 'Block'];
await ch(ADV + 'Characters/gltf/Knight.glb', 'knight.glb', ANIMS);
for (const n of ['Barbarian', 'Mage', 'Rogue', 'Rogue_Hooded']) await ch(ADV + 'Characters/gltf/' + n + '.glb', n.toLowerCase() + '.glb', []);
// 骷髏用自己的動畫檔留幾個骷髏專屬動作（其餘共用騎士）
await ch(SK + 'Characters/gltf/Skeleton_Minion.glb', 'skeleton_minion.glb', ['Spellcast_Summon', 'Skeletons_Awaken_Standing', 'Walking_D_Skeletons']);
for (const n of ['Skeleton_Warrior', 'Skeleton_Rogue', 'Skeleton_Mage']) await ch(SK + 'Characters/gltf/' + n + '.glb', n.toLowerCase() + '.glb', []);
const conv = async (src, out) => { const d = await io.read(src); await d.transform(dedup(), prune()); await io.write(OUT + out + '.glb', d); };
for (const w of ['sword_1handed', 'sword_2handed', 'axe_1handed', 'axe_2handed', 'dagger', 'staff', 'wand', 'crossbow_1handed', 'crossbow_2handed', 'shield_round', 'shield_round_barbarian', 'shield_square', 'shield_spikes', 'shield_badge', 'spellbook_open', 'quiver', 'smokebomb']) await conv(ADV + 'Assets/gltf/' + w + '.gltf', w);
for (const w of ['Skeleton_Blade', 'Skeleton_Axe', 'Skeleton_Staff', 'Skeleton_Crossbow', 'Skeleton_Shield_Large_A', 'Skeleton_Shield_Large_B', 'Skeleton_Shield_Small_A', 'Skeleton_Shield_Small_B']) await conv(SK + 'Assets/gltf/' + w + '.gltf', w.toLowerCase());
const DUN = ['floor_tile_large', 'floor_tile_large_rocks', 'floor_dirt_large', 'floor_dirt_large_rocky', 'floor_wood_large', 'floor_wood_large_dark', 'floor_tile_big_grate', 'floor_tile_big_spikes', 'wall', 'wall_cracked', 'wall_broken', 'wall_arched', 'wall_pillar', 'wall_window_closed', 'wall_shelves', 'wall_half', 'torch_mounted', 'barrel_large', 'barrel_small_stack', 'crates_stacked', 'box_stacked', 'chest', 'chest_gold', 'pillar', 'pillar_decorated', 'column', 'banner_red', 'banner_blue', 'banner_green', 'banner_patternA_yellow', 'banner_triple_red', 'rubble_large', 'rubble_half', 'table_long_decorated_A', 'candle_triple', 'keg_decorated', 'shelf_small_candles', 'coin_stack_large', 'stairs', 'trunk_large_A', 'sword_shield_gold', 'bed_decorated', 'bottle_A_green'];
for (const n of DUN) { const f = fs.existsSync(DG + n + '.gltf.glb') ? DG + n + '.gltf.glb' : DG + n + '.glb'; await conv(f, n); }
console.log('done', fs.readdirSync(OUT).length);

// ---- Quaternius Ultimate Monsters（CC0）----
const Q = S + 'quaternius-ultimate-monsters/';
const QM = {
  'Blob/GreenBlob': 'q_greenblob', 'Blob/GreenSpikyBlob': 'q_spikyblob', 'Blob/Mushnub': 'q_mushnub', 'Blob/Mushnub_Evolved': 'q_mushnub_evo',
  'Flying/Pigeon': 'q_pigeon', 'Blob/Pigeon': 'q_pigeon_blob', 'Blob/Chicken': 'q_chicken', 'Big/Birb': 'q_birb',
  'Flying/Armabee': 'q_armabee', 'Flying/Armabee_Evolved': 'q_armabee_evo',
  'Blob/Cactoro': 'q_cactoro', 'Big/Cactoro': 'q_cactoro_big', 'Flying/Glub': 'q_glub', 'Flying/Glub_Evolved': 'q_glub_evo',
  'Flying/Goleling': 'q_goleling', 'Flying/Goleling_Evolved': 'q_goleling_evo', 'Flying/Ghost': 'q_ghost', 'Flying/Ghost_Skull': 'q_ghost_skull',
  'Blob/Fish': 'q_fish', 'Big/Fish': 'q_fish_big', 'Blob/Ninja': 'q_ninja', 'Big/Ninja': 'q_ninja_big', 'Blob/Wizard': 'q_wizard',
  'Blob/Orc': 'q_orc', 'Big/Orc': 'q_orc_big', 'Big/Orc_Skull': 'q_orc_skull', 'Flying/Squidle': 'q_squidle', 'Flying/Hywirl': 'q_hywirl',
  'Blob/Yeti': 'q_yeti', 'Big/Yeti': 'q_yeti_big', 'Blob/Alien': 'q_alien', 'Big/Alien': 'q_alien_big',
  'Flying/Alpaking': 'q_alpaking', 'Flying/Alpaking_Evolved': 'q_alpaking_evo', 'Flying/Dragon': 'q_dragon', 'Flying/Dragon_Evolved': 'q_dragon_evo',
  'Flying/Demon': 'q_demon_fly', 'Big/Demon': 'q_demon_big', 'Flying/Tribal': 'q_tribal', 'Big/Tribal': 'q_tribal_big',
  'Blob/Cat': 'q_cat', 'Blob/Dog': 'q_dog', 'Big/Frog': 'q_frog', 'Big/Bunny': 'q_bunny', 'Big/Monkroose': 'q_monkroose', 'Big/Dino': 'q_dino',
  'Big/MushroomKing': 'q_mushroomking', 'Big/BlueDemon': 'q_bluedemon',
};
const QANIM = ['Idle', 'Walk', 'Run', 'Punch', 'Weapon', 'HitReact', 'HitRecieve', 'Death', 'Bite_Front', 'Jump', 'Flying_Idle', 'Fast_Flying', 'Headbutt', 'Dance', 'Wave'];
for (const [src, out] of Object.entries(QM)) {
  const doc = await io.read(Q + src + '.gltf');
  for (const a of doc.getRoot().listAnimations()) {
    const nm = a.getName().replace(/^.*\|/, ''); a.setName(nm);
    if (!QANIM.includes(nm)) { a.listChannels().forEach((c) => c.dispose()); a.listSamplers().forEach((s) => s.dispose()); a.dispose(); }
  }
  await doc.transform(resample(), dedup(), prune(), quantize());
  await io.write(OUT + out + '.glb', doc);
}
console.log('quaternius done', Object.keys(QM).length);
