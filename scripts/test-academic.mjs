import assert from 'node:assert/strict';
import fs from 'node:fs';

const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const app=read('www/app.js');
const sis=read('www/sis-v4.js');
const attendance=read('www/v3.js');
const analytics=read('www/analytics.js');

for(const subject of ['Buddhism','Sinhala','History','Art','Dancing','Music','Sinhala Lit','English','Science','Mathematics','IT','Agriculture','Design Tec','Home Science','Health Science','Civics','Geography','Business & Accounts','Tamil']){
  assert.ok(app.includes("'"+subject+"'"),'Grade 10/11 subject missing: '+subject);
}
for(const subject of ['Economics','Business Studies','Accounts','IT','Geography','Arts','Sinhala','Political Science','Home Science','Buddhist Civilization','Media','Dancing']){
  assert.ok(app.includes("'"+subject+"'"),'Grade 12/13 subject missing: '+subject);
}
assert.ok(app.includes("Close Term '+term+' for ALL classes"),'School-wide term lock must be present.');
assert.ok(sis.includes('window.sisUnlockTerm'),'Reasoned term unlock control must be present.');
assert.ok(sis.includes('Term Lock / Unlock History'),'Term lock history must be displayed.');
assert.ok(sis.includes('sisCustomFieldEditor(\\'students\\')')||sis.includes("sisCustomFieldEditor('students')"),'Student custom fields must be connected to the form.');
assert.ok(sis.includes("sisCustomFieldEditor('teachers')"),'Teacher custom fields must be connected to the register.');
assert.ok(attendance.includes('termAttendanceSummary'),'Term attendance calculation must be present.');
assert.ok(attendance.includes('if(changed)save();'),'Term attendance must auto-save to student profiles.');
assert.ok(analytics.includes('mobileMarksCards'),'Mobile marks report layout must be present.');
assert.ok(analytics.includes('slideRowsGrid'),'Presentation subject rows must use a readable two-column layout.');
console.log('SIS 4.2.0 subjects, academic calendar, attendance and mobile report tests passed.');
