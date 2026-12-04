# HANDOFF — 寵物地城（暫定） v1

完全獨立的新遊戲。跟 room-base（BOSS大逃殺）、prop-hunt（躲貓貓變身）沒有任何共用程式或素材。

- 線上玩：https://sygo770901.github.io/pet-dungeon/?v=1
- Repo：https://github.com/sygo770901/pet-dungeon（public，main 分支，GitHub Pages 從 main 的 `/` 發佈）
- 本機資料夾：`/workspace/pet-dungeon`
- KayKit 原始素材包（沒有放進 repo）：`/workspace/pet-dungeon-assets-src`

## 架構（純靜態，不用建置）
- `index.html`：所有 UI 的 DOM（開始畫面、HUD、背包、寵物面板）＋ importmap，Three.js 固定 **r160**（jsDelivr CDN）。
- `style.css`：UI；`@media (max-width:500px)` 是手機版排版。
- `src/data.js`：資料與規則（稀有度、6 個部位與款式、3 種怪、捕捉成功率、經驗曲線、掉寶產生、存檔格式）。
- `src/main.js`：three 場景、地城、主角外觀、怪物 AI、寵物 AI、戰鬥、掉寶、輸入（鍵盤＋觸控搖桿）、UI、存檔、測試鉤子。
- `assets/models/*.glb`：用 `tools/process-assets.mjs` 從 KayKit 原檔精簡出來的（只留需要的動畫、量化），全部 1.8 MB。
- `assets/licenses/`：三個 KayKit 包的 CC0 授權原檔。

## 重要設計
- **頭暈機制**：怪物第一次被打到 ≤25% 血會「頭暈」3.5 秒（冒星星、不動不打人），主角和寵物的自動攻擊會跳過頭暈的怪 → 玩家有時間按 E。技能（旋風斬）會打頭暈的怪，可以故意打死。
- **捕捉成功率**：`captureChance(hp比例)`，25% 血 → 25%，接近 0 → 85%。失敗會「掙脫」並醒來。
- **外觀**：Knight 模型自帶頭盔/披風/劍/4 種盾 → 依裝備顯示並依稀有度上色＋發光；斧頭、匕首掛在右手；肩甲、靴子、羽飾、角是程式加的形狀掛在骨頭上。沒穿鎧甲／鞋子時身體和腿是布衣色。
  - 注意：GLTFLoader 會把節點名稱裡的 `.` 拿掉（`foot.l` → `footl`），找骨頭要用 `THREE.PropertyBinding.sanitizeNodeName`。
- **貼圖載入**：改用一般 `TextureLoader`（不用 ImageBitmap），因為無頭瀏覽器測試時 ImageBitmap 會隨機掉貼圖；一次只載 2 個檔案。
- **存檔**：localStorage `petDungeon.save.v1`，純 JSON，每個玩家/物品/寵物都有 id（之後做連線可以直接同步）。每 4 秒自動存，撿東西/換裝/抓寵/升級時也存。
- **補怪**：場上最多 9 隻，每 3 秒在離主角 10 以外補 1 隻；右上「🔄 重置」一次補滿。

## 測試
- `npm i && npx playwright install chromium`
- 本機：`python3 -m http.server 47123 --bind 127.0.0.1`，然後 `node tests/e2e.mjs http://127.0.0.1:47123/ local`
- 線上：`node tests/e2e.mjs "https://sygo770901.github.io/pet-dungeon/?v=1" live`
- 自然遊玩（不用捷徑）：`node tests/playtest.mjs <網址> <秒數>`
- 截圖輸出到 `shots/`（不進 git）。`?test=1` 才會打開 `window.__pd` 測試鉤子。

## 發佈
- 改完 commit → `git push`（一般 push，不要 force）。Pages 大約 1 分鐘更新。
- 有改 js/css 時，把 `index.html` 和 `src/main.js` 裡的 `?v=1` 一起加 1，避免手機吃舊快取。
- push 時用一次性 credential helper 帶 `GITHUB_PAGES_TOKEN`，token 沒有存進 git 設定。
