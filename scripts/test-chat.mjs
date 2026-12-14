import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ALLOWED_CLASSES,
  normalizeChatGroup,
  canAccessChatGroup,
  canManageChatGroup,
  validateChatMessage,
  sanitizeAttachment
} from '../supabase/functions/_shared/chat-core.mjs';

const school = normalizeChatGroup('school');
const class10A = normalizeChatGroup('class', '10-A');
assert.equal(school.groupKey, 'school');
assert.equal(class10A.groupKey, 'class:10-A');
assert.equal(ALLOWED_CLASSES.includes('13-Commerce'), true);
assert.throws(() => normalizeChatGroup('class', '99-Z'), /valid class/);

const admin = { role: 'admin', active: true, classes: [] };
const principal = { role: 'principal', active: true, classes: [] };
const classTeacher = { role: 'class_teacher', active: true, classes: ['10-A'] };
const teacherOtherClass = { role: 'teacher', active: true, classes: ['9-B'] };
const inactiveTeacher = { role: 'teacher', active: false, classes: ['10-A'] };
const unknownRole = { role: 'student', active: true, classes: ['10-A'] };

assert.equal(canAccessChatGroup(admin, class10A), true);
assert.equal(canAccessChatGroup(principal, school), true);
assert.equal(canAccessChatGroup(classTeacher, class10A), true);
assert.equal(canAccessChatGroup(classTeacher, school), true);
assert.equal(canAccessChatGroup(teacherOtherClass, class10A), false);
assert.equal(canAccessChatGroup(inactiveTeacher, class10A), false);
assert.equal(canAccessChatGroup(unknownRole, class10A), false);
assert.equal(canManageChatGroup(admin, school), true);
assert.equal(canManageChatGroup(classTeacher, class10A), true);
assert.equal(canManageChatGroup(classTeacher, school), false);
assert.equal(canManageChatGroup(teacherOtherClass, class10A), false);

assert.equal(validateChatMessage('  Hello staff  '), 'Hello staff');
assert.equal(validateChatMessage('', true), '');
assert.throws(() => validateChatMessage(''), /Write a message/);
assert.throws(() => validateChatMessage('x'.repeat(4001)), /4000/);

const file = sanitizeAttachment('meeting notes.pdf', 'application/pdf', 1024);
assert.equal(file.fileName, 'meeting_notes.pdf');
assert.equal(file.mimeType, 'application/pdf');
assert.throws(() => sanitizeAttachment('script.exe', 'application/octet-stream', 100), /not allowed/);
assert.throws(() => sanitizeAttachment('notes.pdf', 'image/png', 100), /does not match/);
assert.throws(() => sanitizeAttachment('notes.pdf', 'application/pdf', 5 * 1024 * 1024 + 1), /5 MB/);

const chatUI = fs.readFileSync(new URL('../www/sis-chat.js', import.meta.url), 'utf8');
assert.ok(chatUI.includes('state.health?.hint') && !chatUI.includes('state.error = health.hint'), 'Chat health failure must not reference an out-of-scope variable.');
assert.ok(chatUI.includes('SISChat.updateDraft') && chatUI.includes('state.draft = message'), 'Chat text drafts must survive failed sends.');
console.log('SIS 4.3.0 chat authorization, health-check and draft-preservation tests passed.');
