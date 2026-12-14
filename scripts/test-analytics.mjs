import assert from 'node:assert/strict';
import fs from 'node:fs';
import core from '../www/sis-analytics-core.js';

assert.equal(core.isSelected(75), true);
assert.equal(core.isSelected('AB'), true);
assert.equal(core.isSelected('NS'), false);
assert.equal(core.isNotSelected('NS'), true);
assert.equal(core.mondayWeekStart('2026-12-16'), '2026-12-14');
assert.equal(core.mondayWeekStart('bad-date'), '');
assert.equal(core.subjectCategory('Art'), 'aesthetic');
assert.equal(core.subjectCategory('Dancing'), 'aesthetic');
assert.equal(core.subjectCategory('Music'), 'aesthetic');
assert.equal(core.subjectCategory('Economics'), 'commerce');
assert.equal(core.classPerformance(65), 'good');
assert.equal(core.classPerformance(42), 'attention');
assert.equal(core.classPerformance(null), 'no-data');

const summary=core.subjectSelection({
  students:[{id:'S1'},{id:'S2'},{id:'S3'},{id:'S4'}],
  marks:{1:{S1:{Art:80},S2:{Art:'AB'},S3:{Art:'NS'},S4:{}}}
},'Art',1);
assert.deepEqual({...summary},{selected:2,notSelected:1,unconfirmed:1,total:4});

const weeks=core.weeklyAttendance([
  {group:{
    students:[{id:'S1'},{id:'S2'}],
    weeklyAttendance:{'2026-12-14':{days:5,counts:{S1:4,S2:2}}},
    attendance:{'2026-12-15':{S1:'A',S2:'A'}}
  }},
  {group:{students:[{id:'S3'},{id:'S4'}],attendance:{'2026-12-14':{S3:'P',S4:'A'}}}}
]);
assert.equal(weeks.length,1);
assert.equal(weeks[0].present,7);
assert.equal(weeks[0].absent,5);
assert.equal(weeks[0].recorded,12);
assert.equal(weeks[0].rate,7/12*100);

const ui=fs.readFileSync(new URL('../www/sis-analytics.js',import.meta.url),'utf8');
const sis=fs.readFileSync(new URL('../www/sis-v4.js',import.meta.url),'utf8');
assert.ok(ui.includes('religionOf')&&ui.includes('subjectCountTable'),'School analytics must include religion and subject selection analysis.');
assert.ok(ui.includes('sisSearchKind')&&ui.includes('nonacademic'),'Advanced search must include student, teacher and non-academic staff datasets.');
assert.ok(ui.includes('classComparisonHtml')&&ui.includes('පන්ති සංසන්දනාත්මක වාර්තාව'),'Principal dashboard must include a class comparison table.');
assert.ok(ui.includes("staff.filter(x => x.staffCategory === 'teaching')")&&ui.includes("statCard('මුළු කාර්ය මණ්ඩලය'"),'Dashboard must report teaching and total staff counts.');
assert.ok(ui.includes("const genders = [...new Set(allStudentRows()")&&ui.includes('Parent / Guardian'),'Search must use recorded gender options and show guardian/contact details.');
assert.ok(sis.includes("schoolAnalytics: () => window.SISAnalytics"),'School Analytics must be reachable from SIS navigation.');
assert.ok(sis.includes("Religion<input id=\"sisStudentReligion\""),'Student records must support religion data.');
console.log('SIS 4.3.0 school analytics and attendance aggregation tests passed.');
