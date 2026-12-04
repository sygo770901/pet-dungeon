# 素材來源與授權

遊戲裡的 3D 素材全部免費，而且都是 **CC0 1.0（公眾領域）**：可以商用，不需要署名，也不是 NC/ND 授權。我們還是把作者寫出來表示感謝。
v2 沒有用到 CC-BY 素材，所以不需要額外標示署名。

| 素材包 | 作者 | 授權 | 來源 | 用在哪 |
|---|---|---|---|---|
| KayKit Character Pack: Adventurers 1.0 | Kay Lousberg | CC0 1.0 | https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 | 主角（Knight）、Barbarian／Mage／Rogue 的頭、身體和腿（換成頭盔、鎧甲、鞋子）、劍、斧頭、匕首、法杖、魔杖、弩、盾、法術書、煙霧彈 |
| KayKit Character Pack: Skeletons 1.0 | Kay Lousberg | CC0 1.0 | https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0 | 小骷髏、骷髏法師、骷髏戰士、骷髏盜賊、骸骨國王（魔王），骸骨武器、骸骨盾和骸骨套裝 |
| KayKit Dungeon Remastered 1.0 | Kay Lousberg | CC0 1.0 | https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0 | 4 種地城主題的地板、牆、拱門、柱子、火把、木桶、箱子、旗幟、寶箱和樓梯 |
| Ultimate Monsters Pack | Quaternius | CC0 1.0 | https://quaternius.com/packs/ultimatemonsters.html（從頁面上的官方 Google Drive 連結下載） | 22 種怪物和牠們的進化型，還有蘑菇大王、炎龍、藍焰魔王 3 隻魔王（共 42 個模型，檔名開頭是 `q_`） |

- 原始授權檔放在 `assets/licenses/`：
  - `KayKit-Adventurers-LICENSE.txt`
  - `KayKit-Skeletons-LICENSE.txt`
  - `KayKit-Dungeon-Remastered-LICENSE.txt`
  - `Quaternius-UltimateMonsters-License.txt`
- Quaternius 授權檔的標頭寫的是「Ultimate Platformer Pack」。這是作者共用的授權範本，檔案本身就在 Ultimate Monsters 的壓縮檔裡，授權是 CC0 1.0。
- 模型是用 `tools/process-assets.mjs`（gltf-transform）從原檔精簡出來的：只留需要的動畫，然後量化。原始素材包沒有放進 repo，放在本機的 `/workspace/pet-dungeon-assets-src`。
- 有看過 poly.pizza、OpenGameArt、Sketchfab 和 Kenney，但這一版沒有用到它們的素材。
- **音效和音樂**：全部用瀏覽器的 WebAudio 現場合成（`src/audio.js`），沒有用外部音檔，不需要授權。
- 這些都是程式畫的簡單形狀：史萊姆分裂體、肩甲、靴子裝飾、角、翅膀、王冠、光環、掉寶寶石、捕捉罐、傳送門、警示圈和特效。
- 函式庫：Three.js r160（MIT），由 jsDelivr CDN 載入。
