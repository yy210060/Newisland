# 東吳人權島｜台灣人權探索圖冊

原創 Three.js 互動圖冊。以東吳校園為主島，透過自然海岸、步橋和海岸鐵路探索十一個人權議題。依 TempEDU 的製作順序逐階段驗收。 [製作流程](https://tempedu.io/policy-island-threejs-ai/) · [原站功能參考](https://human-rights-island.pages.dev/)

## 每週新聞選讀

東吳人權學程和十座議題島各選一則真實新聞，轉型正義島不參與。由編輯手動依主題搜尋報導，逐篇核對全文、原標題、原始刊登日和直接網址。優先選最近一週的台灣事件。可用來源為中央通訊社、公視新聞網、東吳校訊及東吳大學。摘要需自行撰寫，分清倡議、政策、指控及裁判，保護當事人隱私。

將核對後的新稿放在專案外的 JSON 檔。以 `src/news-format.js` 內的主題代碼為鍵，每篇僅填 `title`、`summary`、`publisher`、`published`（YYYY-MM-DD）、`url`。缺稿的主題略過，保留上次選刊週次與原始日期。

```sh
node scripts/prepare-weekly-news.mjs /tmp/verified-news.json
node scripts/check-weekly-news.mjs --links
node --test tests/weekly-issue.test.js
git diff -- content/weekly-news.json
```

自動選稿已停用。手動執行準備腳本時，將建立下一個台灣時間週一的選讀。連線成功仍須核對內文，403 或逾時需複查。確認後只提交 `content/weekly-news.json` 到 main。正式站的 `/api/weekly-news` 從公開資料檔選出已到刊期的報導，週一零時切換，不需重新部署或寫入 D1。連線失敗時保留最近一次成功讀取的版本。停用 JavaScript 時，靜態文字版顯示上次建置的選讀。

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

## 手機畫質與效能驗收

手機地圖工具中的「畫面品質」預設為「自動調節」，既有的手動選擇會保留。自動模式從標準畫質開始，連續兩個觀測區間跟不上目標幀率時，先放慢陰影更新並減少遠景雨絲。持續過載才會把超過一倍的遠景繪圖倍率降低最多 8%，且不低於一倍。連續五個穩定區間後逐級恢復。近景、室內、跟隨、攝影與介面文字保留原解析度，電腦維持原畫質選項。

```sh
npm run build:pages
ATLAS_QA_CLOSE=1 node scripts/check-mobile-performance.mjs mobile desktop
node scripts/check-mobile-performance.mjs lifecycle
node scripts/check-mobile-performance.mjs motion
```

驗收腳本在本機載入建置檔，以固定時刻、測試用 API 回應和 Chromium 軟體繪圖記錄畫面、繪製呼叫、三角形和記憶體。可用 `ATLAS_QA_DIST` 指定另一份建置檔，並用 `ATLAS_QA_ARTIFACTS` 指定輸出目錄，預設為 `artifacts/qa/perf`。設 `ATLAS_QA_FIRST=1` 只記錄首幀提交時間。比較時請依序跑新舊版，避免同時進行其他高負載工作。

`lifecycle` 模擬頁面隱藏與恢復，`motion` 量測動態畫面的繪製間隔。實際幀率、發熱、耗電和系統背景回收仍需在實體手機檢查。

### 開場與重訪

開場插畫會隨建置進度顯示七個步驟，第一幀送出就結束。使用者可以暫停列車或直接開啟純文字版。開啟「減少動態效果」時列車保持靜止。裝置不支援背景執行緒、儲存空間被封鎖或讀取過慢時，地圖會在本機依原精度重新計算。

```sh
ATLAS_QA_SCREENSHOTS=artifacts/qa/intro node scripts/check-island-opening.mjs artifacts/cloudflare-pages
node scripts/check-loading-cache.mjs artifacts/cloudflare-pages mobile
```

第一項檢查中英文、橫直向、放大文字、鍵盤焦點和載入失敗時的替代入口。第二項在本機以同一瀏覽器開啟兩次，依建置檔的 `_headers` 套用快取規則。報告中的 `firstMs` 是從導覽開始至首幀送出的時間，`settled` 統計首幀後再過 1.8 秒的資源。測試使用未壓縮的本機 HTTP 回應，傳輸量不含 API。

建置時依 GLB 與路面 WebP 檔案內容產生網址版本。瀏覽器的 IndexedDB 用 `atlas-surfaces` 一起保留固定接地陰影與地形幾何資料。重用前核對版本、植栽位置和地形參數。地形資料約 11.7 MB，首次畫面送出後才儲存。即時日照、人物與車輛仍會動態投影。

## Cloudflare

正式網站發布到 Cloudflare Pages，使用專案的 `pages.dev` 網址。Pages 與定期維護服務共用 D1 資料庫 `newisland` 及 R2 素材桶 `newisland-promo`。部署設定分別在 `deploy/pages/wrangler.jsonc` 與根目錄 `wrangler.jsonc`。

執行 `npm run deploy:cloudflare` 可建置網頁與 API、套用 D1 遷移並發布到 Pages 的正式分支 `main`。居民活動與素材清理的定期維護服務可用 `npm run deploy:cron` 更新。

居民帳本每五分鐘由定期維護服務在 SQLite Durable Object 結算，使用它自己的免費儲存額度。每位居民的最新狀態存於 `resident_latest`，地圖讀取狀態與共享時鐘，個人帳本才讀取最近 40 筆明細。維護服務首次啟動時會從 D1 分批複製歷史明細和最新狀態，核對筆數後切換。D1 的歷史表保留供核對，正常執行時由 D1 支援留言、認領和素材管理。部署順序是先更新定期維護服務，再發布 Pages。帳本每日預估寫入達 85,000 列時，排程會在 UTC 換日後接續。

議題、事件、人物與公共設施的資料來源附在內容旁，純文字頁位於 `/text.html`。3D 場景、版面、程式和普通居民資料均為本專案新作。

## 想法廣場與宣傳看板

想法廣場的每則貼文有獨立回覆串。資料以附加的 D1 遷移建立，保留既有主貼文、認領與帳本。

宣傳素材放在獨立的 `PROMO_MEDIA` 儲存桶。島上看板顯示設定的圖像或影片，介面輪播條顯示宣傳圖。Cloudflare 正式站第一次使用 `admin` 帳號和專用密碼登入會授權該瀏覽器一年，之後可使用 `admin` 當登入密碼。更換專用密碼時，使用 16 位元組的隨機鹽、100,000 次 PBKDF2-SHA-256 和 32 位元組的輸出，以 `鹽的十六進位字串:輸出的十六進位字串` 格式儲存於 `PROMO_PAGES_ACCESS_HASH` secret，再部署 Pages 正式站。現有 43 字元 Base64URL 專用密碼的 SHA-256 摘要也可使用。登入限於 `PROMO_PAGES_HOST` 設定的正式網域。更換 secret 會撤銷既有瀏覽器授權及登入。訪客可用發文時的瀏覽器刪除自己在此站新增的留言及回覆。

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

## 新年驛傳與直接體驗

2027 年 1 月 1 至 3 日以台灣時間切換。在 3D 地圖按「驛傳」追蹤隊伍、選擇沿途觀賽點或查看日方官方資訊。島上六隊依裝置時鐘與預先設計的分段時間跑動、繞圈和交棒，並未取得真實選手的位置、名次或成績。

| 日期 | 活動 | 起跑 | 首隊預計抵達 |
| --- | --- | --- | --- |
| 1 月 1 日 | 新年驛傳，七棒環線 | 08:15 | 12:50 |
| 1 月 2 日 | 箱根往路，第 1 至 5 棒 | 07:00 | 12:30 |
| 1 月 3 日 | 箱根復路，第 6 至 10 棒 | 07:00 | 12:30 |

箱根島僅在往返兩天載入。賽前可看集結，賽後隊伍留在終點，次日零時自動切換。減少動態效果時，選取隊伍可查看當下位置。活動不寫入居民名冊、帳本或個人紀錄。先執行 `npm run build:pages`，再用 `node scripts/check-island-relay.mjs mobile desktop` 在本機測試跟拍、切換賽日與撤場。

可直接點地圖上的球場、跑道或釣點浮標，或透過「島上活動」選擇體驗。離開後回到先前的地圖視角。


## 管理認領名單

從首頁頁尾或「宣傳素材管理」選「管理認領名單」，沿用管理員登入。可搜尋原名、暱稱及編號，依角色類別或認領狀態篩選。

- 選取已認領角色可修改公開欄位。改選同類別的空缺角色會保留原認領者的瀏覽器權限與同住關係。角色的行程和帳本留在原角色。
- 學程貓屋的領養開關預設關閉。管理員可在名單頂部開放或暫停領養。所有訪客都能從公開貓狗名冊點開她的介紹、跟隨她，既有認領者仍可管理自己的資料。設定獨立儲存在現有 R2，未設定或讀取失敗時拒絕新增、代登和轉入。開放後仍須有空缺才能領養。
- 代為登記會佔用空缺，只有管理員可以維護。若希望由訪客自行管理，請讓本人使用自己的瀏覽器認領。
- 解除認領會移除公開資料與同住關係，不會刪除其他角色的認領。名單有衝突時先重新整理，確認最新內容再操作。
- 新功能沿用 D1 的 claims 表。舊資料在下次儲存時寫入版本代碼。管理清單只在操作時讀取，沒有新增背景輪詢。

執行 `npm run build:pages`，再以 `npx vite preview --outDir artifacts/cloudflare-pages --host 127.0.0.1 --port 4196` 提供本機網頁。另開終端執行 `node scripts/check-claim-admin.mjs`，使用記憶體資料庫測試桌機與手機，不碰正式資料。

## 角色造型室與自由布置房間

- 直接選首頁「加入人權島」或地圖頭像加號，按興趣或隨機挑選，可以先看房與試造型。認領後入口改為「我的居民」。
- 「先試造型」可直接開啟造型室。關閉、按 Esc 或捨棄後回到原本視角，地圖可立即縮放。按「帶回認領單」才會顯示表單，仍須確認認領才會送出。若先填了認領單再試穿，同一分頁重新開啟該居民的認領單可以接續填寫。
- 「島民」→「等待認領」→ 選擇居民 →「認領這位居民」→「從頭設計角色」。可以先看站姿、走路、坐姿，調整穿搭與居家喜好，再把設計帶回認領單。確認認領才會公開。三位使用獨立模型的居民保留原造型。
- 使用原認領瀏覽器從「已認領居民」進入自己的居民頁，選擇「角色造型室」或「自由布置房間」。造型與房間分別儲存。舊認領不會因為查看或試穿而改版。
- 選擇整套配置或從空房間開始。在家具目錄搜尋物品。點選家具後可拖曳、用方向鍵移動，或在「擺放」分頁調整。選取桌子後再加入小物，會優先嘗試放上桌面。每間最多 48 件。門口、通道、牆面和桌面都會檢查。可在「材質」套用已換上的家居選物配色與對應擺飾。
- 「走進房間」支援點地板或方向鍵移動，亦可從選單挑家具並按動作鍵。已儲存的新房間可供訪客參觀。離開房間時不會帶走或儲存訪客操作。舊版房間仍能透過「查看房間」觀看。

### 資料與驗收

`/api/studio` 沿用現有認領權限。只有認領者可更新自己的 `style` 或 `home`，儲存時必須符合讀取時的版本。這兩欄隨認領解除而清除。房間的家具清單只在需要時取得，公開名冊不包含配置明細。無需變更資料表。

使用 Node 22 以上版本執行 `node --test tests/resident-studio.test.js tests/look-*.test.js tests/suite-*.test.js tests/furnishings.test.js`。建置 `npm run build:pages` 後，執行 `node scripts/check-room-studio.mjs mobile desktop` 可用 Chromium 和本機暫存資料庫走過完整認領、編輯和參觀流程。調整家具模型後執行 `node scripts/furniture-atlas.mjs` 重畫卡片圖集。


## 模型美術檢查

執行 `node scripts/audit-models.mjs` 產生 `artifacts/model-review/models.json` 和 `day-night.png`。可用 `CHROMIUM_EXECUTABLE` 指定 Chromium 路徑。只需 GLB 清單時可加 `--inventory-only`。三角面與材質統計涵蓋檔案內的原始網格，實際渲染量會受服裝組合、模型重用與相機距離影響。

日夜圖採用相同姿勢及光源角度，便於比較不同版本。角色使用遊戲骨架，載具單獨載入，未加入反射、局部照明與場景陰影。優先檢查夜間髮色與臉部輪廓、輪椅手腳接觸點、貓狗腳掌落地和車窗材質。貨輪可先檢查遠距離看不見的網格細節與重複材質。更新後再以遊戲實景檢查行走、縮放、車輪轉向、場景反射及低階裝置效能。

## 場景人物的班表與動線

23 座島嶼和四處山景共有 84 個場景人物配置，含 12 個室內職務。轉型正義島不配置人物。場景人物不開啟資料卡，也不加入認領、留言或生活帳本。

- `src/scene-activities.js` 按角色串接動作、道具與站位，`src/activity-clock.js` 從模擬時鐘直接推算往返路徑。地圖、室內與課堂使用相同時間基準。學校每 240 秒上課、下課及返回教室。天黑後以閱讀為主。小火車站務員按阿里山列車實際圈速揮旗。
- `src/shared-work.js` 的雙人工作桌以中心和朝向配置兩人，檢查時須確認兩側走道。場景道具與人偶共用四批幾何，腳下陰影另用一批。鏡頭外不計算姿勢。減少動態效果期間，若可見名單、日夜及室內狀態未變，會重用原畫面。
- 海灣漁港島南岸設有木釣台。漁民每 240 秒約有 225 秒坐在摺凳上，其中約 218 秒讓浮標留在海面。收線、擱竿後會起身查看魚籃，再回座拋竿。啟用「減少動態效果」時維持坐姿垂釣。
- `src/scene-figures.js` 繪製獨立造型和手持物。新增職業需同時設定服裝和道具。以 `node --test tests/scene-people.test.js tests/scene-routine.test.js tests/classroom.test.js tests/activity-scenes.test.js` 檢查完整班表、通道淨空、角色間距、鏡頭切換與點擊範圍。

## 中英文介面

首頁、地圖工具和純文字頁都有語言切換連結。英文網址為 `/?lang=en` 和 `/text.html?lang=en`。可用 `?lang=zh-TW` 切回繁體中文。瀏覽器會記住選擇，網址有指定語言時優先使用網址。

英文版才載入 `src/english-ui.json` 與 `src/english-education.json`。新增或編輯教材、新聞選讀及介面文字時，將中文原句與英文對照放入對應的檔案，動態欄位以 `{0}`、`{1}` 標記。新內容未翻譯時保留原文。留言、署名及自訂素材標題需保留原文，請用 `translate="no"` 標示。有肖像的 26 位人物提供中英文文字描述及華語口述，英文頁另提供英文合成語音（Kokoro 82M，af_heart）。播放器按需載入。

## 無障礙操作與檢查

按 Tab 可跳到主要內容、議題索引或獨立純文字頁。純文字版可按 Enter 選取聚焦段落。地圖工具在全螢幕也能開啟無障礙設定與場景描述，字級可設為 100%、125%、150%、200%。減少動態效果會停用自動運鏡、地圖動畫、輪播和自動播放。聲音預設關閉，保留使用者主動設定。

啟動本機預覽後，使用環境變數 `ATLAS_QA_URL` 指定網址，依序執行 `node scripts/check-accessibility.mjs`、`node scripts/check-reading-preferences.mjs`、`node scripts/check-contrast-and-headings.mjs`、`node scripts/check-text-selection.mjs`。上線前仍需以實體螢幕閱讀器人工驗證焦點、朗讀和略過流程。

執行 `npm run build:pages` 後，使用 `node scripts/check-english.mjs desktop mobile --all --strict` 檢查頁面、鍵盤閱讀內容、介面標籤和版面。可透過 `CHROMIUM_EXECUTABLE` 指定 Chromium 路徑。腳本使用本機建置與測試資料，會略過 WebGL 繪圖。名牌、招牌與場景動作另以實機畫面檢查。

## 公車與機車道規劃圖

執行 `node scripts/plan-transport.mjs` 會依目前地形、步行轉乘路線及接駁時刻，在 `artifacts/transport/` 產生可離線閱讀與列印的 `Newisland-transport.html` 和座標檔 `Newisland-transport.json`。可用方向鍵調整行程，或選站名定位。圖面採遊戲世界的 X、Z 平面，北方為負 Z。試乘位置以路線長度及遊戲秒數估算。

B1 西岸生活線、B2 潮港接駁增站及 M1 潮弧機車道改善都是規劃草案，正式站不載入這些資料。地形、站點或班次調整後，請先執行 `node --test tests/transport-plan.test.js`，再重新產圖。測試檢查中心線與岸線間距、月台銜接、候車亭位置、步道坡度、轉機時間與人車分流。實作時仍需檢查車身轉彎範圍、上下車淨空、棧道坡度及海上通行空間。

## 世界人權觀測島

從主地圖的「世界人權」或觀測島名牌開啟地球儀，手機可從「探索」進入。山水長卷對應「萬國人權館」。首次造訪預設推薦香港，按「前往展覽」後會將地區記在這台裝置。漫遊期間可點地球或選「轉動地球儀」，換展會保留站位。純文字入口為 `/text.html#text-observatory`。

地球上可拖曳、滾輪或雙指縮放。鍵盤可用方向鍵、加減鍵與 Home，或直接選地區按鈕。閱讀事件時按 Escape 回到地球儀，再按一次關閉。地圖標記代表展覽地區，模型取材自當地景觀。展覽按來源日期編寫，不會自動換刊。

### 維護展覽

從頁尾登入宣傳素材管理，選「管理觀測島展覽」。管理員可以更改推薦、編輯中英文、在既有八套展景下發布新專題、封存、下架及重新上架。同一地區發布新專題會將前一期移至歷屆展覽。封存仍可公開閱讀，下架會從公開目錄移除。每次發布前請核對原文、網址與主要資料日期。

沿用既有的管理員工作階段及 R2 綁定 `PROMO_MEDIA`，首次儲存才會建立 `observatory/catalog-v1.json`。公開目錄在分頁內快取五分鐘，管理變更後會清除目前分頁的快取。多人同時編輯若發生版本衝突，先重新整理再合併改動。伺服器無法連線時會回退到內建展覽。不執行 JavaScript 的靜態文字頁包含建置時的八份公開教材，變更這些內建內容需修改 `src/observatory-stories.js` 再建置。

地球的海岸線採用 [Natural Earth](https://www.naturalearthdata.com/) 公有領域 1:110m 陸地資料，來自 [world-atlas 2](https://github.com/topojson/world-atlas)，保存在 `src/observatory-land.json`。圖面由本機資料繪製。全景首幀後載入觀測島，每次只掛載一套區域模型，互動地球另用按需重繪的 2D 畫布。

```sh
node --test tests/observatory-*.test.js
npm run build:pages
node scripts/check-observatory.mjs
node scripts/check-mobile-performance.mjs observatory
```
