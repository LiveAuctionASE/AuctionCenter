export type LocalTime =
  { time: number } | { problem: 'invalid' | 'skipped' | 'repeated' };
export type ResolvedTime = { time: number; iso: string } | { error: string };
const timeProblems = {
  skipped:
    'This time does not exist on this day because the clocks go forward. Choose another time.',
  repeated:
    'This time happens twice on this day because the clocks go back. Choose another time.',
};
// The value a datetime-local field shows for a saved time, in the user's zone.
export function localDateTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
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
// Reads a time field. An unchanged field keeps its saved value exactly,
// including seconds and which of two repeated hours it was.
export function resolveLocalTime(
  wall: string,
  invalidMessage: string,
  saved?: string,
): ResolvedTime {
  if (saved && wall === localDateTime(saved))
    return { time: Date.parse(saved), iso: saved };
  const result = readLocalTime(wall);
  if ('time' in result)
    return { time: result.time, iso: new Date(result.time).toISOString() };
  return {
    error:
      result.problem === 'invalid'
        ? invalidMessage
        : timeProblems[result.problem],
  };
}
