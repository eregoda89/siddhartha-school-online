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
assert.ok(app.includes('g.locks[current]=true'),'School-wide term lock must set the persisted class lock flag.');
assert.ok(sis.includes('window.sisUnlockTerm'),'Reasoned term unlock control must be present.');
assert.ok(sis.includes('Term Lock / Unlock History'),'Term lock history must be displayed.');
assert.ok(sis.includes("sisCustomFieldEditor('students')"),'Student custom fields must be connected to the form.');
assert.ok(sis.includes("sisCustomFieldEditor('teachers')"),'Teacher custom fields must be connected to the register.');
assert.ok(attendance.includes('termAttendanceSummary'),'Term attendance calculation must be present.');
assert.ok(attendance.includes('if(changed)save();'),'Term attendance must auto-save to student profiles.');
assert.ok(analytics.includes('mobileMarksCards'),'Mobile marks report layout must be present.');
assert.ok(analytics.includes('slideMarksTable'),'Student presentation must show a subject marks table.');

import { lockedTermEditError } from '../supabase/functions/_shared/term-lock-core.mjs';
const accountUI=read('www/sis-v4.js');
const online=read('www/online.js');
const dashboard=read('www/v3.js');
const chatUI=read('www/sis-chat.js');
const exporter=read('www/sis-export.js');
const chatAPI=read('supabase/functions/school-api/index.ts');
const pkg=JSON.parse(read('package.json'));

assert.ok(app.includes('g.locks[current]=true'),'Closing a term must set the actual per-class lock flag.');
assert.ok(accountUI.includes('form id="sisAccountForm"'),'Individual staff account creation must use a real submit form.');
assert.ok(accountUI.includes('sisCaptureAccountDraft()'),'Account form drafts must survive page refreshes.');
assert.ok(accountUI.includes('active.focus({preventScroll:true})'),'Account form should restore keyboard focus after a safe re-render.');
assert.ok(accountUI.includes('sisUpdateNotificationBadge();'),'Notification polling must update the badge without rerendering the form.');
assert.ok(!accountUI.includes("sisLoadNotifications().then(()=>{render();})"),'Notification polling must not rebuild the entire page.');
assert.ok(online.includes("document.getElementById('sisAccountForm')?.reset()"),'Cloud account form should reset only after a successful save.');
assert.ok(dashboard.includes('Class-wise Summary')&&dashboard.includes("metric('ගුරුවරුන් · Teachers'"),'Principal dashboard must show staff counts and class-wise results.');
assert.ok(analytics.includes('slideMarksTable')&&analytics.includes('sl.addTable('),'Student presentations must export readable tables in HTML and PowerPoint.');
assert.ok(chatUI.includes("action: 'chat-health'")&&chatUI.includes('state.health.details'),'Staff Chat must run a backend health check and show exact failure details.');
assert.ok(chatUI.includes('state.healthUserId!==id'),'Staff Chat diagnostics must refresh when a different staff account signs in.');
assert.ok(chatAPI.includes("action === 'chat-health'"),'School API must expose the Staff Chat health check.');
assert.ok(chatAPI.includes('lockedTermEditError'),'The server must reject edits to locked term records.');
assert.equal(pkg.version,'4.2.1','Patch version must be 4.2.1.');
assert.ok(exporter.includes('Siddhartha Information System · 4.2.1'),'Printed documents must display the current SIS version.');

const lockedClass={
  locks:{1:true},
  marks:{1:{S001:{Mathematics:78}},2:{}},
  attendance:{'2026-02-02':{S001:'P'},'2026-04-06':{S001:'P'}},
  weeklyAttendance:{'2026-02-02':{days:5,counts:{S001:4}},'2026-04-06':{days:5,counts:{S001:5}}},
  students:[{id:'S001',attendanceSummaries:{1:{present:4,absent:1,rate:80}}}],
  notes:{'S001-1':'Term 1 note','S001-2':'Term 2 note'}
};
const termDates={1:{start:'2026-01-01',end:'2026-03-31'}};
assert.equal(lockedTermEditError(lockedClass,structuredClone(lockedClass),termDates,termDates,'10-A'),null,'Unchanged locked data should save.');
const changedMarks=structuredClone(lockedClass);changedMarks.marks[1].S001.Mathematics=79;
assert.match(lockedTermEditError(lockedClass,changedMarks,termDates,termDates,'10-A'),/locked/i,'Locked marks must not change.');
const changedDaily=structuredClone(lockedClass);changedDaily.attendance['2026-02-02'].S001='A';
assert.match(lockedTermEditError(lockedClass,changedDaily,termDates,termDates,'10-A'),/locked/i,'Daily attendance inside a locked term must not change.');
const changedWeekly=structuredClone(lockedClass);changedWeekly.weeklyAttendance['2026-03-30']={days:5,counts:{S001:3}};
assert.match(lockedTermEditError(lockedClass,changedWeekly,termDates,termDates,'10-A'),/locked/i,'A weekly attendance record overlapping a locked term must not change.');
const changedOutside=structuredClone(lockedClass);changedOutside.attendance['2026-04-06'].S001='A';
assert.equal(lockedTermEditError(lockedClass,changedOutside,termDates,termDates,'10-A'),null,'Attendance outside the locked term date range may change.');
const changedSummary=structuredClone(lockedClass);changedSummary.students[0].attendanceSummaries[1].rate=90;
assert.match(lockedTermEditError(lockedClass,changedSummary,termDates,termDates,'10-A'),/locked/i,'Saved term attendance summaries must not change after locking.');
const changedRange={1:{start:'2026-01-02',end:'2026-03-31'}};
assert.match(lockedTermEditError(lockedClass,structuredClone(lockedClass),termDates,changedRange,'10-A'),/locked/i,'Official date ranges for a locked term must not change.');
const unlockedClass=structuredClone(lockedClass);unlockedClass.locks={};
const noDatesLock={...structuredClone(unlockedClass),locks:{1:true}};
assert.match(lockedTermEditError(unlockedClass,noDatesLock,{}, {},'10-A'),/dates/i,'The server must reject locking a term without official dates.');

console.log('SIS 4.2.1 account UI, Principal dashboard, student tables, chat diagnostics and term-lock tests passed.');
