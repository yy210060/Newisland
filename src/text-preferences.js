import {recordArticles} from './field-records.js';
import {english} from './language.js';
import {walkNote} from './walk-notes.js';
import { weeklyIssue, watchWeeklyIssues } from './weekly-issue.js';
import { $, storeLocal } from './ui.js';
import { accessSettingsKey, applyReadingPreferences, readAccessSettings, readingPreferenceFields, watchReadingPreferences } from './reading-preferences.js';
import { addTextSelection } from './text-selection.js';
import { installPortraitAudio } from './figure-photos.js';

recordArticles(weeklyIssue);
if(english){
  const [{programStudy},{caseReading},{budgetText}]=await Promise.all([import('./program-study.js'),import('./rights-reading.js'),import('./shift-context.js')]);
  const example=document.querySelector('[data-budget-text]');
  if(example)example.outerHTML=budgetText(true);
  for(const el of document.querySelectorAll('.case-reading'))el.outerHTML=caseReading(el.dataset.case,{english,selectable:true});
  const paths=document.querySelector('.program-study');
  if(paths)paths.outerHTML=programStudy({english,selectable:true});
}

if(english)for(const note of document.querySelectorAll('[data-walk-note]')){
  note.textContent=walkNote(note.dataset.walkNote,true);
}

const form = $('#text-access-form');
const fields = $('#text-access-fields');

function refresh(settings) {
  applyReadingPreferences(settings);
  fields.innerHTML = readingPreferenceFields(settings);
}

refresh(readAccessSettings());
watchWeeklyIssues(document);
addTextSelection($('#text-content'));
void import('./observatory-reading.js').then(m=>m.refreshExhibits(english));
installPortraitAudio();
$('#text-access').hidden = false;
watchReadingPreferences(refresh);
form.addEventListener('submit', event => {
  event.preventDefault();
  const settings = { ...readAccessSettings(), size: form.elements.size.value, contrast: form.elements.contrast.checked };
  storeLocal(accessSettingsKey, settings);
  applyReadingPreferences(settings);
  $('#text-access-status').textContent = '閱讀設定已更新。';
});
