import { describe, it, expect } from 'vitest';
import {
  getWeatherDisplay,
  groupByMonth,
  calcMonthlySummary,
  computeDailyStats,
} from './weatherUtils';
import type { DailyRecord } from '../types/weather';

const day = (date: string, weather_code: number, t_min: number, t_mean: number, t_max: number): DailyRecord =>
  ({ date, weather_code, t_min, t_mean, t_max, precipitation: 0 });

const SAMPLE = [
  day('2026-03-03', 0, 5, 8, 12),
  day('2026-03-04', 0, 6, 10, 15),
  day('2026-03-05', 3, 2, 6, 9),
  day('2026-04-01', 61, 10, 15, 18),
];
const march = SAMPLE.slice(0, 3);

describe('getWeatherDisplay', () => {
  it('code=0 → 快晴', () => {
    const d = getWeatherDisplay(0);
    expect(d.label).toBe('快晴');
    expect(d.category).toBe('clear');
    expect(d.icon).toBe('☀️');
  });

  it('code=1〜3 → partly_cloudy', () => {
    expect(getWeatherDisplay(1).category).toBe('partly_cloudy');
    expect(getWeatherDisplay(3).category).toBe('partly_cloudy');
  });

  it('code=45,48 → fog', () => {
    expect(getWeatherDisplay(45).category).toBe('fog');
    expect(getWeatherDisplay(48).category).toBe('fog');
  });

  it('code=51〜65 → rain', () => {
    expect(getWeatherDisplay(51).category).toBe('rain');
    expect(getWeatherDisplay(65).category).toBe('rain');
  });

  it('code=80〜82 → rain', () => {
    expect(getWeatherDisplay(80).category).toBe('rain');
    expect(getWeatherDisplay(82).category).toBe('rain');
  });

  it('code=66〜77 → snow', () => {
    expect(getWeatherDisplay(66).category).toBe('snow');
  });

  it('code>=95 → thunder', () => {
    expect(getWeatherDisplay(95).category).toBe('thunder');
    expect(getWeatherDisplay(99).category).toBe('thunder');
  });

  it('未定義コード → unknown', () => {
    expect(getWeatherDisplay(10).category).toBe('unknown');
  });
});

describe('groupByMonth', () => {
  it('YYYY-MMキーでグループ化される', () => {
    const result = groupByMonth(SAMPLE);
    expect(result['2026-03']).toHaveLength(3);
    expect(result['2026-04']).toHaveLength(1);
  });
});

describe('calcMonthlySummary', () => {
  it('平均・最高・最低気温と件数、期間が正しい', () => {
    const s = calcMonthlySummary('2026-03', march);
    expect(s).toMatchObject({
      year: 2026, month: 3, avgTemp: 8, maxTemp: 15, minTemp: 2,
      dataPoints: 3, firstDate: '2026-03-03', lastDate: '2026-03-05',
    });
  });

  it('dominantWeatherは最頻出カテゴリ', () => {
    expect(calcMonthlySummary('2026-03', march).dominantWeather.category).toBe('clear');
  });
});

describe('computeDailyStats', () => {
  it('日付昇順で avg/max/min を返す', () => {
    const stats = computeDailyStats([march[1], march[0]]);
    expect(stats.map((s) => s.day)).toEqual([3, 4]);
    expect(stats[0]).toMatchObject({ avg: 8, max: 12, min: 5 });
  });
});
