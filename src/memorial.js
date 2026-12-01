export const memorialId = 'transitional-justice';
export const memorialNotice = '本展涉及國家暴力、政治迫害與喪親。';
export const memorialSetting = '本島取材自白色恐怖景美紀念園區，非實景重現。';
export const memorialChapterSetting = '本篇場景取材自白色恐怖景美紀念園區，非實景重現。';
export const memorialSources = {
  incident: ['二二八事件紀念基金會：二二八事件', 'https://www.228.org.tw/228-incident'],
  compensation: ['總統府公報：二二八事件處理及補償條例', 'https://www.president.gov.tw/Page/294/36575'],
  foundation: ['二二八事件紀念基金會：籌設經過', 'https://www.228.org.tw/stages'],
  repression: ['國家文化記憶庫：《白色跫音》第一輯書介與授權說明', 'https://tcmb.culture.tw/zh-tw/detail?id=292030&indexCode=Culture_Object'],
  landmark: ['景美紀念園區第一法庭典藏', 'https://tcmb.culture.tw/zh-tw/detail?id=301972&indexCode=Culture_Object'],
  lei: ['國家檔案：雷震等案判決資料', 'https://aa.archives.gov.tw/ELK/SearchDetailed?fullPath=B3750347701%2F0049%2F278.11%2F283'],
  leiCollection: ['中央研究院近代史研究所雷震、傅正典藏', 'https://archives.sinica.edu.tw/collectionDetail/1/2'],
  leiGazette: ['促轉會公告第 23 頁，名冊第 0399 筆', 'https://tjb.ey.gov.tw/File/5FC5B61F1E583CD2/32ed6d0c-d680-4b3f-b4c0-aa6dc55c850b?A=C#page=23'],
  indigenous: ['行政院戰後原住民族轉型正義強化方案', 'https://tjb.ey.gov.tw/page/D1792E59B09094DB'],
  assembly: ['聯合國大會第 60/147 號決議', 'https://www.un.org/zh/documents/treaty/A-RES-60-147'],
  followUp: ['促轉會沿革與任務總結報告', 'https://tjb.ey.gov.tw/page/A699EA3CE66CF4CF'],
  governmentHandoff: ['行政院：蘇貞昌談促轉會任務移交', 'https://www.ey.gov.tw/Page/9277F759E41CCD91/166073ac-435e-4fdc-ba33-299871dfb904'],
  publicDebate: ['公視：促轉會結束運作與後續分工討論', 'https://news.pts.org.tw/article/583231']
};

export const memorialContent = {
  lead: '從二二八事件與白色恐怖出發，認識國家暴力如何傷及個人、家庭與社區，以及民主化後社會如何追尋真相、回復權利。',
  keywords: '轉型正義 二二八 228 白色恐怖 戒嚴 政治受難者 政治檔案 景美 紀念 雷震',
  scope: '本展聚焦二二八事件與戒嚴時期的白色恐怖。原住民族轉型正義也涉及土地、自治及族群的歷史經驗，可由原民土地島延伸閱讀。',
  nodes: [
    ['事件檔案', '二二八與白色恐怖', '沿著三段時間線，閱讀二二八事件、戒嚴時期的白色恐怖，以及解嚴後二二八平反與補償制度如何建立。', memorialSources.incident, '1947–1996 · 臺灣'],
    ['生活情境', '家屬怎麼參與校史展？', '學校籌備一場虛構的校史展，找到一位校友家屬保存的書信。試想，策展者如何與家屬共同決定公開哪些書信和姓名，也保留不同意公開或日後調整的選擇？'],
    ['權利概念', '真相、司法救濟與賠償', '聯合國大會 2005 年通過的 A/RES/60/147 指出，嚴重侵害的受害者有權平等取得有效的司法救濟、獲得適當賠償，並接近與侵害及補救機制有關的資訊。查明與公開真相、回復權利、復健及制度改革，有助於避免侵害重演。', memorialSources.assembly],
    ['行動練習', '對照檔案和口述歷史', '先查閱雷震案的公開判決資料，再到國家文化記憶庫閱讀《白色跫音：政治受難者及相關人物口述歷史》第一輯的書介。兩份資料涉及不同案件與人物，放在一起是為了比較視角。判決記錄審判機關如何認定案件，口述史書介則說明受難者與家屬如何回憶生活經驗。請各寫下一項可查證的資訊、一項能看出記錄者觀點的線索，以及一個還想查證的問題。館藏的數位物件與描述均限於原平台瀏覽，本站提供原頁連結。', memorialSources.lei, null,
      { sources: [memorialSources.repression] }]
  ]
};
