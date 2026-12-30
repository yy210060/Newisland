// Titles and descriptions remain usable without loading the 3D scene.
// Local units are shared by the camera targets and the ground clearings.
export const observationPlots={
  gender:[-5.95,-2.15,2.1,1.56],
  justice:[-3.45,.25,2.04,1.35],
  migration:[3.4,-3,2.75,1.62],
  disability:[3.645,-2.45,3.82,2.76],
  children:[.6,.4,2.15,3.45],
  expression:[4.6,1,2.1,1.56],
  labor:[5.15,1.95,1.94,1.2],
  indigenous:[-2.45,6.4,2.57,1.54],
  housing:[2,.6,1.94,1.2],
  environment:[-2,.4,2.1,1.56]
};

export const cityObservations={
  gender:{title:'夜歸安心步道',local:observationPlots.gender.slice(0,2),
    text:'沿著地面燈走到有求助鈴的休息處。從女性夜歸的經驗出發，試看坐著或站著的人能否看清出口、伸手求助。'},
  justice:{title:'庭前法律諮詢',local:observationPlots.justice.slice(0,2),
    text:'低櫃檯讓來訪者平視交談，側邊隔板遮住桌上的文件。走進法院前，當事人需要聽懂程序，也需要放心說明自己的處境。'},
  migration:{title:'移工多語服務站',local:observationPlots.migration.slice(0,2),
    text:'找找櫃檯上的越南文和印尼文求助指引。初到一地的人如果讀不懂契約，能否找到獨立通譯，會影響他們表達意願與申訴的機會。'},
  disability:{title:'從自動門到低底盤公車',local:observationPlots.disability.slice(0,2),
    text:'從入口沿導盲磚走到轉向點，再看車門放下的斜板。視障者需要連續的方向提示，輪椅使用者也需要平整的動線和足夠的迴轉空間。'},
  children:{title:'孩子的遊戲街',local:observationPlots.children.slice(0,2),
    text:'矮車擋把車流隔開，彩色跳格旁留有平坦的空間。規劃遊戲街時，讓孩子一起決定玩法和界線，也讓行動方式不同的孩子能參與。'},
  expression:{title:'街角獨立書店與講台',local:observationPlots.expression.slice(0,2),
    text:'書架旁的小講台朝向廣場。想想誰可以出版、選書或拿起麥克風，以及小型出版者如何讓較少被聽見的意見進入公共討論。'},
  labor:{title:'外送員休息站',local:observationPlots.labor.slice(0,2),
    text:'找出遮陽棚下的水壺、安全帽和保溫箱。高溫工作需要飲水與休息，計件或限時的工作安排也應讓人能安心停下來。'},
  indigenous:{title:'土地議題共議桌',local:observationPlots.indigenous.slice(0,2),
    text:'桌上有河流、山地和聚落的模型。討論土地利用前，應讓相關原住民族能取得資訊、依自己的方式參與決策，並尊重其知識的公開範圍。'},
  housing:{title:'社宅共享洗衣角',local:observationPlots.housing.slice(0,2),
    text:'從洗衣機旁的折衣檯和座椅觀察，社會住宅如何把家務空間延伸到公共區域。共用設備的費用、維修和使用規則也需要住戶參與決定。'},
  environment:{title:'發電屋頂與雨水回收',local:observationPlots.environment.slice(0,2),
    text:'順著太陽能板下方的集水槽，找到接進儲水桶的管線。回收雨水可用於澆灌。規劃公共設施時，也要討論誰負擔維護、誰能享有成果。'}
};
