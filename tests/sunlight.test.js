import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,HemisphereLight,Vector3} from 'three';
import {atmosphere,applySunlight,streetSun,windowSun} from '../src/atmosphere.js';
import {skyState} from '../src/sky-clock.js';
import {materialFor} from '../src/materials.js';

test('reflected sunlight and projected shade use the same clock and bearing in all budgets',()=>{
  const sun=new DirectionalLight(), hemi=new HemisphereLight();
  const light=(hour,weather={},x=1)=>{
    const air=atmosphere(skyState(Date.parse('2026-12-21T'+hour+':00+08:00'),weather),weather);
    applySunlight(air,new Vector3(x,.55,.25).normalize(),hemi,sun);
    return {sun:streetSun.value.clone(),glass:windowSun.value.clone(),radius:sun.shadow.radius};
  };
  const day=light('10:00'), wet=light('10:00',{code:61,cloud:95});
  const late=light('17:55',{},-1),dark=light('22:00');
  assert.ok(day.sun.x>0 && late.sun.x<0 && late.glass.x<0);
  assert.ok(wet.radius>day.radius && day.sun.z>wet.sun.z);
  assert.ok(late.glass.z>day.glass.z && dark.glass.w===0);
  const shader={fragmentShader:'#include <opaque_fragment>',uniforms:{}};
  materialFor('glass').onBeforeCompile(shader);
  assert.equal(shader.uniforms.windowSun,windowSun);
  assert.ok(shader.fragmentShader.includes('glint'));
});

test('sunset extends projected shade without changing the direction of the sun or moon',()=>{
  const sun=new DirectionalLight(),hemi=new HemisphereLight(),direction=new Vector3(-1,.29,.21).normalize();
  const air=atmosphere(skyState(Date.parse('2026-12-21T17:55:00+08:00'),{}),{});
  applySunlight({...air,slope:.31,warmth:0},direction,hemi,sun);
  const baseline=streetSun.value.x;
  applySunlight({...air,slope:.31},direction,hemi,sun);
  assert(streetSun.value.x<baseline);
  assert(Math.abs(streetSun.value.y/streetSun.value.x+.21)<.00001);
  applySunlight({...air,slope:.31,dark:1},direction,hemi,sun);
  assert.equal(streetSun.value.x,baseline);
});
