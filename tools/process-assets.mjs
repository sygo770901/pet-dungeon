// 把 KayKit CC0 原始檔精簡成遊戲用的小檔（只留需要的動畫）
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup, resample, quantize } from '@gltf-transform/functions';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const S = '/workspace/pet-dungeon-assets-src/';
const ADV = S + 'KayKit-Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures/';
const SK = S + 'KayKit-Character-Pack-Skeletons-1.0/addons/kaykit_character_pack_skeletons/';
const DG = S + 'KayKit-Dungeon-Remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf/';
const keep = ['Idle', 'Running_A', '1H_Melee_Attack_Chop', '2H_Melee_Attack_Spin', 'Hit_A', 'Death_A', 'Throw', 'Cheer', 'Spellcast_Shoot', 'Unarmed_Melee_Attack_Punch_A'];
async function ch(src, out, keep) {
  const doc = await io.read(src);
  for (const a of doc.getRoot().listAnimations()) if (!keep.includes(a.getName())) { a.listChannels().forEach((c) => c.dispose()); a.listSamplers().forEach((s) => { s.dispose(); }); a.dispose(); }
  await doc.transform(resample(), dedup(), prune(), quantize());
  let n = 0; for (const a of doc.getRoot().listAccessors()) if (a.listParents().every((x) => x.propertyType === 'Root')) { a.dispose(); n++; }
  console.log(out, 'orphans removed', n);
  await io.write('assets/models/' + out, doc);
}
await ch(ADV + 'Characters/gltf/Knight.glb', 'knight.glb', ['Idle', 'Running_A', '1H_Melee_Attack_Chop', '2H_Melee_Attack_Spin', 'Hit_A', 'Death_A', 'Throw', 'Cheer']);
await ch(SK + 'Characters/gltf/Skeleton_Minion.glb', 'skeleton_minion.glb', ['Idle', 'Running_A', '1H_Melee_Attack_Chop', 'Hit_A', 'Death_A']);
await ch(SK + 'Characters/gltf/Skeleton_Mage.glb', 'skeleton_mage.glb', ['Idle', 'Running_A', 'Spellcast_Shoot', 'Hit_A', 'Death_A']);
for (const w of ['axe_1handed', 'dagger', 'staff']) { const d = await io.read(ADV + 'Assets/gltf/' + w + '.gltf'); await io.write('assets/models/' + w + '.glb', d); }
for (const n of ['floor_tile_large', 'wall', 'wall_corner', 'torch_mounted', 'barrel_large', 'chest', 'pillar', 'banner_red', 'crates_stacked', 'column']) {
  const d = await io.read(DG + n + (n === 'chest' ? '.glb' : '.gltf.glb')); await io.write('assets/models/' + n + '.glb', d);
}
