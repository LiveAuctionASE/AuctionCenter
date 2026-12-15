import { expect, it } from 'vitest';
import {
  localDateTime,
  readLocalTime,
  resolveLocalTime,
} from '../../src/utils/localTime';
// Vienna changes its clocks on 28 March and 31 October 2027.
process.env.TZ = 'Europe/Vienna';
it('reads ordinary local times as one exact instant', () => {
  expect(readLocalTime('2027-01-15T11:00')).toEqual({
    time: Date.parse('2027-01-15T10:00:00Z'),
  });
  expect(readLocalTime('2027-07-15T11:00')).toEqual({
    time: Date.parse('2027-07-15T09:00:00Z'),
  });
});
it('refuses times that are skipped or repeated by a clock change', () => {
  expect(readLocalTime('2027-03-28T02:30')).toEqual({ problem: 'skipped' });
  expect(readLocalTime('2027-10-31T02:30')).toEqual({ problem: 'repeated' });
  expect(readLocalTime('2027-03-28T03:00')).toEqual({
    time: Date.parse('2027-03-28T01:00:00Z'),
  });
});
it('refuses values that are not a datetime-local value', () => {
  for (const value of ['', 'invalid', '2027-01-15', '2027-01-15T11:00:00Z'])
    expect(readLocalTime(value)).toEqual({ problem: 'invalid' });
});
it('shows saved times as local wall times', () => {
  expect(localDateTime('2027-01-15T10:00:00Z')).toBe('2027-01-15T11:00');
  expect(localDateTime()).toBe('');
});
it('keeps an unchanged saved time exactly and explains clock changes', () => {
  // 01:30:30 UTC is the second 02:30 in Vienna, with seconds.
  const saved = '2027-10-31T01:30:30Z';
  expect(resolveLocalTime('2027-10-31T02:30', 'Bad time.', saved)).toEqual({
    time: Date.parse(saved),
    iso: saved,
  });
  expect(resolveLocalTime('2027-01-15T11:00', 'Bad time.', saved)).toEqual({
    time: Date.parse('2027-01-15T10:00:00Z'),
    iso: '2027-01-15T10:00:00.000Z',
  });
  expect(resolveLocalTime('2027-10-31T02:30', 'Bad time.')).toEqual({
    error:
      'This time happens twice on this day because the clocks go back. Choose another time.',
  });
  expect(resolveLocalTime('2027-03-28T02:30', 'Bad time.')).toEqual({
    error:
      'This time does not exist on this day because the clocks go forward. Choose another time.',
  });
  expect(resolveLocalTime('', 'Bad time.')).toEqual({ error: 'Bad time.' });
});
