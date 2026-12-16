import { localDateTime } from './lotForm';
export type LocalTime =
  { time: number } | { problem: 'invalid' | 'skipped' | 'repeated' };
// Turns a datetime-local value ("2027-03-28T02:30") into an instant without
// guessing: around a daylight-saving change a wall time can be skipped (clocks
// go forward) or happen twice (clocks go back), and browsers silently pick one.
export function readLocalTime(wall: string): LocalTime {
  const asUtc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(wall)
    ? Date.parse(`${wall}Z`)
    : NaN;
  if (!Number.isFinite(asUtc)) return { problem: 'invalid' };
  const offsets = new Set(
    [-1, 0, 1].map((days) =>
      new Date(asUtc + days * 86_400_000).getTimezoneOffset(),
    ),
  );
  const times = [...offsets]
    .map((offset) => asUtc + offset * 60_000)
    .filter((time) => localDateTime(new Date(time).toISOString()) === wall);
  if (times.length === 0) return { problem: 'skipped' };
  if (times.length > 1) return { problem: 'repeated' };
  return { time: times[0] };
}
