import { groundById, ranges } from './islands.js';

// Keep the visual destinations separate from the resident facility network.
// center, eye and target are local to each terrain. fit is the extent of
// the site to keep below the banner in the orthographic map.
export const rangeViews = {
  qixing: {
    pin:[6.9,12.3,-7.41],
    name:'九份茶樓', color:'#c66043', caption:'山城老街與茶樓',
    center:[3,8.9,-7.4], fit:[21.3,14.6], direction:[44,72,92],
    eye:[4.45,11.2,.63], target:[5.94,8.86,-6.96], fov:53
  },
  shamao: {
    pin:[-5.1,11.2,-1.69],
    name:'烏來瀑布', color:'#448781', caption:'溪谷棧道與纜車',
    center:[0,7.5,1.87], fit:[19.8,16.5], direction:[-86,147,63],
    eye:[-4.32,6.61,5.24], target:[3.05,6.39,4.98], fov:71
  },
  hehuan: {
    pin:[5.63,13.46,4.17],
    name:'合歡山武嶺', color:'#918240', caption:'高山公路與觀景台',
    center:[2.2,8.65,4.15], fit:[12.8,10.8], direction:[61,62,98],
    eye:[8.3,16.9,15.15], target:[3.1,9.96,3.99], fov:49
  },
  tashan: {
    pin:[-.16,10.07,11.68],
    name:'阿里山車站', color:'#397662', caption:'森林鐵路與神木步道',
    center:[.7,7.43,12.04], fit:[15.8,12.7], direction:[31,66,105],
    eye:[3.53,10.98,21.02], target:[.98,7.89,12.6], fov:56
  }
};

export const trailView = {
  center:[2.4,2.53,5.88], fit:[7.69,6.35], direction:[55,62,100],
  eye:[6.33,4.71,9.49], target:[2.4,2.63,5.67], fov:53
};

export const scenicViews = new Map([
  ...ranges.map(island => [island.profile, { ...rangeViews[island.profile], island }]),
  ['lookout', { ...trailView, island:groundById.get('leisure-island') }]
]);
