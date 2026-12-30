// Closed lists are shared by the editor, the worker and the renderer. No
// free-form CSS, geometry or URL is persisted as part of a resident's look.
import {guestResident} from './guest-resident-looks.js';

const colors=[
  ['ocean','海霧藍','Sea mist','#6d969c'],['clay','磚瓦紅','Terracotta','#b77c69'],
  ['moss','林地綠','Forest','#6d8d61'],['plum','淡梅紫','Lilac','#9a81a5'],
  ['ochre','暖砂黃','Sand','#cea25e'],['navy','藏青','Navy','#304965'],
  ['cream','奶油白','Cream','#fae9c7'],['berry','蔓越莓','Cranberry','#ba4357'],
  ['tea','湖水綠','Lagoon','#218984'],['pink','櫻花粉','Blush','#f19799'],
  ['ink','墨黑','Ink','#302e39'],['sky','晴空','Sky','#7fb9de']
];
const field=(group,key,zh,en,options)=>({group,key,zh,en,choices:options.map(([id,zh,en,color])=>
  color?{id,zh,en,color}:{id,zh,en})});
const none=['none','無','None'];
export const lookOptions=[
  field('body','height','身高','Height',[
    ['short','小巧','Short'],['medium','中等','Medium'],['tall','高挑','Tall']]),
  field('body','body','體型','Build',[
    ['classic','勻稱','Regular'],['slim','纖細','Slender'],['chubby','圓潤','Round']]),
  field('body','skin','膚色','Skin tone',[
    ['porcelain','米白','Porcelain','#f7ccb0'],['peach','蜜桃','Peach','#ebb48e'],
    ['gold','暖杏','Apricot','#d59563'],['chestnut','栗子','Chestnut','#b27355'],
    ['walnut','胡桃','Walnut','#865642'],['cocoa','可可','Cocoa','#603e35']]),
  field('head','face','表情','Face',[
    ['sunny','微笑','Smile'],['cheeky','瞇眼笑','Big grin'],['dreamy','雀斑','Freckles'],['scamp','俏皮','Playful']]),
  field('head','eyes','瞳色','Eye colour',[
    ['umber','栗棕','Brown','#563024'],['jade','灰綠','Jade','#30645d'],
    ['blue','深海藍','Ocean','#335480'],['amber','琥珀','Amber','#995d2a'],['black','黑曜石','Onyx','#2a2731']]),
  field('head','hair','髮型','Hair',[
    ['tousled','蓬鬆短髮','Tousled'],['bob','鮑伯頭','Bob'],['curly','自然捲','Curls'],
    ['braids','雙麻花','Braids'],['buns','雙丸子','Twin buns'],['long','長直髮','Long'],
    ['ponytail','馬尾','Ponytail'],['spiky','刺蝟頭','Spikes'],['shaved','光頭','Shaved']]),
  field('head','hairColor','髮色','Hair colour',[
    ['raven','烏黑','Raven','#302831'],['sepia','深褐','Espresso','#553427'],
    ['maple','楓糖','Maple','#97512d'],['honey','蜂蜜','Honey','#c79252'],
    ['silver','銀白','Silver','#c1bfbe'],['wine','酒紅','Wine','#85313c'],
    ['marine','靛藍','Indigo','#374265'],['rose','乾燥玫瑰','Rose','#b66d77']]),
  field('clothes','top','上衣','Top',[
    ['tshirt','短袖上衣','T-shirt'],['sweater','針織衫','Sweater'],['tunic','繫帶罩衫','Tunic'],
    ['chef','雙排釦外套','Double-breasted'],['jersey','球衣','Jersey'],['cardigan','開襟外套','Cardigan']]),
  field('clothes','shirt','上衣顏色','Top colour',colors),
  field('clothes','bottom','下身','Bottoms',[
    ['pants','長褲','Trousers'],['cargo','工裝褲','Cargo'],['skirt','百褶裙','Pleated skirt']]),
  field('clothes','pants','下身顏色','Bottom colour',colors),
  field('clothes','shoes','鞋子','Shoes',[
    ['sneakers','球鞋','Sneakers'],['boots','短靴','Boots']]),
  field('clothes','shoeColor','鞋子顏色','Shoe colour',colors),
  field('extras','hat','頭飾','Headwear',[none,
    ['beanie','毛帽','Beanie'],['cap','棒球帽','Baseball cap'],['bucket','漁夫帽','Bucket hat'],
    ['beret','貝雷帽','Beret'],['bow','蝴蝶結','Bow']]),
  field('extras','glasses','眼鏡','Glasses',[none,
    ['gold','金框','Gold'],['dark','黑框','Dark'],['shades','太陽眼鏡','Sunglasses']]),
  field('extras','beard','鬍鬚','Facial hair',[none,['full','落腮鬍','Full beard']]),
  field('extras','bag','隨身包','Bag',[none,
    ['pack','後背包','Backpack'],['satchel','斜背包','Satchel'],['camera','相機','Camera']]),
  field('extras','earrings','耳飾','Earrings',[none,['stud','珍珠','Pearls'],['hoop','金環','Hoops']]),
  field('extras','accent','配件顏色','Accent',colors)
];

const fields=new Map(lookOptions.map(f=>[f.key,new Map(f.choices.map(c=>[c.id,c]))]));
export function lookTint(key,id){return fields.get(key)?.get(id)?.color;}
export function validateLook(value){
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==fields.size)return null;
  const result={};
  for(const [key,options] of fields){
    if(!Object.hasOwn(value,key)||!options.has(value[key]))return null;
    result[key]=value[key];
  }
  return result;
}

export function canDesign(person){
  return person?.kind==='resident'&&!guestResident(person);
}

// Outfit seeds belong to a resident ID, never a claim, a nickname or a page
// load. Two people with the same hobby still have their own silhouettes.
const styles={
  study:['cardigan','pants','gold','satchel','beret'],
  coast:['tshirt','cargo','shades','camera','bucket'],
  court:['jersey','cargo','none','pack','cap'],
  walk:['sweater','pants','none','pack','beanie'],
  art:['tunic','skirt','dark','camera','beret'],
  garden:['tunic','cargo','none','satchel','bucket'],
  travel:['chef','pants','none','camera','cap'],
  town:['tshirt','pants','dark','satchel','bow']
};
function style(person){
  switch(person.hobby){
    case 'school':case 'garden':case 'village-hall':return 'study';
    case 'beach':case 'harbor':return 'coast';
    case 'court':case 'village-workshop':return 'court';
    case 'lookout':case 'fire':return 'walk';
    case 'village-garden':return 'garden';
    case 'wheel':case 'village-store':return 'art';
    case 'airport':case 'market':return 'travel';
    default:return 'town';
  }
}
export function defaultLook(person){
  if(!canDesign(person))return null;
  let seed=13;
  for(const letter of person.id)seed=Math.imul(seed^letter.charCodeAt(0),16777619);
  function pick(...values){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return values[Math.floor(seed*values.length/4294967296)];
  }
  const sample=k=>pick(...fields.get(k).keys());
  const [top,bottom,glasses,bag,hat]=styles[style(person)];
  return {
    height:sample('height'),body:sample('body'),skin:sample('skin'),face:sample('face'),
    eyes:sample('eyes'),hair:pick('tousled','bob','curly','braids','buns','long','ponytail','spiky'),
    hairColor:pick('raven','sepia','maple','silver','marine','rose','wine','honey'),
    top:pick(top,top,top,'sweater','tshirt'),shirt:pick(person.outfit??'ocean',sample('shirt')),
    bottom:pick(bottom,bottom,'pants','cargo','skirt'),pants:pick('navy','ink','cream','moss','plum'),
    shoes:pick('sneakers','boots'),shoeColor:pick('cream','clay','ink','navy','berry'),
    hat:pick('none','none',hat),glasses:pick(glasses,glasses,'none'),beard:pick('none','none','none','none','full'),
    bag:person.usesWheelchair?'none':pick('none',bag,bag),earrings:pick('none','none','none','hoop','stud'),
    accent:pick('berry','cream','ochre','tea','sky')
  };
}

// Names, physical features and mobility never change with the weather.
export const occasions=['rain','cold','sport','night','swim'];
export const identityKeys=['height','body','skin','face','eyes','hair','hairColor','beard'];
const practical={bag:'none',hat:'none',earrings:'none'};
const changes={
  cold:{top:'sweater',hat:'beanie',bottom:'pants',shoes:'boots'},
  rain:{...practical,hat:'bucket',top:'chef',shirt:'ochre',bottom:'cargo',shoes:'boots'},
  sport:{...practical,top:'jersey',bottom:'cargo',shoes:'sneakers'},
  night:{...practical,top:'cardigan',bottom:'pants',pants:'cream',shoes:'sneakers',shoeColor:'cream',glasses:'none'},
  swim:{...practical,top:'jersey',shirt:'ocean',bottom:'pants',pants:'navy',shoes:'sneakers',shoeColor:'navy',glasses:'none'}
};
export function occasionLook(design,mode,wardrobe){
  if(!design||!occasions.includes(mode))return design;
  const chosen=validateLook(wardrobe?.[mode]);
  if(!chosen)return {...design,...changes[mode]};
  for(const key of identityKeys)chosen[key]=design[key];
  return chosen;
}
export function lookHeight(person){
  if(!person.design||!canDesign(person))return 1;
  return person.design.height==='short'?.936:person.design.height==='tall'?1.064:1;
}

export function designedLook(person){
  return person.design&&canDesign(person)?validateLook(person.design):null;
}
