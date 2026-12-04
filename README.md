# 寵物地城（暫定）

打怪 · 抓寵物 · 刷裝備的 3D 網頁小遊戲（v1，單人）。電腦和手機瀏覽器都能玩。

- 玩法說明在遊戲開始畫面。
- 純靜態網站：`index.html` + `style.css` + `src/` + `assets/`，不需要建置。
- 本機跑：`python3 -m http.server 8000` 然後開 http://localhost:8000
- 測試：`npm i && npx playwright install chromium && node tests/e2e.mjs http://localhost:8000/ local`
- 素材授權見 `CREDITS.md`（全部 CC0）。
