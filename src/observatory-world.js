import {CanvasTexture,SRGBColorSpace} from 'three';
import {earthChart} from './observatory-earth.js';
import {createObservatory} from './observatory-model.js';
import {catalog} from './observatory-catalog.js';
import {exhibitFor} from './observatory-selection.js';

export function mountExhibition(parent,invalidate){
  const chart=new CanvasTexture(earthChart());
  chart.colorSpace=SRGBColorSpace;
  const exhibition=createObservatory({texture:chart});
  parent.add(exhibition.group);
  let revision=0;
  function select(id,instant){
    revision++;
    exhibition.change(id,instant);
    invalidate();
  }
  async function refresh(){
    const current=++revision;
    const story=exhibitFor(await catalog());
    if(current===revision && story)select(story.id,true);
  }
  void refresh();
  window.addEventListener('observatory:change',refresh);
  return {select,update:exhibition.update};
}
