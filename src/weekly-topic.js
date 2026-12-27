import { facilityQuestions } from './facility-questions.js';
import { placesById } from './places.js';

// Choose one destination for each everyday situation, even when it relates
// to several rights. No synthetic posts, tracking or database reads.
const rotation = [
  ['park','children'], ['airport','migration'], ['office','gender'],
  ['beach','environment'], ['villa-east','housing'], ['village-store','disability'],
  ['makishi','labor'], ['school','children'], ['kokusai','migration'],
  ['red-tile-home-4','housing'], ['fire','disability'], ['village-workshop','labor']
];
const monday = Date.parse('2026-01-05T00:00:00+08:00');
const weekMs = 7*24*60*60*1000;

export function weeklyTopic(now = Date.now()) {
  const week = Math.floor((now-monday)/weekMs);
  const [id,topic] = rotation[(week%rotation.length+rotation.length)%rotation.length];
  return { topic, place:placesById.get(id).name, question:facilityQuestions[id][0] };
}
