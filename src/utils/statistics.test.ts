import { describe, it, expect } from 'vitest';
import {
  monthlyClimatology,
  yearlyStats,
  extremeDays,
  categoryDistribution,
  validRecords,
} from './statistics';
import type { DailyRecord } from '../types/weather';

function rec(date: string, over: Partial<DailyRecord> = {}): DailyRecord {
  return { date, weather_code: 0, t_max: 20, t_min: 10, t_mean: 15, precipitation: 0, ...over };
}

/** from〜to（両端含む）の連続日 */
function range(from: string, to: string, over: Partial<DailyRecord> = {}): DailyRecord[] {
  const out: DailyRecord[] = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86_400_000) {
    out.push(rec(new Date(t).toISOString().slice(0, 10), over));
  }
  return out;
}

describe('validRecords', () => {
  it('数値が欠けた日を除く', () => {
    const bad = rec('2021-01-02', { t_max: null as unknown as number });
    expect(validRecords([rec('2021-01-01'), bad])).toHaveLength(1);
  });
});

describe('monthlyClimatology', () => {
  it('空入力でも12か月を返し値は null', () => {
    const m = monthlyClimatology([]);
    expect(m).toHaveLength(12);
    expect(m[0]).toEqual({ month: 1, days: 0, meanMax: null, meanMin: null, precipitation: null, precipYears: 0 });
  });

  it('暦月ごとに気温を平均し、降水量は揃った月の合計を平均する', () => {
    const m = monthlyClimatology([
      ...range('2021-01-01', '2021-01-31', { t_max: 8, t_min: 0, precipitation: 1 }),
      ...range('2022-01-01', '2022-01-31', { t_max: 12, t_min: 4, precipitation: 3 }),
    ]);
    expect(m[0]).toMatchObject({ days: 62, meanMax: 10, meanMin: 2, precipitation: 62, precipYears: 2 });
  });

  it('途中の月は降水量の平均に含めない', () => {
    const m = monthlyClimatology([
      ...range('2021-03-01', '2021-03-31', { precipitation: 2 }),
      ...range('2022-03-01', '2022-03-10', { precipitation: 100 }),
    ]);
    expect(m[2]).toMatchObject({ precipitation: 62, precipYears: 1, days: 41 });
  });

  it('うるう年の2月は29日そろって完全', () => {
    const short = monthlyClimatology(range('2024-02-01', '2024-02-28', { precipitation: 1 }));
    expect(short[1].precipitation).toBeNull();
    const full = monthlyClimatology(range('2024-02-01', '2024-02-29', { precipitation: 1 }));
    expect(full[1].precipitation).toBe(29);
  });
});

describe('yearlyStats', () => {
  it('空入力は空配列', () => {
    expect(yearlyStats([])).toEqual([]);
  });

  it('日数区分のしきい値を境界込みで数える', () => {
    const [y] = yearlyStats([
      rec('2021-07-01', { t_max: 25 }),
      rec('2021-07-02', { t_max: 30 }),
      rec('2021-07-03', { t_max: 35 }),
      rec('2021-07-04', { t_max: 24.9, precipitation: 1 }),
      rec('2021-07-05', { t_min: 0, precipitation: 0.9 }),
      rec('2021-07-06', { t_min: -0.1 }),
    ]);
    expect(y).toMatchObject({ summer: 3, hot: 2, extremeHot: 1, winter: 1, rain: 1 });
  });

  it('全日そろった年だけ complete（うるう年は366日）', () => {
    const years = yearlyStats([
      ...range('2023-01-01', '2023-12-31'),
      ...range('2024-01-01', '2024-12-30'),
      ...range('2025-01-01', '2025-02-01'),
    ]);
    expect(years.map((y) => [y.year, y.days, y.daysInYear, y.complete])).toEqual([
      [2023, 365, 365, true],
      [2024, 365, 366, false],
      [2025, 32, 365, false],
    ]);
  });

  it('年平均気温', () => {
    const [y] = yearlyStats([rec('2021-01-01', { t_mean: 4 }), rec('2021-01-02', { t_mean: 6 })]);
    expect(y.meanTemp).toBe(5);
  });
});

describe('extremeDays', () => {
  it('空入力は null', () => {
    expect(extremeDays([])).toEqual({ hottest: null, coldest: null, wettest: null });
  });

  it('同値は最初の日、降水が全くなければ wettest は null', () => {
    const e = extremeDays([
      rec('2021-01-01', { t_max: 30, t_min: -2 }),
      rec('2021-01-02', { t_max: 30, t_min: -3 }),
    ]);
    expect(e.hottest?.date).toBe('2021-01-01');
    expect(e.coldest?.date).toBe('2021-01-02');
    expect(e.wettest).toBeNull();
  });

  it('最多降水日', () => {
    const e = extremeDays([rec('2021-01-01', { precipitation: 5 }), rec('2021-01-02', { precipitation: 50 })]);
    expect(e.wettest?.date).toBe('2021-01-02');
  });
});

describe('categoryDistribution', () => {
  it('空入力は空配列', () => {
    expect(categoryDistribution([])).toEqual([]);
  });

  it('分類ごとの日数と割合を多い順に返す', () => {
    const d = categoryDistribution([
      rec('2021-01-01', { weather_code: 61 }),
      rec('2021-01-02', { weather_code: 3 }),
      rec('2021-01-03', { weather_code: 80 }),
      rec('2021-01-04', { weather_code: 0 }),
    ]);
    expect(d[0]).toEqual({ category: 'rain', count: 2, ratio: 0.5 });
    expect(d).toHaveLength(3);
  });
});
