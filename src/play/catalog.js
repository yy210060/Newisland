import {parkOrigin} from './site.js';
// Entries share a small input vocabulary. Directions, available buttons and
// the end-of-visit observation always follow the selected activity.
export function catalog(en){
  const t=(a,b)=>en?b:a,items=[];
  const sections=[
    ['field','球場','Stadium','運動不必追求同一種速度。讓每個人選擇適合的規則、輔具和休息時間。','People have different abilities. Adapt the rules, equipment and rest breaks together.'],
    ['outdoor','海岸與戶外','Outdoors','共享海岸與公園，記得保留安全動線，也讓需要安靜的人有休息的地方。','Shared parks and beaches need safe routes and quiet places to rest.'],
    ['town','街坊生活','Around town','清楚的標示、字幕及無階差入口，讓更多人可以自己選擇休閒活動。','Readable signs, captions and step-free entrances support independent choices.'],
    ['work','公共服務','Services','服務時先詢問對方需要什麼協助，並只收集必要的資料。','Ask what help a person wants and collect only the information needed.'],
    ['travel','交通','Transport','讓乘客有足夠時間上下車，確認輪椅及嬰兒車都能安全通過。','Allow boarding time and keep a clear route for mobility aids and strollers.']
  ].map(([id,a,b,c,d])=>({id,title:t(a,b),note:t(c,d)}));
  let section,engine;
  const buttons=t('操作|切換|確認','Use|Cycle|OK');
  function add(id,a,b,c,d,actions=buttons,gear){
    items.push({id,section:section.id,engine,title:t(a,b),hint:t(c,d),note:section.note,actions:actions.split('|'),gear});
  }
  section=sections[0];engine='field';
  add('football','草地足球','Football','傳球拉開空間，左右瞄準。輕點射門或蓄力至 65% 放開。衝刺會消耗體力。','Pass to open space and aim left or right. Tap to shoot or release at 65%. Dashes use stamina.',t('傳球／搶球|射門|衝刺','Pass / steal|Shoot|Dash'),'football');
  add('track','田徑接力','Relay','發令後連點加速或交替按左右鍵，按住也能跑。鬆手回體力，最後 12 公尺傳棒。','Tap Boost or alternate ← → after the signal. Hold for steady pace. Rest to recover. Pass in the last 12 m.',t('起跑／傳棒|加速|跳躍','Start / pass|Boost|Jump'),'track');
  add('volleyball','雙人排球','Volleyball','移向黃圈，按住接托追球。隊友舉球後瞄準扣球，防守時到網前跳起攔網。','Hold Pass to chase the ring. Aim and spike the set. Jump at the net to block.',t('發球／接托|扣球|跳躍／攔網','Serve / pass|Spike|Jump / block'),'volleyball');
  add('basketball','街頭籃球','Basketball','12 秒內出手。輕點投籃或蓄力至 65% 放開。跳起干擾對手或搶籃板。','Shoot within 12 seconds. Tap or release at 65%. Jump to contest a shot or grab a rebound.',t('投籃|傳球／抄球|跳躍','Shoot|Pass / steal|Jump'),'basketball');
  add('badminton','羽球單打','Badminton','斜線發長球或短球。移向黃圈，向後加高遠鍵放小球，體力夠時跳殺。','Serve long or short across court. Meet the ring. Hold ↓ with Clear for a drop. Jump and smash with enough stamina.',t('長發／高遠|短發／殺球|跳躍','Long / clear|Short / smash|Jump'),'badminton');
  section=sections[1];engine='coast';
  add('surf','衝浪挑戰','Surfing','等浪抵達再起乘，左右穿過旗門，浪大時先穩住板身。','Catch a wave, steer through the gates and balance your board.',t('起乘|穩板','Catch|Balance'),'surf');
  add('swim','浮標游泳','Buoy swim','朝浮標前進，約每秒划一次最省力，也可按住。漂浮回體力。','Stroke about once a second or hold. Float to rest.',t('划水|漂浮','Stroke|Float'),'swim');
  add('shells','海灘淨灘','Beach cleanup','只撿人造廢棄物，帶到對應的回收桶分類，留下貝殼。','Collect litter, take it to the correct bin and leave shells in place.',t('撿拾|分類','Pick up|Sort'));
  engine='fitness';
  add('skate','街頭滑板','Skateboarding','左右轉向，下拉煞車回體力，抓準時間跳上杆。','Steer, pull back to recover stamina, then jump onto the rail.',t('加速|磨杆|跳躍','Push|Grind|Jump'),'skate');
  add('yoga','伸展呼吸','Yoga','左右換姿勢，點按吸氣或吐氣，跟著示範維持姿勢一秒。','Switch poses with left or right. Tap Inhale or Exhale and match the pose for one second.',t('吸氣|吐氣','Inhale|Exhale'));
  add('frisbee','雙人飛盤','Flying disc','對準夥伴投出，移至落點，圓環收緊時接盤。高盤記得跳起。','Aim at your partner. Catch as the ring closes. Jump for high discs.',t('投擲|接盤|跳躍','Throw|Catch|Jump'),'frisbee');
  section=sections[2];engine='travel';
  add('wheel','海風摩天輪','Ferris wheel','登上車廂，拖曳環視海灣，切換遠景或換到對面的座位。','Drag to look around the bay. Change seats or focus on a landmark.',t('眺望|換座','Lookout|Seat'));
  engine='venue';
  add('cinema','昇平戲院','Cinema','左右選座，換一部短片，坐下欣賞。','Choose a seat with left or right, pick a film and enjoy the show.',t('播放|換場','Play|Film'));
  add('lookout','北丘觀景台','Hill lookout','移動望遠鏡，找到四處地標，對準後拍照留念。','Find four landmarks, centre each subject and take a photo.',t('望遠鏡|換景|拍照','Zoom|Subject|Photo'),'lookout');
  add('cafe','咖啡吧','Coffee bar','在綠色區間操作，完成研磨、沖泡與拉花。','Time each step in the green band to grind, pour and finish the latte.');
  add('restaurant','小餐館','Kitchen','依照點單左右選食材，完成三份餐點。','Select ingredients for three orders with left and right.');
  add('shop','社區商店','Corner shop','選對商品，收款後用方向鍵調整找零金額。','Pick each item, then use the arrows to count out the change.');
  add('home','我的房間','My room','左右走到家具旁。可以閱讀、換裝、改佈置，也能邀請認識的居民。','Move between furnishings. Read, change clothes, redecorate or welcome a friend.',t('使用|換項|離家','Use|Cycle|Leave'));
  section=sections[3];
  add('classroom','共學教室','Classroom','從校園日常辨認隱私權、教育權與表意權。','Identify privacy, education and expression in everyday school life.');
  add('library','圖書館','Library','看看讀者需要什麼，選擇合適的資源。','Read the request and pick a suitable resource.');
  add('hospital','醫院服務台','Hospital desk','閱讀訪客需求，為他們安排合適的協助。','Match visitors with appropriate support.');
  add('police','警察局','Police desk','聽取民眾需求，選擇尊重當事人的處理方式。','Listen to visitors and choose a respectful response.');
  add('fire','消防演練','Fire drill','換裝上車，白線前煞停，左右瞄準，長按噴水，疏散後點名。','Gear up, stop at the line, aim and hold to spray. Check the evacuation.',t('出勤／噴水','Gear / spray'));
  add('groundcrew','機坪地勤','Ground crew','引導班機停妥，左右對準貨位長按裝載，最後確認清單。','Guide the aircraft to the line. Aim and hold to load, then check the manifest.',t('引導／裝載','Guide / load'));
  section=sections[4];engine='travel';
  for(const [id,a,b] of [
    ['bus','西灣 B1 公車','West Bay B1'],['bus2','潮港公車','Harbour bus'],['rail','環島列車','Island rail'],['forest','阿里山鐵路','Forest railway'],
    ['bike','校園單車','Campus cycling'],['scooter','機車大橋','Scooter bridge'],['duck','小黃鴨船','Duck ferry'],['boat','東岸渡輪','East ferry'],['flight','潮港航班','Harbour flight']]){
    const boat=id==='duck'||id==='boat',bike=id==='bike'||id==='scooter',air=id==='flight';
    const op=air?t('起降','Fly / land'):boat?t('靠泊','Dock'):bike?t('停車','Park'):t('車門','Doors');
    add(id,a,b,air?'起飛後向前加速，接近跑道時按降落。':bike?'向前加速，左右調整位置，到終點煞停後停車。':boat?'向前航行，靠岸前減速，停妥後靠泊。':'開關車門完成上下客。向前加速，進站前煞停。',
      air?'Take off and push forward. Lower the gear on approach.':bike?'Push forward to accelerate and steer left or right. Brake and park.':boat?'Push forward to sail. Slow down and dock at each pier.':'Open and close the doors for passengers. Hold forward to accelerate and brake before each stop.',
      op+'|'+t('煞車','Brake'),bike?id:undefined);
  }
  return {items,sections};
}

export function nearbyGame(door,walker,weather){
  const {area,feet,openBuilding}=walker;
  if(area==='sports-park'){
    const x=feet.x-parkOrigin.x,z=feet.z-parkOrigin.z;
    if(x>5)return z< -5?'basketball':z>5?'badminton':'volleyball';
    return Math.abs(x+3.8)>4.6||Math.abs(z)>8.5?'track':'football';
  }
  const places={campus:'classroom',school:'classroom',hospital:'hospital',court:'basketball',market:'shop',airport:'flight',garden:'library',park:'frisbee',wheel:'wheel',cinema:'cinema',fire:'fire',police:'police',beach:'surf',harbor:'boat','village-store':'shop',lookout:'lookout'};
  return places[openBuilding]??places[door]??({'west-bay':'bus','beach-island':'swim','learning-island':'football',tashan:'forest',qixing:'cinema',plaza:'duck','red-tile-village':'home','leisure-island':'wheel','care-island':'hospital'})[area]??(weather.rain?'cafe':weather.night?'cinema':'football');
}
