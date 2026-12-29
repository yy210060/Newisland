// Stable IDs link the models and a visitor's field notes. FishDB taxon
// records document identification and habitat. Length (cm), its random
// span and line tension are game settings, not actual survey results.
const taxon=id=>'https://fishdb.sinica.edu.tw/taxon/'+id+'-fishdb';

export const species=[
  {
    id:'milkfish',name:'虱目魚',en:'Milkfish',scientific:'Chanos chanos',
    bookmark:'t0030339',region:['西南沿海魚塭','Southwest fish ponds'],
    tip:['青綠色背部下方是銀白色魚腹，尾鰭深深分叉。牠的嘴小而沒有牙齒，也會吃藻類。',
      'A blue-green back contrasts with a silver belly and a deeply forked tail. Its small mouth has no teeth. Algae are part of its diet.'],
    habitat:['臺灣南部較常見。從河口、潟湖到海岸都能適應，也是臺灣重要的養殖魚類。',
      'Especially common in southern Taiwan. It tolerates estuaries, lagoons and coastal waters and is widely farmed in Taiwan.'],
    url:taxon(381130),colour:'#499890',length:47,pull:28
  },
  {
    id:'mullet',name:'鯔（烏魚）',en:'Flathead grey mullet',scientific:'Mugil cephalus',
    bookmark:'t0028112',region:['臺灣海峽冬汛','Winter migration'],
    tip:['背上有兩片分開的鰭，銀色體側有六、七道暗紋。冬至前後，臺灣海峽可見南下產卵的魚群。',
      'Look for two separate dorsal fins and six or seven dark stripes on silver sides. Around the winter solstice, schools swim south through the Taiwan Strait to spawn.'],
    habitat:['臺灣沿海的沙泥底水域。幼魚常在紅樹林間活動，有時會游進河川。',
      'Sandy and muddy coasts around Taiwan. Juveniles frequent mangroves and sometimes swim upriver.'],
    url:taxon(381182),colour:'#508e84',length:38,pull:27
  },
  {
    id:'grouper',name:'點帶石斑魚',en:'Orange-spotted grouper',scientific:'Epinephelus coioides',
    bookmark:'t0028947',region:['澎湖礁岸','Penghu reefs'],
    tip:['先看圓圓的尾鰭，再找頭部和身體上的橘褐色小點。成魚多半獨居，繁殖時才可能聚集。',
      'Look for a rounded tail and small rusty orange spots on the head and body. Adults tend to live alone but may gather to breed.'],
    habitat:['臺灣與澎湖的沿岸礁區。幼魚也利用紅樹林、潟湖與河口淺灘。',
      'Coastal reefs around Taiwan and Penghu. Young groupers also use mangroves, lagoons and shallow estuaries.'],
    url:taxon(382535),colour:'#aa7147',length:46,pull:30
  },
  {
    id:'porgy',name:'黑棘鯛（黑鯛）',en:'Black porgy',scientific:'Acanthopagrus schlegelii',
    bookmark:'t0056806',region:['西海岸蚵棚','West coast oyster beds'],
    tip:['銀灰色的身體側扁，背部高高隆起。轉動魚身，找找鰓蓋後方橘黃色的胸鰭。',
      'Look for a high, arched back and a silvery grey flank. Turn the fish to see the orange-yellow pectoral fins just behind its gill covers.'],
    habitat:['臺灣各地港灣、蚵棚與消波塊附近。小魚也會游進鹹淡水交會的河口。',
      'Harbours, oyster farms and breakwaters around Taiwan. Young fish also enter estuaries where fresh and salt water mix.'],
    url:taxon(382635),colour:'#608daa',length:30,pull:23
  },
  {
    id:'mahi',name:'鬼頭刀',en:'Mahi-mahi',scientific:'Coryphaena hippurus',
    bookmark:'t0029957',region:['東部外海','Eastern waters'],
    tip:['從眼睛上方一路延伸到尾部的是一片長背鰭。成魚額頭隆起，雄魚尤其明顯，還會躍出水面追捕飛魚。',
      'One long dorsal fin runs from above the eye almost to the tail. Adults have a high forehead, especially males. They may leap after flying fish.'],
    habitat:['臺灣東部外海較多。常在海面下方，沿著漂流木或浮藻的陰影聚集。',
      'Especially common off eastern Taiwan. Schools gather near the surface in the shade of driftwood and floating seaweed.'],
    url:taxon(381638),colour:'#38a679',length:85,pull:33
  },
  {
    id:'mackerel',name:'花腹鯖',en:'Blue mackerel',scientific:'Scomber australasicus',
    bookmark:'t0032699',region:['東北角海域','Northeast coast'],
    tip:['銀白色的肚子上散布灰黑色小斑點，背上則有深藍色波紋。沿著第二背鰭往尾巴數，還有五片小小的離鰭。',
      'The silvery belly is dotted with dark grey specks. Wavy blue markings cross the back. Count five small finlets between the second dorsal fin and the tail.'],
    habitat:['臺灣東北部、東部與南部海域可見。春夏隨黑潮北上，秋冬再成群南下。',
      'Off northeastern, eastern and southern Taiwan. Schools follow the Kuroshio Current north in spring and summer and return south in autumn and winter.'],
    url:taxon(382493),colour:'#347e92',length:29,pull:26
  },
  {
    id:'clown',name:'眼斑雙鋸魚（小丑魚）',en:'Common clownfish',scientific:'Amphiprion ocellaris',
    bookmark:'t0049653',region:['綠島珊瑚礁','Green Island reefs'],
    tip:['成魚有三道白色寬帶，最後一道在尾鰭前。牠與海葵共生，體表黏液能保護自己。觀察時請保持距離。',
      'Adults have three broad white bands, the last just before the tail. A protective mucus layer helps them live among anemone tentacles. Observe from a distance.'],
    habitat:['臺灣南部、澎湖與綠島等地的珊瑚礁和潟湖，常躲在海葵的觸手間。',
      'Coral reefs and lagoons in southern Taiwan, Penghu and Green Island, often sheltering among anemone tentacles.'],
    url:taxon(382320),colour:'#ee7c38',length:8,span:4,pull:19
  },
  {
    id:'salmon',name:'臺灣櫻花鉤吻鮭',en:'Formosan landlocked salmon',scientific:'Oncorhynchus masou formosanus',
    bookmark:'t0098149',region:['七家灣溪','Qijiawan Creek'],
    tip:['沿著魚身找一排深色橢圓斑，再看看背鰭和尾鰭之間的小脂鰭。',
      'Look for dark oval marks along the sides and a small adipose fin between the dorsal fin and tail.'],
    habitat:['臺灣特有亞種，終生生活在七家灣溪等清冷的高山溪流。屬瀕臨絕種保育類，請留在岸上遠觀。',
      'This endemic subspecies lives in cold mountain streams such as Qijiawan Creek. It is protected as endangered in Taiwan. Observe from the bank.'],
    url:taxon(382788),colour:'#807a68'
  }
];
