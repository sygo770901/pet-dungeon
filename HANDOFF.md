# HANDOFF — 寵物地城（暫定） v2

這是一款完全獨立的新遊戲，跟 room-base（BOSS大逃殺）、prop-hunt（躲貓貓變身）沒有共用任何程式或素材。

- 線上玩：https://sygo770901.github.io/pet-dungeon/?v=2
- Repo：https://github.com/sygo770901/pet-dungeon（public，main 分支，GitHub Pages 從 main 的 `/` 發佈）
- 本機資料夾：`/workspace/pet-dungeon`
- 原始素材包（沒放進 repo）：`/workspace/pet-dungeon-assets-src`（KayKit ×3、Quaternius Ultimate Monsters）
- v2 的詳細說明（數量、每一種的外觀差異、怎麼測）：`notes-v2.md`

## 架構（純靜態，不用建置）
- `index.html`：所有 UI 的 DOM 和 importmap。包括開始畫面、HUD（樓層、目標、魔王血條）、背包、寵物、圖鑑和設定面板。Three.js 固定用 **r160**（jsDelivr）。
- `style.css`：UI 樣式。`@media (max-width:500px)` 是手機版。
- `src/data.js`：資料和規則。
  - 26 種怪物（SPECIES）、4 隻魔王（BOSSES）。
  - 54 款裝備（GEAR_BASES）、5 套套裝（SETS）、11 種詞綴（AFFIXES）、5 種稀有度。
  - 捕捉率、經驗、樓層難度、存檔格式，以及 v1 存檔轉換（migrateV1）。
- `src/models.js`：載入模型、複製模型、動畫。
  - `makeCreature(key,{stage,boss})`：怪物和寵物。進化時會換模型，或加上角、翅膀、王冠和光環。
  - `makeHero()` 和 `applyGear()`：裝備外觀。頭、身體和腿換成其他角色的網格；武器和盾掛在手骨上；翅膀和王冠是程式做的。
- `src/dungeon.js`：每層隨機產生房間和走廊，用 InstancedMesh 畫，共 4 種主題輪流。
- `src/audio.js`：WebAudio 合成的音效、一般音樂和魔王音樂（第一次點擊之後才開聲音）。
- `src/main.js`：遊戲本體。
  - 場景、樓層流程、怪物 AI（10 種行為）、魔王招式、寵物 AI（13 種能力）。
  - 戰鬥、掉寶、輸入（鍵盤＋觸控搖桿）、UI、存檔，以及測試鉤子 `window.__pd`（`?test=1` 才會開）。
- `lineup.html`：開發用的並排展示頁，用來檢查「每一種都長得不一樣」。
- `assets/models/*.glb`：用 `tools/process-assets.mjs` 精簡出來的，共 16 MB。

## 重要設計
- **樓層**：
  - 打倒 `killQuota(n)` 隻怪（6+n，最多 16）就會打開傳送門。魔王層要打倒魔王才會開。
  - 越深越難：怪物等級 ≈ 1.5×樓層，數值倍率 1+0.28×(樓層−1)，而且會解鎖新的怪物種類。
  - 存檔會記住目前樓層和最深樓層，死掉會回到這一層的起點。
- **魔王**：
  - 第 3、6、9…層出現，依序是蘑菇大王 → 骸骨國王 → 炎龍 → 藍焰魔王，然後重新輪一次。
  - 每隻有 3 招，出招前會先出現紅圈或紅線警示：砸地、一圈彈幕、旋轉、衝鋒、隕石、召喚。血量低於 40% 會狂暴，出招更快。
  - 打倒必掉一件金色以上的套裝裝備（傳說／神話），外加一件史詩以上的裝備和 3 個捕捉罐。
  - 也可以抓，但機率很低（3%～12%）。
- **捕捉（比 v1 難）**：
  - 怪物要在 25% 血以下才能抓。成功率在 25% 血時是 15%，接近 0 血時約 68%。
  - 魔王是 3%～12%。骸骨王套裝 4 件效果和「捕捉」詞綴可以加成。
  - 失敗的話怪物會掙脫並醒過來。
- **頭暈**：每隻怪第一次被打到 25% 血以下時會頭暈幾秒，自動攻擊會跳過頭暈的怪，讓玩家有時間按 E 抓。
- **寵物**：最多帶 2 隻。Lv5 和 Lv10 會進化，外觀真的會變（換模型，或長出新的部件），能力也會變強。
- **自動穿最強**：用 `itemScore` 比較，套裝裝備的分數 ×1.08。
- **畫質**：
  - ACES tone mapping，加上半球光、主光和跟著主角的藍色背光。
  - 手機（觸控裝置）預設是省電畫質：沒有陰影、解析度 1x。可以在「⚙️ 設定」切換，也可以加 `?lowgfx=1` 或 `?lowgfx=0` 強制指定。
- **存檔**：
  - localStorage `petDungeon.save.v2`。如果沒有 v2 存檔，會讀 v1 的 `petDungeon.save.v1` 並轉換（舊裝備和寵物保留）。
  - 存檔壞掉會直接開新檔，不會當掉。
- **注意**：
  - GLTFLoader 會把節點名稱裡的 `.` 拿掉，找骨頭要用 `THREE.PropertyBinding.sanitizeNodeName`。
  - 貼圖用一般的 `TextureLoader`，因為無頭瀏覽器裡 ImageBitmap 會隨機掉貼圖。
  - 用 `Object.assign(obj, {position})` 會當掉（position 是唯讀的），要用 `position.set()`。

## 測試
- 先安裝：`npm i && npx playwright install chromium`
- 本機伺服器：`python3 -m http.server 47123 --bind 127.0.0.1`
- v2 完整測試：`node tests/e2e.mjs http://127.0.0.1:47123/ v2-local`
  - 可以只跑某幾段，第 3 個參數用：`basic,floors,boss,sound,variety,look,save,phone`
  - 結果寫到 `tests/results-<標籤>.json`，截圖存到 `shots/<標籤>-*.png`。
- 線上：`node tests/e2e.mjs "https://sygo770901.github.io/pet-dungeon/?v=2" v2-live`
- 並排圖：`node tests/lineup.mjs http://127.0.0.1:47123/` → `shots/v2-lineup-*.png`
- 省電畫質截圖：`node tests/lowgfx.mjs http://127.0.0.1:47123/`
- 快速開機檢查：`node tests/smoke.mjs <網址>`
- `tests/e2e-v1.mjs` 是 v1 的舊測試，用的是 v1 的怪物名稱和測試 API，v2 已經不適用，留著當紀錄。
- 截圖放在 `shots/`，不進 git。

## 發佈
- 改完 commit，再 `git push`（一般 push，不要 force）。Pages 大約 1 分鐘會更新。
- 有改 js 或 css 時，把 `index.html` 和各個 import 裡的 `?v=2` 一起加 1，避免手機吃到舊快取。
- push 時用一次性的 credential helper 帶 `GITHUB_PAGES_TOKEN`，token 不會存進 git 設定，也不要印出來。
