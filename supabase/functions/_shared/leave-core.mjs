export function validISODate(value) {
  const time = String(value || '');
  if (!/^\d{2}:\d{2}$/.test(time)) throw new Error('Enter a valid start and end time.');
  const parts = time.split(':').map(Number);
  if (parts[0] < 0 || parts[0] > 23 || parts[1] < 0 || parts[1] > 59) throw new Error('Enter a valid start and end time.');
  return parts[0] * 60 + parts[1];
}

export function calculateShortLeaveHours(startTime, endTime) {
  const start = validISODate(startTime);
  const end = validISODate(endTime);
  const hours = (end - start) / 60;
  if (hours <= 0) throw new Error('The end time must be later than the start time.');
  if (hours > 1) throw new Error('Short Leave is limited to a maximum of 1 hour.');
  return Number(hours.toFixed(2));
}
