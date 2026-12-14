(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SISAnalyticsCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const isSelected = value => (typeof value === 'number' && Number.isFinite(value)) || String(value ?? '').trim().toUpperCase() === 'AB';
  const isNotSelected = value => String(value ?? '').trim().toUpperCase() === 'NS';
  const normalize = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  function mondayWeekStart(value) {
    const date = String(value || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
    const d = new Date(date + 'T00:00:00Z');
    if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== date) return '';
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  }
  function weeklyAttendance(entries) {
    const weeks = new Map();
    const getWeek = key => {
      if (!weeks.has(key)) weeks.set(key, { weekStart: key, present: 0, absent: 0, recorded: 0, rate: null });
      return weeks.get(key);
    };
    for (const entry of entries || []) {
      const g = entry && entry.group ? entry.group : {};
      const students = Array.isArray(g.students) ? g.students : [];
      const weekly = g.weeklyAttendance || {};
      for (const [weekStart, record] of Object.entries(weekly)) {
        if (!mondayWeekStart(weekStart) || mondayWeekStart(weekStart) !== weekStart) continue;
        const days = Number(record && record.days);
        if (!Number.isInteger(days) || days < 0 || days > 7) continue;
        const row = getWeek(weekStart);
        for (const student of students) {
          const count = record && record.counts ? record.counts[student.id] : undefined;
          if (!Number.isInteger(count) || count < 0 || count > days || days === 0) continue;
          row.present += count;
          row.absent += days - count;
          row.recorded += days;
        }
      }
      for (const [date, daily] of Object.entries(g.attendance || {})) {
        const weekStart = mondayWeekStart(date);
        if (!weekStart || Object.prototype.hasOwnProperty.call(weekly, weekStart)) continue;
        const row = getWeek(weekStart);
        for (const student of students) {
          const status = daily && daily[student.id];
          if (status === 'P') { row.present++; row.recorded++; }
          else if (status === 'A') { row.absent++; row.recorded++; }
        }
      }
    }
    return Array.from(weeks.values()).sort((a, b) => a.weekStart.localeCompare(b.weekStart)).map(row => ({
      ...row,
      rate: row.recorded ? row.present * 100 / row.recorded : null
    }));
  }
  function subjectCategory(subject) {
    const s = normalize(subject);
    if (['art', 'arts', 'dancing', 'dance', 'music', 'media', 'aesthetic'].includes(s)) return 'aesthetic';
    if (['sinhala', 'english', 'tamil', 'sinhala lit', 'sinhala literature'].includes(s)) return 'languages';
    if (['economics', 'business studies', 'accounts', 'business & accounts', 'business and accounts'].includes(s)) return 'commerce';
    if (['science', 'mathematics', 'maths', 'mathamatics', 'it', 'agriculture', 'design tec', 'design technology', 'home science', 'health science'].includes(s)) return 'scienceTech';
    if (['buddhism', 'buddhisam', 'history', 'geography', 'civics', 'political science', 'buddhist civilization'].includes(s)) return 'humanities';
    return 'other';
  }
  function subjectSelection(group, subject, term) {
    let selected = 0, notSelected = 0, unconfirmed = 0;
    const students = Array.isArray(group && group.students) ? group.students : [];
    const marks = group && group.marks && group.marks[term] ? group.marks[term] : {};
    for (const student of students) {
      const value = marks[student.id] ? marks[student.id][subject] : undefined;
      if (isSelected(value)) selected++;
      else if (isNotSelected(value)) notSelected++;
      else unconfirmed++;
    }
    return { selected, notSelected, unconfirmed, total: students.length };
  }
  function classPerformance(average, threshold = 60) {
    if (average === null || average === undefined || !Number.isFinite(Number(average))) return 'no-data';
    return Number(average) >= threshold ? 'good' : 'attention';
  }
  function countBy(items, keyFn, missingLabel = 'Not recorded') {
    const result = Object.create(null);
    for (const item of items || []) {
      const raw = keyFn(item);
      const key = String(raw ?? '').trim() || missingLabel;
      result[key] = (result[key] || 0) + 1;
    }
    return result;
  }
  return { isSelected, isNotSelected, normalize, mondayWeekStart, weeklyAttendance, subjectCategory, subjectSelection, classPerformance, countBy };
});
