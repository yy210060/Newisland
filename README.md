# 東吳人權島｜台灣人權探索圖冊

原創 Three.js 互動圖冊。以東吳校園為主島，透過自然海岸、步橋和海岸鐵路探索十個人權議題。依 TempEDU 的製作順序逐階段驗收。 [製作流程](https://tempedu.io/policy-island-threejs-ai/) · [原站功能參考](https://human-rights-island.pages.dev/)

## 本機完整預覽

使用 Node.js 22 或更新版本。

```sh
npm ci
npm run preview:local
```

開啟終端機顯示的 4173 埠。Wrangler 會以本機 D1 儲存居民認領、毛孩、公開留言與帳本。開發時可分別執行 `npm run db:local`、`npm run api:dev`，再以另一個終端機執行 `npm run dev`，前端會把 `/api/` 代理到本機 Worker。

居民為新建的 30 位普通居民，初始餘額 120 島幣。開啟網站後開始以伺服器時間推進，完成工作後才入帳，重試沿用同一個事件識別碼。認領狀態使用瀏覽器的憑證，公開資料可由不同訪客讀取。氣象連線失敗時會保留最近資料或顯示不可用，日夜可手動控制。

## 驗收

```sh
npm test
npm run build
node scripts/check-phase.mjs 5
node scripts/check-journeys.mjs
```

瀏覽器腳本使用 Playwright 和 Chromium。可用 `CHROMIUM_EXECUTABLE` 指定瀏覽器，或用 `ATLAS_QA_URL` 指到預覽。跨訪客寫入測試 `scripts/check-shared.mjs` 會寫入測試留言，應指定獨立的 D1 測試環境，其預設位址是埠 4181。第一個到第五個階段的瀏覽器測試截圖、最後版全景和單島畫面存於 `artifacts/`。

## Cloudflare

正式網站發布到 Cloudflare Pages，使用專案的 `pages.dev` 網址。Pages 與定期維護服務共用 D1 資料庫 `newisland` 及 R2 素材桶 `newisland-promo`。部署設定分別在 `deploy/pages/wrangler.jsonc` 與根目錄 `wrangler.jsonc`。

執行 `npm run deploy:cloudflare` 可建置網頁與 API、套用 D1 遷移並發布到 Pages 的正式分支 `main`。居民活動與素材清理的定期維護服務可用 `npm run deploy:cron` 更新。

議題、事件、人物與公共設施的資料來源附在內容旁，純文字頁位於 `/text.html`。3D 場景、版面、程式和普通居民資料均為本專案新作。

## 想法廣場與宣傳看板

想法廣場的每則貼文有獨立回覆串。資料以附加的 D1 遷移建立，保留既有主貼文、認領與帳本。

宣傳素材放在獨立的 `PROMO_MEDIA` 儲存桶。島上看板顯示設定的圖像或影片，介面輪播條顯示宣傳圖。Cloudflare 正式站第一次使用 `admin` 帳號和專用密碼登入會授權該瀏覽器一年，之後可使用 `admin` 當登入密碼。專用密碼使用 32 個隨機位元組編成 Base64URL，Cloudflare 僅保留 SHA-256 十六進位摘要於 `PROMO_PAGES_ACCESS_HASH` secret。登入限於 `PROMO_PAGES_HOST` 設定的正式網域。更換 secret 會撤銷既有瀏覽器授權及登入。訪客可用發文時的瀏覽器刪除自己在此站新增的留言及回覆。

本機媒體測試以 Wrangler 的獨立 D1、R2 和測試登入資料進行，建置及截圖報告位於 `artifacts/revision/`。

## 設施改版與驗收

1. 先保存桌機和手機的原始畫面，盤點入口、路線和居民活動。
2. 重做親水沙岸與兩條入水路線。搬移想法廣場和看板，海岸線保留穿山隧道和九站時刻。
3. 以臺灣的真實建築為 11 座議題島的地標及公共設施建模。可從設施資訊、議題頁及純文字頁查閱原型，車站原型列於停靠站清單。
4. 100% 全景可點居民，名牌在靠近時顯示。宣傳素材需要擁有者身分及素材帳密，登入有效期限八小時。
5. 在設施卡選「去現場看看」或「觀看室內」觀察自主服務。101 商場會進店、挑選、排隊和結帳。公共安全島可看到警員處理失物和消防車模擬出勤。兩者使用群島模擬時間。

預設素材帳號為 `admin`。在 Sites 執行期使用 `PROMO_ADMIN_PASSWORD_HASH` 存放預設密碼的 PBKDF2-SHA256 雜湊。格式為 16 位元組隨機鹽值的十六進位、冒號、100,000 次迭代後的 32 位元組十六進位雜湊。可用 `PROMO_ADMIN_USERNAME` 設定其他帳號。只有測試用的本機 Worker 可用 `PROMO_LOCAL_AUTH=1` 接收模擬擁有者資訊。

`node scripts/check-rebuild.mjs <階段>` 驗證改版畫面，`scripts/check-promo.mjs` 則驗證錯誤密碼、登入、登出及海報短片工作流程。使用獨立測試資料庫與素材桶執行。

## 設施島與夜景

遷徙共融候機室在遷徙共融島左側，飛機往返潮港海外島。想法廣場由學程後方的黃色小鴨船接駁。醫療與共融、教育與運動、休閒、公共安全、商業與工作及住宅各有自己的島嶼。外島步橋的電梯和橋面同時供 3D 模型與居民路網使用，橋面從環線上方通過。切換夜晚時，建築窗戶、室內剖面、跑道、月台和步橋會亮燈。

潮港航班依共享時鐘輪流安排普通居民。居民在海陶工坊依可用島幣結帳，回家後才會公開陳列紀念品。D1 遷移 `0006_overseas_souvenirs.sql` 延用既有居民、認領、帳本和討論。

使用 `npm run build` 後，以 `node scripts/check-renewal.mjs <階段>` 執行桌面與手機的分階段驗收，輸出至 `artifacts/island-renewal`。階段 1 檢查全景及海灘，階段 2 檢查建物材質，階段 3 檢查人物、事件和橋梁，階段 4 檢查接駁與紀念品，階段 5 檢查夜景。

### 城市鋪面、外海航行與名冊

城市步道由居民路網繪出。各島的路線依建物輪廓繞行，街燈和街道家具使用相同路線檢查淨空。日夜依台北時間與氣象資料更新，天氣同步停用時可手動切換。外海郵輪與貨輪依畫面活動時間通過。減少動態模式暫停裝飾性移動。

「島民與設施」的人權島嶼分類列出十一座主題島。人物照片的來源和授權顯示於詳情及純文字版。居民換裝使用既有認領欄位，未儲存的預覽留在表單內。宣傳看板在空清單時顯示內建導覽圖，已有上架素材時使用既有播放清單。

建置後以 `node scripts/check-city-atlas.mjs 3`、`4`、`5` 驗收介面、動態場景及手機版。截圖輸出到 `artifacts/atlas-v7`。
