# 寵物地城（暫定）

一款 3D 網頁小遊戲：打怪、抓寵物、刷裝備（v2，單人）。電腦和手機瀏覽器都能玩。

- 線上玩：https://sygo770901.github.io/pet-dungeon/?v=2
- v2 內容：無限樓層，每 3 層有一隻魔王。有 26 種怪物、30 種寵物（都會進化）、54 款裝備、5 套套裝，還有音效、音樂和圖鑑。
- 玩法說明在遊戲開始畫面。
- 純靜態網站：`index.html` + `style.css` + `src/` + `assets/`，不需要建置。
- 本機跑：`python3 -m http.server 8000`，然後開 http://localhost:8000
- 測試：`npm i && npx playwright install chromium && node tests/e2e.mjs http://localhost:8000/ local`
- 全部角色和裝備的並排圖：開 `lineup.html?mode=monsters`（也可以用 `bosses`、`pets&page=0..2`、`sets`、`gear&slot=weapon` 等）。
- 素材授權見 `CREDITS.md`（全部 CC0）。開發交接見 `HANDOFF.md` 和 `notes-v2.md`。
