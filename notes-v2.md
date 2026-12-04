# notes-v2 — 寵物地城 v2

線上：https://sygo770901.github.io/pet-dungeon/?v=2

## 數量
- 怪物：26 種，每種都可以抓成寵物，共有 10 種行為。
- 魔王：4 種，每 3 層出現一次並輪流換人。魔王也可以抓，所以寵物一共有 30 種。
- 寵物能力：13 種。進化等級是 Lv5、Lv10。
- 裝備：54 款（weapon 15、helmet 9、armor 7、cape 7、boots 7、shield 9）。
- 套裝：5 套，每套 6 件，分別有 2、4、6 件效果。
- 詞綴：11 種。稀有度：普通 → 稀有 → 史詩 → 傳說 → 神話（神話是橘色）。
- 地城主題：4 種，房間和走廊都是隨機產生的。

## 怪物（外觀差異：每一種都是不同的模型，不是換顏色）
| 名字 | 從第幾層 | 稀有度 | 行為 | 寵物能力 | 長相 | 進化 |
|---|---|---|---|---|---|---|
| 史萊姆（slime） | 1 | 普通 | splitter | 範圍震擊，打一圈怪 | 綠色果凍圓球，死掉會分裂成兩隻小的（模型 q_greenblob） | Lv5 換模型（q_spikyblob），Lv10 再長角、刺和光環 |
| 蘑菇寶寶（mushnub） | 1 | 稀有 | healer | 每 6 秒幫你回血 | 頂著大紅菇傘的小胖菇，會幫同伴補血（模型 q_mushnub） | Lv5 換模型（q_mushnub_evo），Lv10 再長角、刺和光環 |
| 咕咕鴿（pigeon） | 1 | 普通 | fast | 衝刺撞擊，傷害加倍 | 拍翅膀的灰鴿子，飛很快（模型 q_pigeon） | Lv5 換模型（q_birb），Lv10 再長角、刺和光環 |
| 小骷髏（skeleton） | 1 | 普通 | melee | 近戰撲咬 | 拿短刀的小骷髏兵（模型 skeleton_minion） | Lv5 長角和尖刺，Lv10 再長翅膀、王冠和光環 |
| 咕咕雞（chicken） | 2 | 普通 | charger | 衝刺撞擊，傷害加倍 | 白色胖雞，會先低頭再衝撞（模型 q_chicken） | Lv5 長角和尖刺，Lv10 再長翅膀、王冠和光環 |
| 骷髏法師（skelmage） | 2 | 稀有 | ranged | 遠程射擊 | 戴尖帽的骷髏，丟紫色魔彈（模型 skeleton_mage） | Lv5 長角和尖刺，Lv10 再長翅膀、王冠和光環 |
| 盔甲蜂（armabee） | 2 | 稀有 | fast | 攻擊讓怪中毒 | 穿甲殼的胖蜜蜂，會俯衝螫人（模型 q_armabee） | Lv5 換模型（q_armabee_evo），Lv10 再長角、刺和光環 |
| 仙人掌怪（cactoro） | 3 | 稀有 | ringshot | 範圍震擊，打一圈怪 | 帶刺的仙人掌，一次往四周射 8 根刺（模型 q_cactoro） | Lv5 換模型（q_cactoro_big），Lv10 再長角、刺和光環 |
| 骷髏戰士（skelwarrior） | 3 | 稀有 | tank | 嘲諷：怪物優先打牠，皮很厚 | 戴頭盔、披斗篷的重裝骷髏（模型 skeleton_warrior） | Lv5 長角和尖刺，Lv10 再長翅膀、王冠和光環 |
| 泡泡魚（glub） | 3 | 稀有 | slower | 攻擊讓怪變慢 | 漂浮的胖魚，吐泡泡讓你變慢（模型 q_glub） | Lv5 換模型（q_glub_evo），Lv10 再長角、刺和光環 |
| 小石魔（goleling） | 4 | 史詩 | tank | 每 8 秒給你一層護盾 | 浮在空中的石頭小魔像（模型 q_goleling） | Lv5 換模型（q_goleling_evo），Lv10 再長角、刺和光環 |
| 幽靈（ghost） | 4 | 史詩 | phaser | 常常暴擊 | 半透明白幽靈，會隱身躲攻擊（模型 q_ghost） | Lv5 換模型（q_ghost_skull），Lv10 再長角、刺和光環 |
| 河豚炸彈（puffer） | 4 | 稀有 | exploder | 自爆炸一圈，然後 5 秒後復活 | 圓滾滾的河豚，衝過來自爆（模型 q_fish） | Lv5 換模型（q_fish_big），Lv10 再長角、刺和光環 |
| 小忍者（ninja） | 5 | 史詩 | assassin | 常常暴擊 | 蒙面黑衣忍者，會瞬間閃到你身邊（模型 q_ninja） | Lv5 換模型（q_ninja_big），Lv10 再長角、刺和光環 |
| 小巫師（wizard） | 5 | 史詩 | summoner | 召喚小幫手一起打 | 戴巫師帽的圓球，會召喚史萊姆（模型 q_wizard） | Lv5 長角和尖刺，Lv10 再長翅膀、王冠和光環 |
| 骷髏盜賊（skelrogue） | 5 | 稀有 | fast | 衝刺撞擊，傷害加倍 | 戴兜帽、披破斗篷的骷髏，跑很快（模型 skeleton_rogue） | Lv5 長角和尖刺，Lv10 再長翅膀、王冠和光環 |
| 小獸人（orc） | 6 | 史詩 | charger | 近戰撲咬 | 綠皮獠牙小獸人，會衝撞（模型 q_orc） | 換 2 次模型（q_orc_big → q_orc_skull） |
| 飛天章魚（squidle） | 6 | 史詩 | ranged | 攻擊讓怪變慢 | 有觸手的飛行章魚，噴墨汁（模型 q_squidle） | Lv5 長角和尖刺，Lv10 再長翅膀、王冠和光環 |
| 旋風精（hywirl） | 6 | 史詩 | spinner | 範圍震擊，打一圈怪 | 捲成龍捲風的風精靈，會轉圈打一整圈（模型 q_hywirl） | Lv5 長角和尖刺，Lv10 再長翅膀、王冠和光環 |
| 雪怪寶寶（yeti） | 7 | 史詩 | tank | 嘲諷：怪物優先打牠，皮很厚 | 白毛大腳雪怪（模型 q_yeti） | Lv5 換模型（q_yeti_big），Lv10 再長角、刺和光環 |
| 外星人（alien） | 7 | 傳說 | sniper | 遠程射擊 | 大眼睛綠色外星人，會蓄力射雷射（模型 q_alien） | Lv5 換模型（q_alien_big），Lv10 再長角、刺和光環 |
| 羊駝王子（alpaking） | 8 | 傳說 | charger | 讓怪物掉更多寶物 | 戴小皇冠的羊駝，用頭撞人（模型 q_alpaking） | Lv5 換模型（q_alpaking_evo），Lv10 再長角、刺和光環 |
| 小飛龍（dragonling） | 8 | 傳說 | ranged | 遠程射擊 | 紅色小龍，噴火球（模型 q_dragon） | Lv5 換模型（q_dragon_evo），Lv10 再長角、刺和光環 |
| 部落祭司（tribal） | 9 | 傳說 | summoner | 召喚小幫手一起打 | 戴大面具的部落祭司，召喚小鴿子（模型 q_tribal） | Lv5 換模型（q_tribal_big），Lv10 再長角、刺和光環 |
| 小惡魔（demon） | 9 | 傳說 | ringshot | 範圍震擊，打一圈怪 | 長翅膀的紅色小惡魔，一圈火球（模型 q_demon_fly） | Lv5 換模型（q_demon_big），Lv10 再長角、刺和光環 |
| 跳跳蛙（frog） | 10 | 傳說 | leaper | 範圍震擊，打一圈怪 | 大嘴青蛙，跳起來砸地（模型 q_frog） | Lv5 長角和尖刺，Lv10 再長翅膀、王冠和光環 |

## 魔王
| 名字 | 招式 | 長相 |
|---|---|---|
| 蘑菇大王（mushking） | slam、summon、ring | 戴王冠的巨大蘑菇國王（模型 q_mushroomking） |
| 骸骨國王（skelking） | charge、spin、slam | 巨大骷髏戰士，戴金冠、拿巨劍、披紅披風（模型 skeleton_warrior） |
| 炎龍（dragon） | meteor、charge、ring | 有大翅膀和角的成年飛龍（模型 q_dragon_evo） |
| 藍焰魔王（bluedemon） | ring、meteor、charge、slam | 藍色大角惡魔（模型 q_bluedemon） |

## 裝備（每款都有自己的形狀）
- **weapon**：騎士長劍（模型 sword_1handed）、雙手大劍（模型 sword_2handed）、單手戰斧（模型 axe_1handed）、狂戰巨斧（模型 axe_2handed）、盜賊匕首（模型 dagger）、大法師法杖（模型 staff）、星光魔杖（模型 wand）、輕弩（模型 crossbow_1handed）、重型連弩（模型 crossbow_2handed）、骸骨彎刀（模型 skeleton_blade）、骸骨戰斧（模型 skeleton_axe）、亡靈骨杖（模型 skeleton_staff）、巨岩戰鎚（程式做的 hammer）、龍牙長槍（程式做的 spear）、精靈長弓（程式做的 bow）
- **helmet**：騎士頭盔（knight 的 Knight_Helmet）、狂戰士毛帽（barbarian 的 Barbarian_Hat）、巫師尖帽（mage 的 Mage_Hat）、骸骨戰盔（skeleton_warrior 的 Skeleton_Warrior_Helmet）、暗影兜帽（skeleton_rogue 的 Skeleton_Rogue_Hood）、巫妖法冠（skeleton_mage 的 Skeleton_Mage_Hat）、遊俠頭巾（換成 rogue_hooded 的頭）、黃金王冠（程式做的 crown）、牛角戰盔（knight 的 Knight_Helmet＋程式做的 horns）
- **armor**：騎士板甲（換成 knight 的身體＋程式做的 pauldrons）、狂戰士獸皮（換成 barbarian 的身體）、法師長袍（換成 mage 的身體）、遊俠皮衣（換成 rogue 的身體）、骸骨胸甲（換成 skeleton_warrior 的身體）、暗影輕甲（換成 skeleton_rogue 的身體＋程式做的 spikes）、水晶戰甲（換成 knight 的身體＋程式做的 crystals）
- **cape**：騎士披風（knight 的 Knight_Cape）、狼皮斗篷（barbarian 的 Barbarian_Cape）、星辰長披風（mage 的 Mage_Cape）、遊俠短斗篷（rogue 的 Rogue_Cape）、破爛亡靈披風（skeleton_rogue 的 Skeleton_Rogue_Cape）、天使之翼（程式做的 angelwings）、惡魔之翼（程式做的 demonwings）
- **boots**：騎士鐵靴（換成 knight 的腿＋程式做的 ironboots）、毛皮長靴（換成 barbarian 的腿＋程式做的 furboots）、法師軟鞋（換成 mage 的腿）、遊俠綁腿（換成 rogue 的腿）、骸骨腿甲（換成 skeleton_warrior 的腿）、赫密士飛靴（換成 knight 的腿＋程式做的 wingboots）、烈焰戰靴（換成 barbarian 的腿＋程式做的 flameboots）
- **shield**：木製圓盾（模型 shield_round）、蠻族圓盾（模型 shield_round_barbarian）、方形塔盾（模型 shield_square）、尖刺盾（模型 shield_spikes）、聖徽盾（模型 shield_badge）、骸骨巨盾（模型 skeleton_shield_large_a）、骸骨小圓盾（模型 skeleton_shield_small_a）、咒文魔法書（模型 spellbook_open）、煙霧彈袋（模型 smokebomb）

## 套裝（全身造型）
- **聖騎士**（paladin）：雙手大劍、騎士頭盔、騎士板甲、騎士披風、騎士鐵靴、聖徽盾。效果：2 件 防禦 +8；4 件 生命 +20%；6 件 每打倒一隻怪回 5% 血
- **狂戰士**（berserker）：狂戰巨斧、狂戰士毛帽、狂戰士獸皮、狼皮斗篷、毛皮長靴、蠻族圓盾。效果：2 件 攻擊 +12%；4 件 攻擊速度 +25%；6 件 吸血 8%
- **大法師**（archmage）：大法師法杖、巫師尖帽、法師長袍、星辰長披風、法師軟鞋、咒文魔法書。效果：2 件 技能冷卻 -20%；4 件 攻擊 +20%；6 件 技能傷害 ×2
- **暗影刺客**（shadow）：盜賊匕首、遊俠頭巾、遊俠皮衣、遊俠短斗篷、遊俠綁腿、煙霧彈袋。效果：2 件 暴擊率 +10%；4 件 移動速度 +0.6；6 件 暴擊傷害 +100%
- **骸骨王**（boneking）：骸骨戰斧、骸骨戰盔、骸骨胸甲、破爛亡靈披風、骸骨腿甲、骸骨巨盾。效果：2 件 寵物傷害 +30%；4 件 捕捉率 +10%；6 件 寵物傷害再 +70%

## 規則重點
- 傳送門：打倒 6+樓層數（最多 16）隻怪就會打開。魔王層要打倒魔王才會開。
- 越深越難：怪物等級約是 1.5×樓層，數值倍率是 1+0.28×(樓層−1)，也會解鎖新的怪。
- 捕捉（比 v1 難）：怪物要在 25% 血以下才能抓。成功率在 25% 血時是 15%，越接近 0 血越高，最高約 68%。魔王只有 3%～12%。
- 魔王：出招前有紅圈或紅線警示，血量低於 40% 會狂暴。打倒必掉金色或橘色的套裝裝備，再加一件史詩以上的裝備和 3 個捕捉罐。
- 聲音：全部用 WebAudio 合成，包括打擊、技能、捕捉、撿東西、升級、樓梯、一般音樂和魔王音樂。第一次點擊之後才會開聲音，右上「⚙️ 設定」裡可以靜音，靜音設定會記住。
- 畫質：ACES tone mapping，加上半球光和背光。手機預設省電畫質（沒有陰影、解析度 1x），可以用 `?lowgfx=0` 或 `?lowgfx=1` 強制指定。
- 舊存檔：v1 的存檔會自動轉成 v2，存檔壞掉就開新檔。

## 測試和截圖
- `node tests/e2e.mjs <網址> <標籤> [basic,floors,boss,sound,variety,look,save,phone]`
- `node tests/lineup.mjs <網址>` 會輸出 `shots/v2-lineup-{monsters,bosses,pets-1,pets-2,pets-3,gear-sets,gear-weapon,gear-helmet,gear-armor,gear-cape,gear-boots,gear-shield}.png`。
- `shots/v2-lineup-gear.png` 是把 7 張裝備圖拼成一張。
- `node tests/lowgfx.mjs <網址>` 會輸出 `shots/v2-lowgfx-desktop.png` 和 `shots/v2-lowgfx-desktop-hq.png`。
- 也可以直接打開 `lineup.html?mode=monsters`（還有 `bosses`、`pets&page=0..2`、`sets`、`gear&slot=weapon|helmet|armor|cape|boots|shield`）。

## 沒有用到的模型檔
這些檔案在 assets/models 裡，但目前沒有用到，保留給之後用：q_bunny、q_cat、q_dino、q_dog、q_monkroose、q_pigeon_blob、quiver、column、chest_gold 等。
