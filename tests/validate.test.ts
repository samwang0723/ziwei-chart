import { test, expect } from 'vitest';
import { normalizeBirth } from '../src/lib/input';
const base = { calendar: 'solar', hour: 8, minute: 30, timeIndexOverride: null } as any;
test('invalid', () => {
  expect(() => normalizeBirth({ ...base, year: 2023, month: 2, day: 30 })).toThrow();
  expect(() => normalizeBirth({ ...base, calendar: 'lunar', year: 2023, month: 1, day: 30 })).toThrow();
  expect(normalizeBirth({ ...base, calendar: 'lunar', year: 2020, month: 4, day: 10, isLeap: true }).solarStr).toBe('2020-6-1');
});
