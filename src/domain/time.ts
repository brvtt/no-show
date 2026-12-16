/**
 * Package reference instant. Callers pass a clock into the rules.
 * This module does not read Date.now().
 */
export const REFERENCE_AT = "2026-12-16 12:00";

const MINUTES_PER_DAY = 24 * 60;
const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysBeforeYear(year: number): number {
  let days = 0;
  for (let current = 1970; current < year; current += 1) {
    days += isLeapYear(current) ? 366 : 365;
  }
  return days;
}

/**
 * Civil minutes with no timezone. Package timestamps have no offset,
 * so a Date parse would shift them to the machine zone.
 */
export function toEpochMinutes(value: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(`Invalid timestamp: ${value}`);
  }
  const yearText = match[1];
  const monthText = match[2];
  const dayText = match[3];
  const hourText = match[4];
  const minuteText = match[5];
  if (
    yearText === undefined ||
    monthText === undefined ||
    dayText === undefined ||
    hourText === undefined ||
    minuteText === undefined
  ) {
    throw new Error(`Invalid timestamp: ${value}`);
  }
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (year < 1970 || month < 1 || month > 12 || hour > 23 || minute > 59) {
    throw new Error(`Invalid timestamp: ${value}`);
  }
  const monthLength = MONTH_LENGTHS[month - 1];
  const daysInMonth = month === 2 && isLeapYear(year) ? 29 : monthLength;
  if (daysInMonth === undefined || day < 1 || day > daysInMonth) {
    throw new Error(`Invalid timestamp: ${value}`);
  }
  let dayIndex = day - 1;
  for (let current = 1; current < month; current += 1) {
    const length = MONTH_LENGTHS[current - 1];
    if (length === undefined) {
      throw new Error(`Invalid timestamp: ${value}`);
    }
    dayIndex += length;
  }
  if (month > 2 && isLeapYear(year)) {
    dayIndex += 1;
  }
  return (daysBeforeYear(year) + dayIndex) * MINUTES_PER_DAY + hour * 60 + minute;
}

export function minutesUntil(startsAt: string, at: string): number {
  return toEpochMinutes(startsAt) - toEpochMinutes(at);
}

export function rangesOverlap(
  startA: string,
  durationA: number,
  startB: string,
  durationB: number,
): boolean {
  const startMinutesA = toEpochMinutes(startA);
  const startMinutesB = toEpochMinutes(startB);
  return startMinutesA < startMinutesB + durationB && startMinutesB < startMinutesA + durationA;
}

export function dateOf(timestamp: string): string {
  toEpochMinutes(timestamp);
  return timestamp.slice(0, 10);
}

export function assertDate(value: string): void {
  toEpochMinutes(`${value} 00:00`);
}
