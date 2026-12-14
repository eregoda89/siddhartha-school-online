import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calculateShortLeaveHours } from '../supabase/functions/_shared/leave-core.mjs';

assert.equal(calculateShortLeaveHours('08:00','09:00'),1);
assert.equal(calculateShortLeaveHours('08:15','09:00'),0.75);
assert.throws(()=>calculateShortLeaveHours('09:00','08:00'),/later/);
assert.throws(()=>calculateShortLeaveHours('08:00','09:01'),/maximum of 1 hour/);
assert.throws(()=>calculateShortLeaveHours('25:00','25:30'),/valid/);
const api=fs.readFileSync(new URL('../supabase/functions/school-api/index.ts',import.meta.url),'utf8');
assert.ok(api.includes("profileRow.staff_category !== 'non_academic'"),'Non-academic staff leave access must be checked by the API.');
assert.ok(api.includes('calculateShortLeaveHours(startTime, endTime)'),'Staff leave submit must use tested time validation.');
assert.ok(api.includes('calculateShortLeaveHours(startTime,endTime)'),'Principal-created leave records must use tested time validation.');
console.log('SIS 4.3.0 staff leave validation tests passed.');
