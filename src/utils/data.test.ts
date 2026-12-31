import { describe, it, expect } from 'vitest';
import { parseDailyRecords, parseLatest } from './data';

const record = (date: string) => ({
  date, weather_code: 0, t_max: 10, t_min: 1, t_mean: 5, precipitation: 0,
});

describe('parseDailyRecords', () => {
  it('不正なレコードを除外する', () => {
    const result = parseDailyRecords([
      record('2026-01-01'),
      { date: 'null', weather_code: null, temperature: null },
      { ...record('2026-01-02'), t_mean: null },
      record('2026-02-30'),
      null,
      'x',
    ]);
    expect(result.map((r) => r.date)).toEqual(['2026-01-01']);
  });

  it('日付昇順にし、重複日は後勝ち', () => {
    const result = parseDailyRecords([
      record('2026-01-02'),
      record('2026-01-01'),
      { ...record('2026-01-02'), t_max: 20 },
    ]);
    expect(result.map((r) => [r.date, r.t_max])).toEqual([['2026-01-01', 10], ['2026-01-02', 20]]);
  });

  it('配列でなければ例外', () => {
    expect(() => parseDailyRecords({})).toThrow();
  });
});

describe('parseLatest', () => {
  it('不正な都市と updatedAt を除外する', () => {
    const ok = { time: '2026-12-31T09:00', weather_code: 1, temperature: 8 };
    const result = parseLatest({
      updatedAt: 'null',
      cities: { tokyo: ok, osaka: { time: 'null', weather_code: null, temperature: null } },
    });
    expect(result).toEqual({ updatedAt: '', cities: { tokyo: ok } });
  });

  it('cities がなければ例外', () => {
    expect(() => parseLatest([])).toThrow();
    expect(() => parseLatest(null)).toThrow();
  });
});
