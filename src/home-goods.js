export const shops = { tower:'台北 101 商場', 'village-store':'紅瓦村店', 'souvenir-shop':'潮港海陶工坊' };
export const slots = { bed:'床單', wall:'牆面', sofa:'沙發', display:'展示櫃' };
export const goods = [
  ['indigo','bed','靛藍織紋',12,'tower','#42578b'],
  ['linen','bed','杏桃亞麻',10,'village-store','#db8d71'],
  ['sea','bed','海鹽薄荷',14,'souvenir-shop','#5caa9c'],
  ['mist','wall','霧藍灰',16,'tower','#accad7'],
  ['leaf','wall','抹茶綠',14,'village-store','#b0c392'],
  ['shell','wall','貝殼粉',15,'souvenir-shop','#edbdac'],
  ['velvet','sofa','深藍絨布雙人座',32,'tower','#35567b'],
  ['rattan','sofa','藤編木扶手椅',26,'village-store','#d7a561'],
  ['coral','sofa','珊瑚紅軟座',28,'souvenir-shop','#c76e61'],
  ['planet','display','星環夜燈',22,'tower','#e8b858'],
  ['herbs','display','香草盆栽',12,'village-store','#608859'],
  ['tea','display','陶製茶具',18,'souvenir-shop','#508a90']
].map(([id,slot,name,price,shop,color])=>({id,slot,name,price,shop,color}));
export const good = id => goods.find(item => item.id===id);
export const favorite = (person,item) => item && (item.id === 'herbs' && ['park','garden','village-garden','lookout'].includes(person.hobby)
  || item.id === 'tea' && ['market','village-store','village-hall'].includes(person.hobby)
  || item.slot === ['bed','wall','sofa','display'][Number(person.id.slice(-2))%4]);
