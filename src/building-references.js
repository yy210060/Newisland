import { okinawaPlaces } from './okinawa-places.js';
import { villagePlaces } from './village-layout.js';
import { memorialId, memorialSources } from './memorial.js';

export const landmarks = {
  soochow: ['東吳大學外雙溪校區中正圖書館', 'https://www.lib.scu.edu.tw/CMS/Page/12', '紅褐色立面、連續直窗與入口階梯'],
  gender: ['台灣國家婦女館', 'https://www.taiwanwomencenter.org.tw/zh-tw/Html/facilities', '館舍所在大樓的石色轉角、連續窗帶與入口'],
  justice: ['司法大廈', 'https://www.judicial.gov.tw/tw/cp-4-12-84ddf-1.html', '中軸塔樓、拱形入口與對稱翼廊'],
  [memorialId]: [...memorialSources.landmark, '低層檔案閱覽館、石質展示牆與開放紀念庭院'],
  migration: ['萬華新移民會館', 'https://nit.taipei/cp.aspx?n=B96DDB5C3CC6CBB4', '成列的街屋、磚拱與連續騎樓'],
  disability: ['國立臺灣圖書館視障資料中心', 'https://www.ntl.edu.tw/wSite/ct?ctNode=2876&mp=1&xItem=75574', '圖書館的高窗、大片玻璃入口與開放前庭'],
  children: ['臺北市立兒童新樂園遊客服務中心', 'https://www.tcap.taipei/cp.aspx?n=E73F99246F336F7E', '色彩醒目的遊客服務立面、遮雨入口和遊園動線'],
  expression: ['鄭南榕紀念館', 'https://culture.gov.taipei/cp.aspx?n=47A5E30E0A3FEF4C', '臺北公寓的沿街門面、磚牆與陽臺'],
  labor: ['高雄市勞工博物館前金館', 'https://takao.kcg.gov.tw/article/2412', '舊館白色量體、條狀窗帶及立面收邊'],
  indigenous: ['順益台灣原住民博物館', 'https://collections.culture.tw/shungye_collectionsweb/Index', '石牆、斜屋頂及入口的幾何紋樣'],
  housing: ['臺北市興隆 D2 社會住宅', 'https://thurc.taipei/ThurcTaipei/Portal/SocialHousingSearch', '錯落樓高、錯層陽臺與底層公共空間'],
  environment: ['關渡自然公園自然中心', 'https://gd-park.org.tw/guide/130', '自然中心的坡屋頂、觀察窗與濕地棧道']
};

const overseasDetails = {
  'naha-airport': '南側跑道、室內候機區與接駁月台',
  kokusai: '沿街櫥窗、騎樓、彩色遮棚',
  makishi: '雙層量體、入口雨遮及開放市場街區',
  'souvenir-shop': '赤瓦屋頂、木構窗框及手作陳列架',
  shureimon: '朱色柱、雙層屋頂與題額',
  yanbaru: '林冠、北側坡地及低欄觀景平台'
};
const overseasOriginals = {
  'naha-airport': '那霸機場',
  kokusai: '那霸國際通',
  makishi: '第一牧志公設市場',
  'souvenir-shop': '壺屋陶器街',
  shureimon: '首里城守禮門',
  yanbaru: '山原森林'
};
export const facilityReferences = {
  ...Object.fromEntries(okinawaPlaces.map(place => [place.id, [overseasOriginals[place.id], place.source, overseasDetails[place.id]]])),
  ...Object.fromEntries(villagePlaces.map(place => [place.id, ['沖繩竹富島', place.source,
    place.rooms ? '琉球赤瓦屋頂、低矮珊瑚石牆和白砂巷道' : '竹富島聚落中的村道、庭院及日常公共空間']])),
  campus: landmarks.soochow,
  school: ['臺北市萬華區西門國民小學', 'https://www.hmes.tp.edu.tw/nss/p/AboutUS', '校舍連廊、磚色柱列與通往校園的前廊'],
  hospital: ['臺北市立聯合醫院仁愛院區', 'https://tpech.gov.taipei/mp109151/cp.aspx?n=3930390C13806068', '橫向窗帶、門診入口雨遮與斜坡'],
  market: ['臺南市新化果菜市場', 'https://www.twtainan.net/zh-tw/attractions/detail/6054/', '波浪型綠屋頂及開放的攤販通道'],
  police: ['臺北市政府警察局北投分局', 'https://pt.police.gov.taipei/cp.aspx?n=F07D7F7985071135', '淺色立面、水平窗帶與深藍色入口識別'],
  fire: ['臺北市消防局福國分隊', 'https://www.119.gov.taipei/News_Content.aspx?n=0EDB9C505FE8B199&s=D78ED6424D7EC6CC&sms=18AF49168D1E8B97', '紅色車庫口、上層值勤窗與可通行出車區'],
  park: ['榮星花園共融遊戲場', 'https://pkl.gov.taipei/', '圓弧遊戲區、緩坡與家長座席'],
  court: ['花博公園新生園區籃球場', 'https://pkl.gov.taipei/', '露天球場、半場線及可通行邊界'],
  garden: ['臺北市立圖書館北投分館', 'https://tpml.gov.taipei/', '木構遮陽、閱讀座席與植栽平台'],
  lookout: ['臺北市象山步道觀景平台', 'https://travel.taipei/zh-tw/attraction/details/220', '山徑旁的眺望平台、低欄與階地'],
  airport: ['臺北松山機場國內航廈', 'https://www.tsa.gov.tw/', '低矮長形航廈、玻璃窗面及連續雨遮'],
  villa: ['臺北市健康社會住宅', 'https://thurc.taipei/ThurcTaipei/Portal/SocialHousingSearch', '暖灰立面、成列陽臺與街角門廳'],
  'villa-east': ['臺北市南港機廠社會住宅', 'https://thurc.taipei/ThurcTaipei/Portal/SocialHousingSearch', '交錯窗格、深色窗框及陽臺'],
  tower: ['台北 101 與台北 101 購物中心', 'https://www.taipei-101.com.tw/shopping', '八節竹形塔身、斜撐、尖塔與低層玻璃商場'],
  harbor: ['基隆正濱漁港', 'https://tour.klcg.gov.tw/', '臨水彩色屋列、碼頭與卸貨平台'],
  wheel: ['美麗華百樂園摩天輪', 'https://www.miramar.com.tw/', '圓形輪框、輻條、封閉車廂與上客座'],
  beach: ['福隆海水浴場', 'https://www.necoast-nsa.gov.tw/', '緩降沙洲與分隔的親水活動區'],
  office: ['松山文創園區辦公廳舍', 'https://www.songshanculturalpark.org/', '平長的磚色量體、深窗及環繞廊道'],
  plaza: ['松山文創園區戶外公共空間', 'https://www.songshanculturalpark.org/', '開放磚鋪廣場、座席及長廊'],
  promo: ['駁二藝術特區戶外展演空間', 'https://pier2.org/', '戶外展演平台與獨立看板結構']
};

const stationArchive = 'https://afrch.forest.gov.tw/0000058';
export const stationReferences = [
  ['北門車站', stationArchive, '木造牆板、深色雙坡頂'],
  ['竹崎車站', stationArchive, '日式木構柱列、對稱開窗'],
  ['樟腦寮車站', stationArchive, '山線窄月台、平長雨棚'],
  ['獨立山車站', stationArchive, '小型候車棚、向外伸出的樑'],
  ['梨園寮車站', stationArchive, '簡潔的雙坡棚、開放木座席'],
  ['交力坪車站', stationArchive, '鄰月台木造站房與矮簷'],
  ['水社寮車站', stationArchive, '偏置木造站房、連續開窗'],
  ['奮起湖車站', stationArchive, '寬屋面、明顯簷部與木牆'],
  ['十字路車站', stationArchive, '淺色開放雨棚及平直月台']
];
