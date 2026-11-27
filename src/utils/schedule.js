import { DAYS } from './data';

const dayLabels = [...DAYS, 'CN'];
const dayCodes = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const scheduleDay = day => dayLabels[dayCodes.indexOf(day)] || day;
export const scheduleDayIndex = day => dayLabels.indexOf(scheduleDay(day));

export function scheduleClass(schedule, classes) {
  if (schedule.classId) return classes.find(cls => cls.id === schedule.classId);
  const matches = classes.filter(cls => cls.name.trim().toLowerCase() === schedule.className?.trim().toLowerCase());
  return matches.length === 1 ? matches[0] : undefined;
}
