import type {
  DailyRecord,
  WeatherDisplay,
  WeatherCategory,
  MonthlySummary,
  DailyStats,
} from '../types/weather';

export function getWeatherDisplay(code: number): WeatherDisplay {
  if (code === 0) return { short: '晴', label: '快晴', category: 'clear' };
  if (code <= 3) return { short: '晴曇', label: '晴れ・曇り', category: 'partly_cloudy' };
  if (code === 45 || code === 48) return { short: '霧', label: '霧', category: 'fog' };
  if ((code >= 51 && code <= 65) || (code >= 80 && code <= 82))
    return { short: '雨', label: '雨', category: 'rain' };
  if ((code >= 66 && code <= 77) || (code >= 85 && code <= 86))
    return { short: '雪', label: '雪', category: 'snow' };
  if (code >= 95) return { short: '雷', label: '雷雨', category: 'thunder' };
  return { short: '不明', label: '不明', category: 'unknown' };
}

/** "YYYY-MM" ごとにまとめる */
export function groupByMonth(records: DailyRecord[]): Record<string, DailyRecord[]> {
  return records.reduce<Record<string, DailyRecord[]>>((acc, record) => {
    const key = record.date.slice(0, 7);
    if (!acc[key]) acc[key] = [];
    acc[key].push(record);
    return acc;
  }, {});
}

/** records は1件以上の同一月のレコード */
export function calcMonthlySummary(monthKey: string, records: DailyRecord[]): MonthlySummary {
  const weatherCounts: Partial<Record<WeatherCategory, number>> = {};
  for (const record of records) {
    const { category } = getWeatherDisplay(record.weather_code);
    weatherCounts[category] = (weatherCounts[category] ?? 0) + 1;
  }

  const dominantCategory = (
    Object.entries(weatherCounts) as [WeatherCategory, number][]
  ).reduce((a, b) => (b[1] > a[1] ? b : a))[0];

  const dates = records.map((r) => r.date).sort();
  const [year, month] = monthKey.split('-').map(Number);

  return {
    monthKey,
    year,
    month,
    avgTemp: records.reduce((s, r) => s + r.t_mean, 0) / records.length,
    maxTemp: Math.max(...records.map((r) => r.t_max)),
    minTemp: Math.min(...records.map((r) => r.t_min)),
    dominantWeather: getWeatherDisplay(
      records.find((r) => getWeatherDisplay(r.weather_code).category === dominantCategory)!
        .weather_code,
    ),
    weatherCounts,
    dataPoints: records.length,
    firstDate: dates[0],
    lastDate: dates[dates.length - 1],
  };
}

export function computeDailyStats(records: DailyRecord[]): DailyStats[] {
  return [...records]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({
      day: Number(r.date.slice(8, 10)),
      date: r.date,
      avg: r.t_mean,
      max: r.t_max,
      min: r.t_min,
    }));
}
