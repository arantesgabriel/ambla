const civilDate = /^\d{4}-\d{2}-\d{2}$/;
const clockTime = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isCivilDate(value: string): boolean {
  return civilDate.test(value);
}

export function isClockTime(value: string): boolean {
  return clockTime.test(value);
}

export function civilDateUtc(now: Date): string {
  return now.toISOString().slice(0, 10);
}
