export interface WeatherData {
  date: string;
  weather_code: number;
  temperature: number;
}

export interface WeatherDisplay {
  icon: string;
  label: string;
  category: WeatherCategory;
}

export type WeatherCategory =
  | 'clear'
  | 'partly_cloudy'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'thunder'
  | 'unknown';

export interface MonthlySummary {
  monthKey: string;
  year: number;
  month: number;
  avgTemp: number;
  maxTemp: number;
  minTemp: number;
  dominantWeather: WeatherDisplay;
  weatherCounts: Partial<Record<WeatherCategory, number>>;
  dataPoints: number;
  firstDate: string;
  lastDate: string;
}

export type ViewMode = 'daily' | 'monthly';

export interface DailyStats {
  day: number;
  date: string;
  avg: number;
  max: number;
  min: number;
}

/** src/data/cities.json */
export interface City {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

/** public/data/latest.json の各都市 */
export interface LatestWeather {
  time: string; // "YYYY-MM-DDTHH:mm" (JST)
  weather_code: number;
  temperature: number;
}

export interface LatestData {
  updatedAt: string; // "YYYY-MM-DDTHH:mm" (JST)
  cities: Record<string, LatestWeather>;
}

/** public/data/history/<cityId>.json は日付昇順の DailyRecord[] */
export interface DailyRecord {
  date: string; // "YYYY-MM-DD"
  weather_code: number;
  t_max: number;
  t_min: number;
  t_mean: number;
  precipitation: number; // mm
}
