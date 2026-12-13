function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}
function same(a, b) {
  return JSON.stringify(canonical(a ?? null)) === JSON.stringify(canonical(b ?? null));
}
function overlapsWeek(week, start, end) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(week))) return false;
  const first = new Date(String(week) + 'T00:00:00Z');
  if (!Number.isFinite(first.getTime())) return false;
  first.setUTCDate(first.getUTCDate() + 6);
  const last = first.toISOString().slice(0, 10);
  return String(week) <= end && last >= start;
}
function termNotes(notes, term) {
  return Object.fromEntries(Object.entries(notes || {}).filter(([key]) => String(key).endsWith('-' + term)));
}

/**
 * Returns an error message when a save attempts to change academic data
 * belonging to a term that was already locked in the persisted school state.
 * Returns null when the save is safe.
 */
export function lockedTermEditError(currentClass, nextClass, currentTermDates, nextTermDates, className) {
  for (const term of [1, 2, 3]) {
    const wasLocked=currentClass?.locks?.[term]===true;
    const willBeLocked=nextClass?.locks?.[term]===true;
    if(!wasLocked&&willBeLocked){const newRange=nextTermDates?.[term]||nextTermDates?.[String(term)];if(!newRange?.start||!newRange?.end)return 'Set official start and end dates for Term '+term+' before locking '+className+'.';}
    if(!wasLocked)continue;
    const label = 'Term ' + term + ' for ' + className + ' is locked. Unlock the term before changing its records.';
    if (!nextClass) return label;
    if (!same(currentClass.marks?.[term] || {}, nextClass.marks?.[term] || {})) return label;
    if (!same(currentTermDates?.[term] || currentTermDates?.[String(term)], nextTermDates?.[term] || nextTermDates?.[String(term)])) return label;

    const range = currentTermDates?.[term] || currentTermDates?.[String(term)];
    if (range?.start && range?.end) {
      const oldDaily = currentClass.attendance || {};
      const newDaily = nextClass.attendance || {};
      const dailyDates = new Set([...Object.keys(oldDaily), ...Object.keys(newDaily)]);
      for (const date of dailyDates) {
        if (date >= range.start && date <= range.end && !same(oldDaily[date], newDaily[date])) return label;
      }

      const oldWeekly = currentClass.weeklyAttendance || {};
      const newWeekly = nextClass.weeklyAttendance || {};
      const weeks = new Set([...Object.keys(oldWeekly), ...Object.keys(newWeekly)]);
      for (const week of weeks) {
        if (overlapsWeek(week, range.start, range.end) && !same(oldWeekly[week], newWeekly[week])) return label;
      }
    }

    const oldStudents = new Map((currentClass.students || []).map(student => [String(student.id), student]));
    const newStudents = new Map((nextClass.students || []).map(student => [String(student.id), student]));
    for (const [id, oldStudent] of oldStudents) {
      const nextStudent = newStudents.get(id);
      if (!same(oldStudent.attendanceSummaries?.[term], nextStudent?.attendanceSummaries?.[term])) return label;
    }
    if (!same(termNotes(currentClass.notes, term), termNotes(nextClass.notes, term))) return label;
  }
  return null;
}
