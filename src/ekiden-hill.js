import {CatmullRomCurve3,Vector3} from 'three';
import {footPath} from './routes.js';

// The same centreline drives the race, the switchback road and its shoulders.
// The first sample is the actual foot of the beach path, including its height.
export const hillHalfWidth=1.12;

export function hillSide(course,i){
  const a=course[i-1]??course[i],b=course[i+1]??course[i];
  return new Vector3(b.z-a.z,0,a.x-b.x).normalize();
}

export function hillCourse(){
  const beach=footPath('environment:4','beach-island:0',true,true).at(-1);
  const anchors=[
    [4.5,114.55],[11,115],[17,113.95],[20.5,111.6],[21.8,108.3],[22,103.4],
    [22.5,101],[24.2,99.1],[27,98.5],[31.8,98.5],
    [33.65,99.25],[34.4,101.05],[33.68,102.85],[31.8,103.6],[28.6,103.6],
    [26.93,104.3],[26.25,105.95],[26.95,107.6],[28.6,108.3],[31,107.94],
    [38.4,105.5],[41.8,104.95],[43.7,105.74],[44.5,107.65],
    [43.7,109.54],[41.8,110.35],[34.4,111.9],[32.7,112.6],
    [32,114.3],[32.7,116],[34.4,116.7],[37.3,116.7],[41.4,116.7]
  ];
  const spline=new CatmullRomCurve3([beach.clone(),...anchors.map(([x,z])=>new Vector3(x,beach.y,z))]);
  spline.arcLengthDivisions=800;
  const path=spline.getSpacedPoints(Math.ceil(spline.getLength()/.34));
  // Measure the shorter road edge as well as the spine. Keep both inside the
  // climb limit, and leave a level apron at the landing and finish line.
  const run=[0];
  let side=hillSide(path,0);
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],next=hillSide(path,i);
    const dx=b.x-a.x,dz=b.z-a.z;
    const inner=Math.min(-dx*side.z+dz*side.x,-dx*next.z+dz*next.x)
      -hillHalfWidth*Math.abs(side.x*next.z-side.z*next.x);
    run.push(run[i-1]+inner);
    side=next;
  }
  for(const [i,p] of path.entries()){
    const s=run[i];
    const bridge=Math.min(1,Math.max(0,(s-1.4)/12));
    p.y+=.61*bridge*bridge*(3-2*bridge)+.081*Math.max(0,Math.min(s,run.at(-1)-9)-17);
  }
  return path;
}

// Optional circuit on the level lakeshore. The entrance and exit sample
// are an exact copy of the same junction in either direction of the race.
export function lakeLoop(){
  const junction=hillCourse().at(-17);
  const curve=new CatmullRomCurve3([junction,...[
    [37.95,117.22],[40.05,118.6],[41.2,120.55],[40.55,122.49],
    [38.35,123.79],[35.34,124.02],[32.76,123.38],[31.32,121.78],
    [31.22,120.08],[32.36,118.54],[34.15,117.32]
  ].map(([x,z])=>new Vector3(x,junction.y,z))],true);
  const path=curve.getSpacedPoints(86);
  path[path.length-1].copy(junction);
  return path;
}
