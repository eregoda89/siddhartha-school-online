export const ALLOWED_CLASSES = Object.freeze([
  '6-A','6-B','7-A','7-B','8-A','8-B','9-A','9-B',
  '10-A','10-B','11-A','11-B','12-Arts','12-Commerce','13-Arts','13-Commerce'
]);

const STAFF_ROLES = new Set(['admin', 'principal', 'class_teacher', 'teacher', 'assistant']);
const MANAGER_ROLES = new Set(['admin', 'principal']);

export function normalizeChatGroup(groupType, className, allowedClasses = ALLOWED_CLASSES) {
  const type = String(groupType || '').trim().toLowerCase();
  if (type === 'school') {
    return { groupType: 'school', className: null, groupKey: 'school', label: 'Whole School' };
  }
  if (type === 'class') {
    const name = String(className || '').trim();
    if (!allowedClasses.includes(name)) throw new Error('Choose a valid class group.');
    return { groupType: 'class', className: name, groupKey: 'class:' + name, label: name };
  }
  throw new Error('Choose a valid chat group.');
}

export function canAccessChatGroup(profile, group) {
  if (!profile || profile.active === false || !STAFF_ROLES.has(String(profile.role || '').toLowerCase())) return false;
  const role = String(profile.role || '').toLowerCase();
  if (MANAGER_ROLES.has(role)) return true;
  if (group?.groupType === 'school') return true;
  return group?.groupType === 'class' &&
    Array.isArray(profile.classes) &&
    profile.classes.includes(group.className);
}

export function canManageChatGroup(profile, group) {
  if (!profile || profile.active === false) return false;
  const role = String(profile.role || '').toLowerCase();
  if (MANAGER_ROLES.has(role)) return true;
  return role === 'class_teacher' &&
    group?.groupType === 'class' &&
    Array.isArray(profile.classes) &&
    profile.classes.includes(group.className);
}

export function validateChatMessage(value, hasAttachment = false) {
  const message = String(value || '').trim();
  if (message.length > 4000) throw new Error('Messages cannot exceed 4000 characters.');
  if (!message && !hasAttachment) throw new Error('Write a message or attach a file.');
  return message;
}

const ATTACHMENT_TYPES = Object.freeze({
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
});

export function sanitizeAttachment(fileName, mimeType, size) {
  const original = String(fileName || '').trim();
  const extension = original.toLowerCase().match(/\.[a-z0-9]{1,8}$/)?.[0] || '';
  const canonicalMime = ATTACHMENT_TYPES[extension];
  if (!canonicalMime) throw new Error('This file type is not allowed.');
  const bytes = Number(size);
  if (!Number.isInteger(bytes) || bytes < 1 || bytes > 5 * 1024 * 1024) {
    throw new Error('Attachments must be smaller than 5 MB.');
  }
  const suppliedMime = String(mimeType || '').toLowerCase().trim();
  if (suppliedMime && suppliedMime !== 'application/octet-stream' && suppliedMime !== canonicalMime) {
    throw new Error('The file type does not match its extension.');
  }
  const safeName = original
    .replace(/[\\/]/g, '_')
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/^\.+/, '')
    .slice(-120);
  if (!safeName || safeName === extension) throw new Error('Enter a valid file name.');
  return { fileName: safeName, mimeType: canonicalMime, size: bytes };
}
