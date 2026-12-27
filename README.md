# haley-portfolio

這是靜態作品集的測試專案。正式內容放在 `public/`，目前不使用資料庫。

## 本機預覽

用瀏覽器開啟 `public/index.html`。

## Cloudflare Pages 設定

- 來源：GitHub 儲存庫的 `main` 分支
- Framework preset：None
- Build command：留空
- Build output directory：`public`

## 上傳前

先用 `git status --short` 和 `git diff --cached` 檢查檔案與內容。把 `.env`、API 金鑰、密碼與任何私密素材留在 `public/` 之外，也不要將它們寫進 HTML 或 JavaScript。`public/.assetsignore` 是額外的排除清單，部署時仍要檢查 `public/` 裡只有可以公開的檔案。
