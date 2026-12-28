import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWeather} from '../src/weather-effects.js';

test('Changes of wind keep clouds in place, and rain follows the new direction',()=>{
 const w=createWeather();
 w.configure({cloud:100,windDirection:90,wind:12,rain:.25});
 const rain=w.group.getObjectByName('wind-driven-rain'),focus={x:57,z:86};
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>'};
 rain.material.onBeforeCompile(shader);
 w.update(960);
 w.precipitation(960,focus,3,false);
 assert.ok(rain.visible && shader.uniforms.driftSpeed.value.x<0);
 const cloud=w.group.children.find(c=>c.isGroup && c.visible);
 const p=cloud.position.clone(),drizzle=rain.geometry.drawRange.count;
 w.configure({cloud:100,windDirection:0,wind:15,rain:6});
 w.update(960);
 assert.ok(cloud.position.equals(p));
 assert.ok(rain.geometry.drawRange.count>drizzle && shader.uniforms.driftSpeed.value.y>0);
 w.update(960.01);
 assert.ok(cloud.position.z>p.z);
 w.precipitation(961,focus,4,true);
 assert.equal(rain.visible,false);
 w.configure({code:0,rain:0});
 w.precipitation(967,focus,4,false);
 assert.equal(rain.visible,false);
});
