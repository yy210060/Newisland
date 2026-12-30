// This catalogue also runs in the save validator. Dimensions are occupied
// width, depth and height in suite units. Persist stable keys only. Numbering
// within each category is append-only so existing layouts survive additions.
export const categories={
  bed:{name:'床具',en:'Beds'},seat:{name:'沙發與座椅',en:'Seating'},
  table:{name:'桌子',en:'Tables'},storage:{name:'收納家具',en:'Storage'},
  lamp:{name:'燈具',en:'Lighting'},appliance:{name:'家電',en:'Appliances'},
  plant:{name:'植栽',en:'Plants'},wall:{name:'牆面裝飾',en:'Wall art'},
  object:{name:'生活小物',en:'Housewares'},hobby:{name:'興趣收藏',en:'Hobbies'},
  pet:{name:'寵物用品',en:'Pet supplies'}
};
export const palettes=[
  ['muji','日式無印','Light oak','f7f0dc','d2b389','e5d7ba','b58458','7c996e'],
  ['nordic','北歐晨霧','Nordic','e1edee','c9b39d','8ab2bc','b48161','418998'],
  ['cream','韓系奶油','Cream','fff1de','e3c29e','fff7e8','cb9571','dc9277'],
  ['luxe','現代輕奢','Modern luxe','dfd7d0','e8dcd4','916866','694638','ab7139'],
  ['loft','工業閣樓','Industrial','b67861','999b9d','768796','734b37','365162'],
  ['taiwan','台灣老宅','Taiwan town house','e4dbb8','a9b7a9','759780','794633','387868'],
  ['tatami','日式和室','Tatami','f4e6c9','c5b973','e5b998','835435','545e46'],
  ['coast','海岸度假','Seaside','f7f2df','e0bc8c','9ad9dd','c38c58','1984a1'],
  ['forest','森林自然','Woodland','d1dbbe','b9926c','e6ce9c','78492d','357953'],
  ['gaming','電競科技','Arcade','353857','696685','244560','37354e','459dde'],
  ['art','文青藝術','Art studio','f0dec1','c18e60','cf9551','864e32','bb5444'],
  ['pastel','可愛療癒','Pastel','fee4e4','e3baab','c6b1e1','c5827d','ca7096']
].map(([id,name,en,wall,floor,curtain,wood,accent])=>({
  id,name,en,wall:'#'+wall,floor:'#'+floor,curtain:'#'+curtain,wood:'#'+wood,accent:'#'+accent
}));

export const furnishings=[];
const counts={};
function add(category,dimensions,action,names,mount='floor',surface=0,seat=0){
  const [w,d,h]=dimensions;
  for(const label of names){
    const [name,en]=label.split('|');
    const variant=counts[category]=(counts[category]??0)+1;
    furnishings.push({id:category+variant,variant,name,en,category,w,d,h,action,mount,
      surface,seat,tabletop:mount==='surface'||mount==='either',wall:mount==='wall'});
  }
}
const bed=(h,...names)=>add('bed',[1.66,2.35,h],'sleep',names,'floor',0,.34);
bed(.79,'櫸木格柵床|Beech slat bed','雪原軟墊床|Fjord bolster bed');
bed(.88,'奶霜雲朵床|Cloud bed','菱格絎縫床|Quilted velvet bed');
bed(.96,'黑鐵圓柱床|Iron spindle bed','花窗柚木床|Teak lattice bed');
bed(.52,'蒲草地鋪|Rush futon');
bed(.83,'帆布度假床|Linen cabana bed','杉木樹枝床|Cedar lodge bed');
bed(1.04,'光帶機艙床|Neon pod bed','拼布閱讀床|Patchwork bed','兔耳兒童床|Bunny bed');
add('bed',[1.21,2.23,.77],'sleep',['抽屜單人床|Single drawer bed'],'floor',0,.34);
add('bed',[2.18,2.38,.92],'sleep',['雙人旅宿床|Double hotel bed'],'floor',0,.34);
add('bed',[1.39,2.35,1.91],'sleep',['上層收納架高床|Loft bed with upper rack'],'floor',0,.34);
add('bed',[1.95,2.36,1.96],'sleep',['紗帳四柱床|Canopy bed'],'floor',0,.34);

add('seat',[1.84,.85,.82],'sit',[
  '燕麥木扶手椅|Oat sofa','森林雙人椅|Birch loveseat','奶油曲線沙發|Scallop sofa',
  '絲絨金腳沙發|Brass velvet sofa','牛皮鉚釘沙發|Riveted leather sofa','藤編老沙發|Vintage cane sofa',
  '障子和風長椅|Shoji settee','度假條紋椅|Deck stripe sofa','原木小屋長凳|Log bench',
  '賽道包覆沙發|Racing sofa','跳色拼接沙發|Collage sofa','蜜桃花瓣沙發|Blossom sofa'
],'floor',0,.34);
add('seat',[.59,.59,.78],'sit',[
  '曲木餐椅|Bentwood chair','叉背餐椅|Crossback chair','金屬線椅|Wire chair',
  '方背辦公椅|Task chair','橡木梯背椅|Ladder chair','軟布旋轉椅|Swivel chair'
],'floor',0,.34);
add('seat',[.83,.86,.99],'sit',['賽車電競椅|Gaming chair','復古搖椅|Rocking chair','高背閱讀椅|Wing chair'],'floor',0,.34);
add('seat',[.88,.83,.67],'sit',['懶骨頭|Bean bag','南瓜抱椅|Pumpkin armchair'],'floor',0,.29);
add('seat',[.55,.55,.34],'sit',['三腳木凳|Tripod stool','鈕扣腳凳|Button pouf'],'floor',0,.34);

add('table',[1.54,.74,.76],'computer',[
  '橡木書桌|Oak writing desk','雙屜工作桌|Twin drawer desk','斜腳製圖桌|Trestle desk',
  '鋼管電競桌|Gaming desk','玻璃會議桌|Glass desk','藤面長書桌|Rattan desk'
],'floor',.76);
add('table',[1.46,.82,.73],'meal',[
  '長板餐桌|Plank table','方柱餐桌|Pedestal table','櫻木圓角餐桌|Cherry table',
  '十字腳餐桌|X frame table','磁磚餐桌|Tile table','雙色餐桌|Two tone table'
],'floor',.73);
add('table',[1.15,.64,.44],'coffee',['雙層茶几|Two tier coffee table','橢圓茶几|Oval coffee table','竹編茶桌|Bamboo tea table'],'floor',.44);
add('table',[.61,.54,.57],'collect',['床頭抽屜桌|Bedside table','黃銅小圓桌|Brass side table','彎板邊桌|Bent side table'],'floor',.57);
add('table',[1.31,.71,1.38],'mirror',['拱門梳妝台|Arch vanity','燈泡化妝台|Lighted vanity']);

add('storage',[1.39,.63,1.98],'change',['雙開衣櫥|Double wardrobe','百葉衣櫥|Louvered wardrobe','開放衣架|Open clothes rail']);
add('storage',[1.16,.37,1.82],'read',['彩色圖書櫃|Library','方格書櫃|Cube shelves','斜梯書架|Ladder shelves','雜誌立架|Magazine rack','雙門藏書櫃|Book cabinet']);
add('storage',[1.35,.5,.87],'collect',['玻璃展示櫃|Curio cabinet','藤編邊櫃|Cane sideboard','黑鐵展示架|Steel rack','柚木長斗櫃|Teak drawers'],'floor',.87);
add('storage',[.95,.49,1.1],'collect',['藥局百寶櫃|Apothecary chest','懷舊唱片架|Vinyl shelf','雙門鞋櫃|Shoe cabinet','工具零件櫃|Tool drawers'],'floor',1.1);
add('storage',[.74,.62,.57],'collect',['皮革旅行箱|Leather trunk','木條收納箱|Slat crate','提把玩具箱|Toy chest','露營折疊箱|Camping crate'],'floor',.57);
add('storage',[.67,.53,1.54],'collect',['三層推車|Utility cart','轉角展示塔|Corner tower','金屬置物櫃|School locker']);
add('storage',[1.21,.28,.56],'collect',['懸吊壁櫃|Hanging cabinet','山屋壁架|Cabin shelf'],'wall');

add('lamp',[.52,.52,1.6],'light',['三腳立燈|Tripod lamp','工坊落地燈|Studio floor lamp','雙球立燈|Twin globe lamp','和紙柱燈|Paper floor lantern']);
add('lamp',[.35,.35,.49],'light',[
  '綠罩銀行燈|Banker lamp','蘑菇桌燈|Mushroom lamp','閱讀檯燈|Reading lamp','稻草編織燈|Straw lamp',
  '乳白球燈|Milk globe','方框夜燈|Box light','小熊夜燈|Bear night light','露營提燈|Camping lantern',
  '油燈|Oil lamp','水晶鹽燈|Salt crystal'
],'either');
add('lamp',[.72,.72,.84],'light',['黃銅吊燈|Brass pendant','竹籠吊燈|Bamboo pendant','星球吊燈|Planet light','北歐碟燈|Saucer pendant','三連吊燈|Triple pendant','水晶枝燈|Chandelier'],'ceiling');
add('lamp',[.48,.22,.57],'light',['船艙壁燈|Porthole lamp','燭台壁燈|Candle sconce','菱形壁燈|Diamond lamp','燈籠壁燈|Lantern sconce','光柵壁燈|Fin lamp'],'wall');

add('appliance',[.98,.26,.62],'tv',['薄框電視|Flat TV','復古映像管電視|Retro tube TV'],'either');
add('appliance',[.68,.38,.49],'computer',['桌上型電腦|Desktop computer','筆記型電腦|Laptop'],'either');
add('appliance',[.74,.77,1.75],'fridge',['雙層冰箱|Freezer fridge','對開門冰箱|French door fridge']);
add('appliance',[.4,.36,.44],'coffee',['義式咖啡機|Espresso machine','滴漏咖啡機|Drip brewer','電熱水壺|Electric kettle','電子鍋|Rice cooker'],'either');
add('appliance',[.68,.45,.45],'meal',['微波爐|Microwave','小烤箱|Toaster oven','雙口電爐|Double hob'],'either');
add('appliance',[.63,.63,1.03],'inspect',['滾筒洗衣機|Front load washer','上掀洗衣機|Top load washer','飲水機|Water dispenser','空氣清淨機|Air purifier','立扇|Pedestal fan']);
add('appliance',[.56,.34,.36],'inspect',['手提收音機|Radio','木質音響|Hi-fi','唱盤|Record player','桌上電風扇|Table fan','投影機|Projector'],'either');
add('appliance',[1.1,.29,.35],'inspect',['冷氣機|Air conditioner'],'wall');
add('appliance',[.94,.43,.68],'aquarium',['礁岩海水缸|Reef aquarium'],'either');

add('plant',[.70,.70,1.35],'plant',['龜背芋|Monstera','琴葉榕|Fiddle leaf fig','散尾葵|Areca palm','橄欖樹|Olive tree','巴西木|Corn plant','沙漠仙人掌|Saguaro']);
add('plant',[.38,.38,.46],'plant',[
  '白鶴芋|Peace lily','圓葉椒草|Peperomia','黃金葛|Pothos','虎尾蘭|Snake plant','富貴竹|Lucky bamboo',
  '兔耳仙人掌|Bunny cactus','金琥|Golden barrel','石蓮花|Echeveria','蘆薈|Aloe','翡翠木|Jade plant',
  '薄荷|Mint','羅勒|Basil','迷迭香|Rosemary','薰衣草|Lavender','鬱金香|Tulips',
  '小雛菊|Daisies','向日葵|Sunflowers','蝴蝶蘭|Moth orchid','繡球花|Hydrangea','紅掌|Anthurium',
  '真柏盆景|Juniper bonsai','楓樹盆栽|Japanese maple','蕨類苔球|Fern kokedama','銅錢草水盆|Pennywort bowl'
],'either');

add('wall',[1.13,.09,.78],'inspect',[
  '山霧版畫|Misty hills','冬日松林|Winter grove','落日剪影|Coral sunset','金色月相|Gold moon phases',
  '都會天際線|Skyline','台灣花磚|Taiwan tiles','富士遠景|Distant Fuji','帆影海報|Sailing print',
  '山居小屋|Forest cabin','像素銀河|Pixel galaxy','色塊拼貼|Shape collage','雲上彩虹|Cloud rainbow'
],'wall');
add('wall',[.84,.14,1.02],'mirror',['藤編圓鏡|Woven mirror','枇杷木方鏡|Loquat mirror','拱頂掛鏡|Arch mirror'],'wall');
add('wall',[.67,.13,.81],'inspect',['圓掛鐘|Round clock','方掛鐘|Square clock','布穀鐘|Cuckoo clock','鐘擺掛鐘|Pendulum clock'],'wall');
add('wall',[1.24,.16,.91],'collect',['甜蜜相片牆|Photo grid','拍立得吊繩|Photo line','軟木留言板|Cork board','木頭洞洞板|Pegboard','小工具吊板|Tool board','旅行紀念章|Travel pins'],'wall');
add('wall',[.92,.12,.96],'inspect',['直式書畫|Hanging scroll','編結掛毯|Macrame','幾何織毯|Woven tapestry','貓咪剪影|Cat print','枝葉標本|Pressed leaves','三角彩旗|Bunting','紙扇掛飾|Paper fan','春聯掛飾|Spring couplet'],'wall');
add('wall',[2.2,.17,1.75],'curtain',['雙幅落地簾|Drapes','捲式百葉簾|Roller blinds'],'wall');

add('object',[.28,.24,.23],'inspect',[
  '釉色馬克杯|Glazed mug','壺承茶盞|Teacups','咖啡濾杯|Pour over','和風茶壺|Clay teapot','玻璃水杯|Water glass',
  '鬧鐘|Alarm clock','小相框|Photo frame','擴香瓶|Reed diffuser','香氛蠟燭|Scented candle','貝殼碟|Shell dish'
],'either');
add('object',[.45,.31,.28],'meal',['熱湯碗|Soup bowl','麵包籃|Bread basket','綜合果盤|Fruit bowl','曲奇餅乾罐|Cookie jar','餐具托盤|Cutlery tray','壽司盤|Sushi platter','檸檬水壺|Lemon pitcher','便當盒|Bento','奶油蛋糕|Butter cake','雙色調味罐|Condiments'],'either');
add('object',[.36,.29,.33],'inspect',['小鬧鈴電話|Rotary phone','抽取式面紙|Tissue box','陶瓷花瓶|Flower vase','小木鐘|Mantel clock','沙漏|Hourglass','復古手電筒|Flashlight','熨斗|Clothes iron','銅製燭台|Candlestick','玻璃雪球|Snow globe','線香座|Incense holder'],'either');
add('object',[.49,.38,.48],'inspect',['摺好毛巾|Folded towels','隨身提袋|Tote bag','藤編衣籃|Laundry hamper','圓形抱枕|Round cushion','方形靠墊|Square cushion','毛絨毯|Rolled throw','格紋拖鞋|Plaid slippers','木屐|Wooden sandals','雨傘筒|Umbrella stand','腳踏垃圾桶|Pedal bin']);
add('object',[1.84,1.23,.023],'inspect',['菱紋地毯|Diamond rug','海浪條毯|Wave rug','羊毛圓毯|Wool rug','編草席|Woven mat','棋盤地毯|Checker rug','雲朵腳墊|Cloud rug'],'rug');
add('object',[.29,.25,.27],'inspect',['彩色筆筒|Pencil cup','金屬澆花壺|Watering can','手作針線盒|Sewing box','郵件分格盒|Letter caddy'],'either');

add('hobby',[.53,.32,.43],'collect',['飛機模型|Model airplane','帆船模型|Model sailboat','漁船模型|Model fishing boat','摩天輪模型|Mini Ferris wheel','消防車模型|Model fire engine','單車模型|Model bicycle','夜市餐車模型|Mini food stand','山林模型|Mountain diorama','望遠鏡|Telescope','古董相機|Vintage camera'],'either');
add('hobby',[.45,.35,.39],'read',['精裝人權讀本|Rights reader','開卷筆記本|Open journal','漫畫套書|Comic set','地球儀|Globe','博物館畫冊|Art books'],'either');
add('hobby',[.48,.42,.43],'collect',['足球|Football','籃球|Basketball','排球|Volleyball','棒球手套|Baseball glove','保齡球|Bowling ball','跳棋盤|Checkers','西洋棋盤|Chess','隨身遊戲機|Game console','迷你積木城|Block castle','獎盃|Trophy'],'either');
add('hobby',[.76,.57,1.47],'collect',['木吉他|Acoustic guitar','電吉他|Electric guitar','大提琴|Cello','畫架|Painting easel','衝浪板|Surfboard','釣竿架|Fishing rods','滑板|Skateboard','三腳相機|Camera on tripod']);
add('hobby',[1.41,.64,1.04],'collect',['直立鋼琴|Upright piano','電子琴|Keyboard']);

add('pet',[.82,.77,.55],'pet',['毛氈貓窩|Felt cat cave','毛絨狗床|Plush dog bed','藤編睡籃|Wicker basket','貓吊床|Cat hammock','小帳棚|Pet tent','寵物推車|Pet stroller','有頂砂盆|Covered litter box','透氣提籃|Travel carrier']);
add('pet',[.55,.46,.34],'pet',['雙碗餐架|Double feeder','陶瓷水盆|Water bowl','循環飲水機|Drinking fountain','自動餵食器|Food dispenser','毛線球|Yarn ball','小老鼠玩具|Mouse toy','羽毛逗貓棒|Feather wand','爪印抓板|Scratch pad']);
add('pet',[.93,.78,1.55],'pet',['樹屋跳台|Treehouse tower','雙層跳台|Two tier tower','劍麻抓柱|Sisal post','貓咪樓梯|Cat steps']);

export const furnishingById=new Map(furnishings.map(item=>[item.id,item]));
