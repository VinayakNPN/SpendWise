import { subDays } from 'date-fns';
import { localDayKey } from './dates';

/** Days a month that can be missed without losing the streak. */
export const REST_DAYS_PER_MONTH = 2;

/**
 * Days checked in, counted back from today. A missed day uses up one of that month's rest
 * days: it keeps the streak alive but adds nothing to it. Today is never counted as missed.
 */
export const streakInfo = (checkIns: string[], now: Date = new Date()) => {
  const days = new Set(checkIns);
  const today = localDayKey(now);
  const first = checkIns.reduce((earliest, day) => (day < earliest ? day : earliest), today);
  const isTodayDone = days.has(today);

  const restUsed: Record<string, number> = {};
  let length = isTodayDone ? 1 : 0;
  let missed: string[] = []; // become rest days only once an earlier check-in is found
  for (let i = 1; ; i += 1) {
    const day = localDayKey(subDays(now, i));
    if (day < first) break;
    if (days.has(day)) {
      missed.forEach((rest) => { restUsed[rest.slice(0, 7)] = (restUsed[rest.slice(0, 7)] ?? 0) + 1; });
      missed = [];
      length += 1;
      continue;
    }
    missed.push(day);
    const month = day.slice(0, 7);
    const inMonth = (restUsed[month] ?? 0) + missed.filter((rest) => rest.startsWith(month)).length;
    if (inMonth > REST_DAYS_PER_MONTH) break;
  }
  return { length, isTodayDone, restLeft: REST_DAYS_PER_MONTH - (restUsed[today.slice(0, 7)] ?? 0) };
};

/** The last seven days, oldest first, for the garland. */
export const lastSevenDays = (checkIns: string[], now: Date = new Date()): boolean[] => {
  const days = new Set(checkIns);
  return Array.from({ length: 7 }, (_, i) => days.has(localDayKey(subDays(now, 6 - i))));
};
