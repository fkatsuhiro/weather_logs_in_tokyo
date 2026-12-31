import type { DailyRecord, WeatherCategory } from '../types/weather';
import { getWeatherDisplay } from './weatherUtils';

export interface MonthClimate {
  month: number; // 1-12
  days: number; // 集計に使った日数
  meanMax: number | null;
  meanMin: number | null;
  /** 月降水量の平均。全日そろった月だけが対象 */
  precipitation: number | null;
  precipYears: number;
}

export interface YearStats {
  year: number;
  days: number;
  daysInYear: number;
  complete: boolean;
  meanTemp: number;
  summer: number; // 夏日
  hot: number; // 真夏日
  extremeHot: number; // 猛暑日
  winter: number; // 冬日
  rain: number; // 降水 1mm 以上
}

export interface Extremes {
  hottest: DailyRecord | null;
  coldest: DailyRecord | null;
  wettest: DailyRecord | null;
}

const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

const daysInYear = (year: number) => (daysInMonth(year, 2) === 29 ? 366 : 365);

function groupBy(records: DailyRecord[], key: (r: DailyRecord) => string) {
  const groups = new Map<string, DailyRecord[]>();
  for (const r of records) {
    const k = key(r);
    const group = groups.get(k);
    if (group) group.push(r);
    else groups.set(k, [r]);
  }
  return groups;
}

/** 欠測（null など）を含む日は 0 と誤集計しないよう除外する */
export function validRecords(records: DailyRecord[]): DailyRecord[] {
  return records.filter((r) =>
    [r.t_max, r.t_min, r.t_mean, r.precipitation].every((v) => Number.isFinite(v)),
  );
}

export function monthlyClimatology(records: DailyRecord[]): MonthClimate[] {
  const totals: number[][] = Array.from({ length: 12 }, () => []);
  for (const [key, days] of groupBy(records, (r) => r.date.slice(0, 7))) {
    const [year, month] = key.split('-').map(Number);
    if (days.length === daysInMonth(year, month)) {
      totals[month - 1].push(days.reduce((s, r) => s + r.precipitation, 0));
    }
  }

  const byMonth = groupBy(records, (r) => r.date.slice(5, 7));
  return Array.from({ length: 12 }, (_, i) => {
    const days = byMonth.get(String(i + 1).padStart(2, '0')) ?? [];
    return {
      month: i + 1,
      days: days.length,
      meanMax: days.length ? mean(days.map((r) => r.t_max)) : null,
      meanMin: days.length ? mean(days.map((r) => r.t_min)) : null,
      precipitation: totals[i].length ? mean(totals[i]) : null,
      precipYears: totals[i].length,
    };
  });
}

export function yearlyStats(records: DailyRecord[]): YearStats[] {
  return [...groupBy(records, (r) => r.date.slice(0, 4))]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, days]) => {
      const year = Number(key);
      const count = (test: (r: DailyRecord) => boolean) => days.filter(test).length;
      return {
        year,
        days: days.length,
        daysInYear: daysInYear(year),
        complete: days.length === daysInYear(year),
        meanTemp: mean(days.map((r) => r.t_mean)),
        summer: count((r) => r.t_max >= 25),
        hot: count((r) => r.t_max >= 30),
        extremeHot: count((r) => r.t_max >= 35),
        winter: count((r) => r.t_min < 0),
        rain: count((r) => r.precipitation >= 1),
      };
    });
}

export function extremeDays(records: DailyRecord[]): Extremes {
  const pick = (better: (a: DailyRecord, b: DailyRecord) => boolean) =>
    records.reduce<DailyRecord | null>((best, r) => (!best || better(r, best) ? r : best), null);
  const wettest = pick((a, b) => a.precipitation > b.precipitation);
  return {
    hottest: pick((a, b) => a.t_max > b.t_max),
    coldest: pick((a, b) => a.t_min < b.t_min),
    wettest: wettest && wettest.precipitation > 0 ? wettest : null,
  };
}

export function categoryDistribution(
  records: DailyRecord[],
): { category: WeatherCategory; count: number; ratio: number }[] {
  return [...groupBy(records, (r) => getWeatherDisplay(r.weather_code).category)]
    .map(([category, days]) => ({
      category: category as WeatherCategory,
      count: days.length,
      ratio: days.length / records.length,
    }))
    .sort((a, b) => b.count - a.count);
}
