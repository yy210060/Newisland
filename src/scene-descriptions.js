import { rangeViews } from './scenic-views.js';
import {groundById} from './islands.js';
import {escapeHtml} from './ui.js';
import {textBlockAttributes} from './text-selection.js';

// Authored descriptions of the repeating scenes. Their reading order stays
// stable even if a train, a passer-by, or the camera moves during reading.
const descriptions = {
  soochow:'學程鐘樓上方，一支羽毛筆劃出彎曲的墨跡。學程前，一位讀者坐在桌邊翻書。另一張桌旁，兩名學生輪流看筆記和筆電，將螢幕轉向對方。',
  gender:'屋頂上三個等高的人形一起托住兩道橫梁。倡議者在桌前攤開說明單，向推著嬰兒車的家長介紹內容。',
  justice:'屋頂攤開一本夾著紅色書籤的法典。兩人隔桌而坐，一人提筆簽署文件，再把資料移向對面，讓另一人逐頁核對。',
  migration:'屋頂有一隻燕鷗飛過兩道交會的海流。口譯員與旅人坐在地圖兩側，一人指向路線，另一人對照手上的資料。',
  disability:'屋頂的拱形耳機圍住高低起伏的聲波。一人彎身測量通道，使用輪椅的設計師拿著平板，沿通道往返確認空間。',
  children:'屋頂上有一隻四色風箏，尾端繫著蝴蝶結。孩子在桌前作畫，老師俯身看作品，再將畫移到旁邊的展示板。',
  expression:'屋頂上兩個不同顏色的對話框互相交疊。記者拿起攝影機，受訪者對著麥克風說話。兩人輪流回應。',
  labor:'屋頂上的安全帽前方有一枚齒輪。工程師與工人在工作桌兩側，查看機件，伸手調整零件。',
  indigenous:'屋脊立著一座小織架，經線與緯線上下交錯。測量員在架設的儀器旁觀測，另一人指向圖上的土地界線。',
  housing:'屋頂的鑰匙環裡有一間亮著燈的小屋。建築師與鄰居圍著住宅模型，指向屋舍和周圍的空間。',
  environment:'兩片綠葉在屋頂托起一滴水。巡護員收集水樣，把瓶子遞給桌邊的記錄員。記錄員接手檢視並寫下資料。',
  plaza:'廣場上的兩人對坐看手機和便條。大型跑馬燈換到下一則留言時，旁邊的讀者會抬起頭。',
  'airport-island':'旅客帶著行李坐在候機區。登機時起身前往櫃檯，地勤人員在櫃檯前核對資料。',
  'care-island':'護理人員推著藥車，醫師低頭核對病歷。院外一名居民慢慢伸展，做復健練習。醫院東側的救護車倒入接送區，醫護人員推動擔架床。',
  'learning-island':'上課時，教室裡有一位老師和五名學生。老師轉身寫板書，學生坐著閱讀、做筆記、舉手或起身回答。下課時，他們依序離開教室，到戶外與教練傳球。傍晚改為安靜閱讀，晚上教室休息。學校北側的西灣轉運中心有波浪形屋頂。B1 公車往返社區醫院、西灣轉運中心、共學學校與海風摩天輪。往童年站轉乘火車，可沿黃色引導線搭電梯，經過跨軌廊橋再搭電梯下到月台。',
  'leisure-island':'山徑觀景台的青綠屋簷向海面翹起。從西側斜坡或正面短階登上木台，長椅在背面，望遠鏡在右前方。摩天輪的車廂接近乘車處，操作員扳動控制桿。附近有人在樹下讀書、吃冰，攤販在準備飲料。',
  'civic-services-island':'員警沿街巡邏，停步使用無線電。消防員在水帶架附近展開水帶，練習瞄準。',
  'mall-island':'商場內，三個櫃台的收銀員在空檔盤點，居民抵達才打包商品。夜間可自助結帳。辦公室有人指著圖表簡報。戶外攤販用夾子翻動烤架上的食物。',
  'housing-services-island':'住戶走到郵箱前，伸手投遞信件。花圃旁的園丁傾斜水壺，水滴落在花叢間。',
  'beach-island':'救生員坐在高椅上用望遠鏡巡視海面，再沿階梯走下來。有人用夾子淨灘，孩子在沙堡上插了一面小旗。',
  'harbor-island':'漁民坐在木棧台上垂釣，浮標隨浪起伏。魚線拉緊時，他提竿收線，偶爾起身查看魚籃。',
  okinawa:'海陶工坊有人坐著拉坯，陶土在轉盤上逐漸成形。市場攤販用秤稱水果。旅人在牌樓前舉起相機。北丘西側，木階和斜行升降平台通往紅瓦亭。巡林員在弧形欄杆旁舉起望遠鏡，向南看是街區、跑道和海面。',
  'red-tile-village':'紅瓦屋旁的兩名鄰居輪流落子。修車人員蹲在自行車旁調整輪軸，農人用小鏟整理菜畦。',
  qixing:'豎崎路的階梯沿山坡穿過昇平戲院和三層茶樓。綠瓦簷下垂著一串串紅燈籠。屋頂有水塔，轉角的攤子擺滿茶器。戲院前有人驗票。另一頭的茶棚裡，師傅提壺斟茶，有時會遇見結伴前來品茶的居民。',
  shamao:'木棧道沿著溪谷延伸，從瀑布站的紅黃台車旁通往觀瀑台。瀑布落進岩石環繞的水潭，濺起一層薄霧。木吊橋通往對岸的溫泉旅館。搭上紅色纜車，從側窗可以俯看溪谷。纜車在兩端各停四秒，原路折返。',
  hehuan:'從公路彎道走進石鋪廣場，武嶺石碑旁有一座弧形木台。階梯向上通往白色的 LOVE 立體字。白天有人騎車沿山路爬坡，家長在木台替孩子拍照。草坡上有矮灌木和箭竹，冬季山脊覆上薄雪。積雪是季節示意。',
  tashan:'綠色山牆下的時鐘正對森林鐵路。站務員舉起紅旗，號誌隨列車的位置變換。從車頭看出去，鐵軌穿過柳杉林，沿山坡繞行一圈約 58 秒。月台東側的階梯通往神木，一旁的木椅有時會引來松鼠。'
};
export const sceneDescriptions=Object.entries(descriptions).map(([id,text])=>({
  id, name:groundById.get(id)?.name ?? rangeViews[id]?.name, text
}));
export function sceneParagraphs(current='',selectable=false){
  const attr=selectable?' '+textBlockAttributes:'';
  const items=sceneDescriptions.slice().sort((a,b)=>Number(b.id===current)-Number(a.id===current));
  return items.map(({name,text})=>`<h3${attr}>${escapeHtml(name)}</h3><p${attr}>${escapeHtml(text)}</p>`).join('');
}
