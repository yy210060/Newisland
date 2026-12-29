// Stable IDs link the models and a visitor's field notes. FishDB taxon
// records document identification and habitat. Length (cm), its random
// span and line tension are game settings, not actual survey results.
const taxon=id=>'https://fishdb.sinica.edu.tw/taxon/'+id+'-fishdb';

export const species=[
  {
    id:'porgy',name:'黑棘鯛（黑鯛）',en:'Black porgy',scientific:'Acanthopagrus schlegelii',
    tip:['銀灰色的身體側扁，背部高高隆起。找找橘黃色的胸鰭，再和黃鰭棘鯛的腹鰭比一比。',
      'Look for a high, arched back and a silvery grey flank. Compare its orange-yellow pectoral fins with the bright pelvic fins of a yellowfin seabream.'],
    habitat:['臺灣各地港灣、蚵棚與消波塊附近。小魚也會游進鹹淡水交會的河口。',
      'Harbours, oyster farms and breakwaters around Taiwan. Young fish also enter estuaries where fresh and salt water mix.'],
    url:taxon(382635),colour:'#608daa',length:30,pull:23
  },
  {
    id:'mullet',name:'鯔（烏魚）',en:'Flathead grey mullet',scientific:'Mugil cephalus',
    tip:['背上有兩片分開的鰭，銀色體側有六、七道暗紋。冬至前後，臺灣海峽可見南下產卵的魚群。',
      'Look for two separate dorsal fins and six or seven dark stripes on silver sides. Around the winter solstice, schools swim south through the Taiwan Strait to spawn.'],
    habitat:['臺灣沿海的沙泥底水域。幼魚常在紅樹林間活動，有時會游進河川。',
      'Sandy and muddy coasts around Taiwan. Juveniles frequent mangroves and sometimes swim upriver.'],
    url:taxon(381182),colour:'#508e84',length:38,pull:27
  },
  {
    id:'terapon',name:'花身鯻',en:'Jarbua terapon',scientific:'Terapon jarbua',
    tip:['三道黑紋向腹部彎成弧形，最下方那道一路延伸到尾鰭中央。雄魚會守護魚卵。',
      'Three black stripes curve down towards the belly. Follow the lowest one to the middle of the tail fin. Males guard the eggs.'],
    habitat:['臺灣沿岸的港灣、河口與紅樹林。常三五成群在淺水底層活動。',
      'Harbours, estuaries and mangroves around Taiwan. Small groups often swim near the bottom in shallow water.'],
    url:taxon(382659),colour:'#c68a34',length:19,pull:19
  },
  {
    id:'milkfish',name:'虱目魚',en:'Milkfish',scientific:'Chanos chanos',
    tip:['青綠色背部下方是銀白色魚腹，尾鰭深深分叉。牠的嘴小而沒有牙齒，也會吃藻類。',
      'A blue-green back contrasts with a silver belly and a deeply forked tail. Its small mouth has no teeth. Algae are part of its diet.'],
    habitat:['臺灣南部較常見。從河口、潟湖到海岸都能適應，也是臺灣重要的養殖魚類。',
      'Especially common in southern Taiwan. It tolerates estuaries, lagoons and coastal waters and is widely farmed in Taiwan.'],
    url:taxon(381130),colour:'#499890',length:47,pull:28
  },
  {
    id:'grouper',name:'點帶石斑魚',en:'Orange-spotted grouper',scientific:'Epinephelus coioides',
    tip:['先看圓圓的尾鰭，再找頭部和身體上的橘褐色小點。成魚多半獨居，繁殖時才可能聚集。',
      'Look for a rounded tail and small rusty orange spots on the head and body. Adults tend to live alone but may gather to breed.'],
    habitat:['臺灣與澎湖的沿岸礁區。幼魚也利用紅樹林、潟湖與河口淺灘。',
      'Coastal reefs around Taiwan and Penghu. Young groupers also use mangroves, lagoons and shallow estuaries.'],
    url:taxon(382535),colour:'#aa7147',length:46,pull:30
  },
  {
    id:'clown',name:'眼斑雙鋸魚',en:'Common clownfish',scientific:'Amphiprion ocellaris',
    tip:['成魚有三道白色寬帶，最後一道在尾鰭前。牠與海葵共生，體表黏液能保護自己。觀察時請保持距離。',
      'Adults have three broad white bands, the last just before the tail. A protective mucus layer helps them live among anemone tentacles. Observe from a distance.'],
    habitat:['臺灣南部、澎湖與綠島等地的珊瑚礁和潟湖，常躲在海葵的觸手間。',
      'Coral reefs and lagoons in southern Taiwan, Penghu and Green Island, often sheltering among anemone tentacles.'],
    url:taxon(382320),colour:'#ee7c38',length:8,span:4,pull:19
  },
  {
    id:'butterfly',name:'飄浮蝴蝶魚',en:'Vagabond butterflyfish',scientific:'Chaetodon vagabundus',
    tip:['黑帶穿過眼睛，身上兩組斜紋相交，像一排「人」字。牠常成對活動，請留在海中觀察。',
      'A black band crosses the eye and two sets of diagonal stripes form chevrons. Often seen in pairs, these fish are best left on the reef.'],
    habitat:['臺灣各地的岩礁、珊瑚礁與清澈潟湖。',
      'Rocky reefs, coral reefs and clear lagoons around Taiwan.'],
    url:taxon(381601),colour:'#e2b139',length:12,pull:19
  },
  {
    id:'rabbit',name:'褐臭肚魚',en:'Dusky rabbitfish',scientific:'Siganus fuscescens',
    tip:['褐綠色的身體上排列著淡藍白色小圓點。牠會啄食藻類，背鰭、腹鰭和臀鰭有毒棘，請勿觸摸。',
      'Pale blue-white dots line its greenish brown sides. It grazes on algae. Avoid touching the venomous spines on the dorsal, pelvic and anal fins.'],
    habitat:['臺灣本島與離島的礁岸。幼魚常在潮池裡成群覓食。',
      'Reef shores of Taiwan and its offshore islands. Juveniles often feed in groups in tide pools.'],
    url:taxon(382614),colour:'#788b54',length:21,pull:22
  },
  {
    id:'tuna',name:'正鰹',en:'Skipjack tuna',scientific:'Katsuwonus pelamis',
    tip:['銀白色腹側有四到五條深色長紋，尾鰭像一彎新月。游得飛快的正鰹也是製作柴魚的原料。',
      'Four or five dark stripes run along the silvery lower flanks. Look for a crescent tail. This fast swimmer is also used to make dried bonito flakes.'],
    habitat:['臺灣周邊的開闊外海。晴天水溫升高時，魚群常靠近海面。',
      'Open seas around Taiwan. Schools often move towards the surface as the water warms on sunny days.'],
    url:taxon(382489),colour:'#41639e',length:56,pull:31
  },
  {
    id:'mahi',name:'鬼頭刀',en:'Mahi-mahi',scientific:'Coryphaena hippurus',
    tip:['從眼睛上方一路延伸到尾部的是一片長背鰭。成魚額頭隆起，雄魚尤其明顯，還會躍出水面追捕飛魚。',
      'One long dorsal fin runs from above the eye almost to the tail. Adults have a high forehead, especially males. They may leap after flying fish.'],
    habitat:['臺灣東部外海較多。常在海面下方，沿著漂流木或浮藻的陰影聚集。',
      'Especially common off eastern Taiwan. Schools gather near the surface in the shade of driftwood and floating seaweed.'],
    url:taxon(381638),colour:'#38a679',length:85,pull:33
  },
  {
    id:'bream',name:'黃鰭棘鯛',en:'Yellowfin seabream',scientific:'Acanthopagrus latus',
    tip:['體側有一行行細小金點。想分辨牠和黑棘鯛，可以看腹鰭和臀鰭，黃鰭棘鯛的這兩處都是亮黃色。',
      'Look for rows of tiny gold spots. To tell it apart from a black porgy, check the pelvic and anal fins. Both are bright yellow in this species.'],
    habitat:['臺灣北部、東北部與西部較常見。幼魚偏好水流平緩的河口海灣。',
      'More common off northern, northeastern and western Taiwan. Young fish favour quiet bays where fresh and salt water mix.'],
    url:taxon(382634),colour:'#c1aa63',length:23,pull:24
  },
  {
    id:'scad',name:'日本竹筴魚',en:'Japanese jack mackerel',scientific:'Trachurus japonicus',
    tip:['鰓蓋後上方有一個黑斑。沿著身體側面往尾巴看，能看到一列突起的硬鱗，叫作稜鱗。',
      'Look for a black spot near the upper rear edge of the gill cover. Follow the side towards the tail to find a row of raised, hard scales called scutes.'],
    habitat:['臺灣各地近海常見魚群。幼魚會跟著漂浮的海藻移動。',
      'Schools are common in coastal waters around Taiwan. Juveniles travel with drifting seaweed.'],
    url:taxon(381555),colour:'#4a8690',length:25,pull:22
  },
  {
    id:'seabream',name:'真鯛',en:'Red seabream',scientific:'Pagrus major',
    tip:['找找淡紅色背上的小藍點，魚長大後這些藍點會逐漸變淡。叉狀尾鰭的上緣偏黑，下緣則是白色。',
      'Look for tiny blue spots on the pink back. They fade as the fish grows. The forked tail has a dark upper rim and a white lower edge.'],
    habitat:['臺灣本島與澎湖周邊，常在大陸棚的沙泥底或岩礁附近覓食。四至六月會游向淺水區產卵。',
      'Around Taiwan and Penghu, schools forage over sand and mud on the continental shelf and near rocky reefs. They move into shallower water to spawn from April to June.'],
    url:taxon(382642),colour:'#d47b73',length:36,pull:29
  },
  {
    id:'mackerel',name:'花腹鯖',en:'Blue mackerel',scientific:'Scomber australasicus',
    tip:['銀白色的肚子上散布灰黑色小斑點，背上則有深藍色波紋。沿著第二背鰭往尾巴數，還有五片小小的離鰭。',
      'The silvery belly is dotted with dark grey specks. Wavy blue markings cross the back. Count five small finlets between the second dorsal fin and the tail.'],
    habitat:['臺灣東北部、東部與南部海域可見。春夏隨黑潮北上，秋冬再成群南下。',
      'Off northeastern, eastern and southern Taiwan. Schools follow the Kuroshio Current north in spring and summer and return south in autumn and winter.'],
    url:taxon(382493),colour:'#347e92',length:29,pull:26
  },
  {
    id:'sergeant',name:'條紋豆娘魚',en:'Indo-Pacific sergeant',scientific:'Abudefduf vaigiensis',
    tip:['從偏黃的背部往下數，可以找到五道深色直帶。胸鰭根部的上方還有一顆小黑斑。',
      'Count five dark bars running down from the yellowish back. A small black spot sits just above the base of the pectoral fin.'],
    habitat:['臺灣本島與離島的淺水岩礁和珊瑚礁。魚群會一起覓食，繁殖時雄魚在礁穴中守住地盤。',
      'Look for groups feeding over shallow rocky and coral reefs around Taiwan and its islands. Males defend crevices in the reef during the breeding season.'],
    url:taxon(382312),colour:'#d9be47',length:12,span:7,pull:19
  },
  {
    id:'tang',name:'擬刺尾鯛（藍倒吊）',en:'Palette surgeonfish',scientific:'Paracanthurus hepatus',
    tip:['黑色帶紋從眼睛後方沿背部延伸，包住胸鰭後方的橢圓藍斑。黃色尾鰭上下各鑲一道黑邊。尾柄有棘，觀察時不要碰觸。',
      'Follow the dark band behind the eye to an oval blue patch enclosed by black. Both edges of the yellow tail are dark. Look without touching, as a spine sits just before the tail.'],
    habitat:['臺灣南部、綠島和蘭嶼迎向海流的礁台。幼魚常躲在分枝珊瑚附近，成魚會在礁面上方聚集。',
      'Current-swept reef flats off southern Taiwan, Green Island and Orchid Island. Young fish shelter near branching corals, while adults gather above the reef.'],
    url:taxon(381292),colour:'#2867d1',length:18,pull:20
  },
  {
    id:'trigger',name:'尖吻棘魨',en:'Picasso triggerfish',scientific:'Rhinecanthus aculeatus',
    tip:['沿著橘色紋路從嘴角看到胸鰭下方，再找眼睛附近的藍線。背上有兩片分開的鰭，前面那片有一根粗壯的棘。',
      'Trace the orange stripe from the mouth to below the pectoral fin, then find the blue lines near the eye. The first of the two dorsal fins has a stout spine.'],
    habitat:['淺潟湖與退潮後仍在水下的礁區。牠會守護自己的地盤，適合保持距離觀察。',
      'Shallow lagoons and reefs that stay under water at low tide. This fish guards its territory, so give it space while observing it.'],
    url:taxon(382968),colour:'#af825b',length:18,pull:21
  },
  {
    id:'idol',name:'角蝶魚',en:'Moorish idol',scientific:'Zanclus cornutus',
    tip:['細長的白色飄帶是背鰭的一部分。看看向前突出的嘴，上面有一塊鑲著黑邊的黃色三角斑。',
      'The long white streamer is part of the dorsal fin. Look for a black-edged yellow triangle on top of the projecting snout.'],
    habitat:['清澈的潟湖、岩礁和珊瑚礁。常可見小群的角蝶魚穿梭其間，尋找帶殼的小動物。',
      'Clear lagoons, rocky reefs and coral reefs. Small groups often cruise among the rocks in search of tiny shelled animals.'],
    url:taxon(382693),colour:'#e9b922',length:13,pull:19
  }
];
