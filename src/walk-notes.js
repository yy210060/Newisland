// Short readings anchored in visible details. Keep them independent of the
// live animation clock, so the same text works in a still or text view.
const notes = new Map([
  ['observatory', [
    '地球儀前的羅盤朝向展區。轉動地球儀選擇地區，留意同一項權利在不同地方的處境。',
    'The compass below the globe points to the gallery. Turn the globe to compare how people exercise the same right in different places.'
  ]],
  ['soochow', [
    '鐘樓下的書桌旁，學生能把筆電轉給同伴看。交換不同的解讀，也是學習人權的一部分。',
    'At the desks below the clock tower, students can share a laptop screen. Comparing interpretations is part of learning about rights.'
  ]],
  ['gender', [
    '屋頂的三個人形一起托住橫梁。家裡照顧孩子的工作，也能由不同性別的家人分擔。',
    'Three figures share the weight of the beams overhead. Family members of any gender can share the work of caring for children.'
  ]],
  ['justice', [
    '攤開的法典下方是核對文件的桌子。當事人有時間讀懂文件、說明自己的看法，才有機會公平參與程序。',
    'Below the open law book is a desk for reviewing papers. A fair hearing takes time to read the documents and give your own account.'
  ]],
  ['migration', [
    '口譯桌上的地圖標出路線。能用熟悉的語言說明去處和需要，旅人就能自己決定下一步。',
    'A map lies on the interpreter’s table. Explaining where you need to go in a familiar language helps you make your own travel decisions.'
  ]],
  ['disability', [
    '通道的寬度會影響輪椅能否轉身。讓使用者參與測量和設計，能找出平面圖上容易忽略的障礙。',
    'The width of the passage determines whether a wheelchair can turn. People who use the route can spot barriers a plan may miss.'
  ]],
  ['children', [
    '畫桌旁的展示板為孩子留了發表空間。孩子有權用圖畫表達意見，也有權決定是否分享作品。',
    'The display board by the drawing table gives children a place to speak through art. They can also choose to keep a drawing private.'
  ]],
  ['expression', [
    '攝影機前的麥克風讓聲音傳得更遠。受訪者知道影像會在哪裡公開，才能決定是否入鏡。',
    'The microphone by the camera carries a voice beyond the interview. Knowing where footage will appear helps people decide whether to be filmed.'
  ]],
  ['labor', [
    '安全帽下方的工作桌上擺著機件。工人熟悉操作時的風險，也需要有機會提出安全改善建議。',
    'Machine parts lie on the bench below the hard hat. Workers know the hazards of each task and need a voice in making the work safer.'
  ]],
  ['indigenous', [
    '測量圖上的界線未必畫得出部落世代使用的路徑。討論土地用途時，族人有權說明自己的土地關係與生活方式。',
    'Survey lines can miss paths used for generations. Indigenous communities have a right to speak about their ties to the land and how they use it.'
  ]],
  ['housing', [
    '住宅模型裡，房子周圍也留有空地。住家附近能否安全通行、到達學校和醫院，都是適足居住的一部分。',
    'The housing model includes the space around the homes. Adequate housing also means safe access to schools and health care.'
  ]],
  ['environment', [
    '水樣瓶和記錄表放在一起。採樣地點、時間和結果都公開，沿岸居民才能看懂水質變化，參與環境決策。',
    'Sample bottles sit beside the log. Publishing where and when water was tested along with the results helps residents take part in decisions.'
  ]],
  ['airport-island', [
    '候機座位和登機櫃檯隔著一段距離。登機通知同時提供文字與語音，能讓更多旅客獨立搭機。',
    'The waiting seats are some distance from the counter. Boarding notices in both text and sound help more people travel independently.'
  ]],
  ['care-island', [
    '病歷記下治療所需的資訊。即使在忙碌的診間，病人也有權知道誰能讀取自己的醫療紀錄。',
    'Charts hold information needed for treatment. Even in a busy clinic, patients have a right to know who can see their medical records.'
  ]],
  ['learning-island', [
    '教室外就是球場。孩子在課表裡需要有休息和自由遊戲的時間，也可以選擇坐在一旁看球。',
    'The court is just outside the classroom. Children need time to rest and play freely, including the choice to sit and watch.'
  ]],
  ['leisure-island', [
    '觀景台的西側斜坡和正面階梯通往同一片木台。走不同路線的人也能一起看海。',
    'The west ramp and front steps lead to the same viewing deck. People who take different routes can still enjoy the sea together.'
  ]],
  ['civic-services-island', [
    '消防局外有練習用的水帶架。緊急疏散時，聲響和閃光搭配使用，能讓更多人及時收到警報。',
    'The hose rack outside the fire station is for drills. Pairing sound with flashing lights makes evacuation alerts accessible to more people.'
  ]],
  ['mall-island', [
    '夜市的烤架和商場的櫃檯有不同的忙碌時段。輪班的人也需要可預期的休息時間，才能安排家庭生活。',
    'The grill at the night market and the shop counters have different rush hours. Shift workers need predictable time off to plan family life.'
  ]],
  ['housing-services-island', [
    '住戶共用一排信箱，每個人收到的信卻各有收件人。共用住宅裡，私人通信同樣受到保護。',
    'Residents share a row of mailboxes, but each letter has its own addressee. The right to private correspondence applies in shared housing too.'
  ]],
  ['beach-island', [
    '從救生椅能望見沙灘和海面。用圖示配合文字標示海況，能幫不同語言的遊客判斷下水風險。',
    'The lifeguard chair overlooks the sand and sea. Symbols alongside written warnings help visitors who speak different languages judge swimming risks.'
  ]],
  ['harbor-island', [
    '木棧台邊的浮標隨浪起伏。靠海維生的人熟悉潮汐和漁場，規劃港區時需要聽見他們的經驗。',
    'A float rises and falls beside the pier. People who depend on fishing know these tides and waters, and their experience matters in port planning.'
  ]],
  ['okinawa', [
    '海陶工坊的轉盤讓人看見琉球製陶技藝。工藝社群有權決定如何傳授技法、介紹自己的文化。',
    'The wheel in the pottery studio offers a glimpse of Ryukyuan ceramics. Artisans have a say in how they pass on their skills and present their culture.'
  ]],
  ['red-tile-village', [
    '共用菜圃裡，一畦畦作物都需要水。讓耕種的鄰居一起商量用水和照料時間，能讓分工更公平。',
    'Every bed in the shared garden needs water. Neighbours can divide the work more fairly when they decide together how to water and tend the crops.'
  ]],
  ['plaza', [
    '跑馬燈讓一則留言被許多人看見。回應別人的觀點時，不轉貼對方的姓名和聯絡方式，也是在尊重隱私。',
    'The ticker brings each comment to a wide audience. Respecting privacy means replying without reposting the writer’s name or contact details.'
  ]],
  ['west-bay', [
    '西灣轉運中心的人行通道連接車站與公車月台。讓搭電梯的乘客也趕得上轉乘，班次安排和通道設計同樣重要。',
    'At West Bay, a walkway links the station to the bus bays. Transfer times need to account for passengers taking the lift.'
  ]],
  ['qixing', [
    '沿著豎崎路的階梯可以走到昇平戲院。字幕和口述影像讓更多人能欣賞同一部電影，參與地方文化生活。',
    'The steps on Shuqi Road lead to Shengping Theater. Captions and audio description let more people enjoy the same film and share in local culture.'
  ]]
]);

export function walkNote(islandId, english = false) {
  return notes.get(islandId)?.[english ? 1 : 0] ?? '';
}
